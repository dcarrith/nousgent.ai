'use strict';

/**
 * ============================================================================
 * Out-of-Process Ring-0 Vault & Dopaminergic Signer Supervisor
 * (`server/ring0-isolated-worker.js`)
 *
 * Isolates `@dthalamus/core` `Phantom` Vault wrapping keys (`masterKeyBuf`) and
 * `Ed25519` `DAN-*` reward-oracle signing keys in a separate OS child process
 * (`child_process.fork` with an independent V8 heap and virtual address space)
 * so V8 JIT memory-safety bugs in the HTTP/UI process cannot read Ring-0 keys.
 * ============================================================================
 */

const { fork } = require('node:child_process');
const crypto = require('node:crypto');

function runChildDaemonLoop() {
  const dthalamus = require('../packages/dthalamus/lib/dthalamus-core.js');
  const dbrainPqc = require('../packages/dbrain/lib/pillars/pillar01/asymmetric-pqc-crypto.js');

  let vault = null;
  let danSeedBuf = null;
  let danPublicKeyHex = '';

  process.on('message', (msg) => {
    if (!msg || typeof msg !== 'object') return;
    const { id, op, payload = {} } = msg;

    try {
      if (op === 'init') {
        const masterBytes = payload.masterKeyHex
          ? Buffer.from(String(payload.masterKeyHex), 'hex')
          : crypto.randomBytes(32);
        danSeedBuf = payload.danSeedHex
          ? Buffer.from(String(payload.danSeedHex), 'hex')
          : crypto.randomBytes(32);
        const kp = dbrainPqc.deriveEd25519Keypair(danSeedBuf);
        danPublicKeyHex = kp.publicKeyHex;
        vault = dthalamus.createPhantomSecretVault({
          requireExplicitMasterKey: true,
          masterKey: new Uint8Array(masterBytes)
        });
        masterBytes.fill(0);
        process.send?.({
          id,
          ok: true,
          result: { pid: process.pid, isolatedHeap: true, danPublicKeyHex }
        });
        return;
      }

      if (op === 'status') {
        process.send?.({
          id,
          ok: true,
          result: {
            pid: process.pid,
            isolatedHeap: true,
            vaultReady: Boolean(vault),
            danPublicKeyHex
          }
        });
        return;
      }

      if (op === 'sign_dan') {
        if (!danSeedBuf) throw new Error('ERR_RING0_WORKER_UNINITIALIZED');
        const sig = dbrainPqc.signEd25519Message(String(payload.preimage || ''), danSeedBuf);
        process.send?.({ id, ok: true, result: sig });
        return;
      }

      if (op === 'fold_tail') {
        const folded = dthalamus.foldUncachedTrajectoryTail({
          messages: Array.isArray(payload.messages) ? payload.messages : [],
          rollingHistoryMarkerIndex: Number(payload.rollingHistoryMarkerIndex || 0)
        });
        process.send?.({ id, ok: true, result: folded });
        return;
      }

      if (op === 'destroy') {
        if (vault) vault.destroyVault();
        if (danSeedBuf) danSeedBuf.fill(0);
        vault = null;
        danSeedBuf = null;
        process.send?.({ id, ok: true, result: { zeroized: true } });
        process.exit(0);
      }
    } catch (err) {
      process.send?.({ id, ok: false, error: err && err.message ? err.message : 'RING0_WORKER_ERROR' });
    }
  });
}

function createIsolatedRing0Supervisor(options = {}) {
  const enabled = options.enabled !== false;
  let child = null;
  let reqCounter = 0;
  let workerPid = null;
  let danPublicKeyHex = '';
  const pending = new Map();

  function sendRpc(op, payload = {}, timeoutMs = 5000) {
    if (!child || !child.connected) {
      return Promise.reject(new Error('ERR_RING0_WORKER_DISCONNECTED'));
    }
    const id = ++reqCounter;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`ERR_RING0_WORKER_TIMEOUT:${op}`));
      }, timeoutMs);
      timer.unref?.();
      pending.set(id, { resolve, reject, timer });
      child.send({ id, op, payload });
    });
  }

  async function start() {
    if (!enabled || child) return { started: Boolean(child), pid: workerPid, danPublicKeyHex };
    child = fork(__filename, [], {
      env: { NODE_ENV: process.env.NODE_ENV || 'production' },
      stdio: ['ignore', 'ignore', 'ignore', 'ipc']
    });
    child.unref?.();

    child.on('message', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      clearTimeout(entry.timer);
      if (msg.ok) entry.resolve(msg.result);
      else entry.reject(new Error(msg.error || 'ERR_RING0_RPC_FAILED'));
    });

    child.on('exit', () => {
      for (const [, entry] of pending.entries()) {
        clearTimeout(entry.timer);
        entry.reject(new Error('ERR_RING0_WORKER_EXITED'));
      }
      pending.clear();
      child = null;
      workerPid = null;
    });

    const masterBuf = options.masterKeyHex
      ? Buffer.from(String(options.masterKeyHex).replace(/^0x/i, ''), 'hex')
      : crypto.randomBytes(32);
    const danBuf = options.danSeedHex
      ? Buffer.from(String(options.danSeedHex).replace(/^0x/i, ''), 'hex')
      : crypto.randomBytes(32);
    const initRes = await sendRpc(
      'init',
      {
        masterKeyHex: masterBuf.toString('hex'),
        danSeedHex: danBuf.toString('hex')
      },
      10000
    );
    // Wipe key material from parent HTTP/UI V8 process immediately after IPC handoff
    masterBuf.fill(0);
    danBuf.fill(0);
    workerPid = initRes.pid;
    danPublicKeyHex = initRes.danPublicKeyHex;
    return { started: true, pid: workerPid, danPublicKeyHex };
  }

  async function getStatus() {
    if (!child || !child.connected) {
      return { isolatedHeap: false, running: false, pid: null, danPublicKeyHex: '' };
    }
    const st = await sendRpc('status');
    return { ...st, running: true };
  }

  async function signDanReceipt(preimage) {
    return sendRpc('sign_dan', { preimage: String(preimage || '') });
  }

  async function foldTrajectoryTail({ messages = [], rollingHistoryMarkerIndex = 0 } = {}) {
    if (!child || !child.connected) {
      const dthalamusFallback = require('../packages/dthalamus/lib/dthalamus-core.js');
      return dthalamusFallback.foldUncachedTrajectoryTail({ messages, rollingHistoryMarkerIndex });
    }
    return sendRpc('fold_tail', { messages, rollingHistoryMarkerIndex });
  }

  async function shutdown() {
    if (!child) return { zeroized: true };
    try {
      await sendRpc('destroy', {}, 1000);
    } catch {
      child?.kill();
    }
    child = null;
    workerPid = null;
    return { zeroized: true };
  }

  return Object.freeze({
    start,
    getStatus,
    signDanReceipt,
    foldTrajectoryTail,
    shutdown
  });
}

if (require.main === module) {
  runChildDaemonLoop();
}

module.exports = Object.freeze({
  createIsolatedRing0Supervisor
});
