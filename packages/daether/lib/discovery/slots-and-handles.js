'use strict';

/**
 * ============================================================================
 * @module @daether/core/discovery/slots-and-handles
 * XCHandles-Style Expiring Mirror Slot CoinSet DHT, SSRF Fence & -32043 Quorum
 * ============================================================================
 */

const crypto = require('node:crypto');
const {
  DAETHER_REGISTRY_LAUNCHER_ID,
  RUE_AETHER_MIRROR_SLOT_MOD_HASH,
  XCHANDLES_MAINNET_REGISTRY_LAUNCHER_ID,
  XCHANDLES_MAINNET_API_BASE,
  BLOCKED_CHIA_RPC_PORTS,
  SOVEREIGN_SEED_GATEWAYS,
  DAETHER_MIN_BOND_AETH_MOJOS
} = require('../constants');
const { normalizeHex32 } = require('../capsule/aeth-capsule');

/**
 * Computes the O(1) Chia CoinSet memo hint `sha256("aether:slot:v1" || store_id_32)`.
 */
function computeMirrorSlotHint(storeId) {
  const store32 = Buffer.from(normalizeHex32(storeId), 'hex');
  return '0x' + crypto.createHash('sha256').update('aether:slot:v1').update(store32).digest('hex');
}

/**
 * Computes the deterministic doubly-linked list key `sha256(store_id_32 || operator_pk_bytes)`.
 */
function computeMirrorSlotKeyHash(storeId, operatorPubkeyHex) {
  const store32 = Buffer.from(normalizeHex32(storeId), 'hex');
  const pkClean = String(operatorPubkeyHex || '').trim().replace(/^0x/i, '').toLowerCase();
  const pkBytes = /^[0-9a-f]+$/.test(pkClean) && pkClean.length % 2 === 0
    ? Buffer.from(pkClean, 'hex')
    : Buffer.from(pkClean, 'utf8');
  return '0x' + crypto.createHash('sha256').update(store32).update(pkBytes).digest('hex');
}

function clvmAtomHash(buf) {
  return crypto.createHash('sha256').update(Buffer.from([0x01])).update(buf).digest();
}

function clvmPairHash(left32, right32) {
  return crypto.createHash('sha256').update(Buffer.from([0x02])).update(left32).update(right32).digest();
}

const H_OP_A = clvmAtomHash(Buffer.from([0x02]));
const H_OP_Q = clvmAtomHash(Buffer.from([0x01]));
const H_OP_C = clvmAtomHash(Buffer.from([0x04]));
const H_NIL = clvmAtomHash(Buffer.alloc(0));

function hashExprF(a1, a2) {
  return clvmPairHash(clvmPairHash(H_OP_Q, a1), clvmPairHash(a2, H_NIL));
}

function curryTreeHash(modHash32, argHashes32) {
  let env = H_OP_Q;
  for (let i = argHashes32.length - 1; i >= 0; i--) {
    env = clvmPairHash(H_OP_C, hashExprF(argHashes32[i], env));
  }
  return clvmPairHash(H_OP_A, hashExprF(modHash32, env));
}

/**
 * Curries the exact Chialisp/Rue outer puzzle hash for a 0-mojo `aether_mirror_slot` coin:
 * `curry_hash(SLOT_MOD_HASH, SLOT_MOD_HASH, REGISTRY_ID, STORE_ID, SLOT_DATA_HASH)`.
 */
function curryMirrorSlotPuzzleHash({
  slotModHashHex = RUE_AETHER_MIRROR_SLOT_MOD_HASH,
  registryIdHex = DAETHER_REGISTRY_LAUNCHER_ID,
  storeIdHex,
  slotDataHashHex
}) {
  const mod32 = Buffer.from(normalizeHex32(slotModHashHex), 'hex');
  const reg32 = Buffer.from(normalizeHex32(registryIdHex), 'hex');
  const store32 = Buffer.from(normalizeHex32(storeIdHex), 'hex');
  const data32 = Buffer.from(normalizeHex32(slotDataHashHex), 'hex');
  const ph = curryTreeHash(mod32, [
    clvmAtomHash(mod32),
    clvmAtomHash(reg32),
    clvmAtomHash(store32),
    clvmAtomHash(data32)
  ]);
  return '0x' + ph.toString('hex');
}

/**
 * Validates mirror endpoint URLs against SSRF, private/loopback IP ranges, non-HTTPS schemes,
 * and blocked local Chia daemon RPC ports (`8555`, `8559`, `8562`, `9256`, `9257`).
 */
function validateMirrorEndpointSafety(urlStr, { allowLocalLoopback = false } = {}) {
  let parsed;
  try {
    parsed = new URL(String(urlStr || '').trim());
  } catch {
    return { safe: false, reason: 'INVALID_URL' };
  }
  const portNum = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
  if (BLOCKED_CHIA_RPC_PORTS.includes(portNum)) {
    return { safe: false, reason: 'BLOCKED_CHIA_DAEMON_PORT' };
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (isLoopback) {
    if (allowLocalLoopback && (parsed.protocol === 'http:' || parsed.protocol === 'https:')) {
      return { safe: true, origin: parsed.origin, port: portNum, localOnly: true };
    }
    return { safe: false, reason: 'LOOPBACK_FORBIDDEN' };
  }
  if (parsed.protocol !== 'https:') {
    return { safe: false, reason: 'NON_HTTPS_SCHEME_FORBIDDEN' };
  }
  const isPrivateIpv4 =
    /^0\./.test(host) ||
    /^10\./.test(host) ||
    /^127\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host);
  const isPrivateIpv6 =
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:') ||
    host.startsWith('::ffff:');
  if (isPrivateIpv4 || isPrivateIpv6) {
    return { safe: false, reason: 'PRIVATE_OR_LINK_LOCAL_CIDR_FORBIDDEN' };
  }
  return { safe: true, origin: parsed.origin, port: portNum, localOnly: false };
}

/**
 * Verifies an ordered doubly-linked chain of `aether_mirror_slot` records (`left < key < right`)
 * and filters out expired (`expirationSec <= nowSec`) or under-bonded slots.
 */
function verifyAndFilterActiveMirrorSlots(slots, { nowSec = Math.floor(Date.now() / 1000), minBondMojos = DAETHER_MIN_BOND_AETH_MOJOS } = {}) {
  if (!Array.isArray(slots) || slots.length === 0) {
    return { chainIntact: true, activeSlots: [], expiredPrunedCount: 0, invalidCount: 0 };
  }
  const sorted = [...slots].sort((a, b) =>
    normalizeHex32(a.slotKeyHash).localeCompare(normalizeHex32(b.slotKeyHash))
  );
  let chainIntact = true;
  for (let i = 0; i < sorted.length; i++) {
    const curKey = normalizeHex32(sorted[i].slotKeyHash);
    if (i > 0) {
      const prevKey = normalizeHex32(sorted[i - 1].slotKeyHash);
      const curLeft = sorted[i].leftKeyHash ? normalizeHex32(sorted[i].leftKeyHash) : null;
      const prevRight = sorted[i - 1].rightKeyHash ? normalizeHex32(sorted[i - 1].rightKeyHash) : null;
      if (curKey <= prevKey || (curLeft && curLeft !== prevKey) || (prevRight && prevRight !== curKey)) {
        chainIntact = false;
      }
    }
  }

  const activeSlots = [];
  let expiredPrunedCount = 0;
  let invalidCount = 0;

  for (const s of sorted) {
    if (Number(s.expirationSec) <= nowSec) {
      expiredPrunedCount++;
      continue;
    }
    const bond = BigInt(s.bondAethMojos ?? 0);
    const epCheck = validateMirrorEndpointSafety(s.httpsOrigin);
    if (bond < BigInt(minBondMojos) || !epCheck.safe) {
      invalidCount++;
      continue;
    }
    activeSlots.push({
      slotKeyHash: '0x' + normalizeHex32(s.slotKeyHash),
      storeId: '0x' + normalizeHex32(s.storeId),
      httpsOrigin: epCheck.origin,
      quicMultiaddr: s.quicMultiaddr || null,
      asn: s.asn || 'AS-UNKNOWN',
      expirationSec: Number(s.expirationSec),
      bondAethMojos: bond.toString()
    });
  }

  return { chainIntact, activeSlots, expiredPrunedCount, invalidCount };
}

/**
 * Computes the canonical XCHandles on-chain CLVM atom treehash `sha256(0x01 || utf8(handle))`.
 */
function computeXchandleSlotHash(handle) {
  const clean = String(handle || '').trim().replace(/^@/, '').toLowerCase();
  return '0x' + clvmAtomHash(Buffer.from(clean, 'utf8')).toString('hex');
}

/**
 * Resolves a human/agent XCHandle (`@handle`) against a verified handle->store binding snapshot.
 */
function resolveXchandleToStore(handle, handleDirectory = {}) {
  const clean = String(handle || '').trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9_-]{1,63}$/.test(clean)) return null;
  const handleHashHex = computeXchandleSlotHash(clean);
  const rec = handleDirectory[clean] || null;
  if (!rec) return null;
  return {
    handle: clean,
    handleHashHex,
    storeId: '0x' + normalizeHex32(rec.storeId),
    ownerDid: rec.ownerDid || null,
    expirationSec: Number(rec.expirationSec || 0)
  };
}

/**
 * Cryptographically verifies a live XCHandles registry response against the Chia mainnet
 * root registry launcher (`0x6f314f69...`), CLVM atom `handle_hash = sha256(0x01 || handle)`,
 * doubly-linked neighbor ordering (`left < handle_hash < right`), and slot expiration.
 */
function verifyLiveXchandleRecord(
  handle,
  apiPayload,
  {
    nowSec = Math.floor(Date.now() / 1000),
    expectedRegistryLauncherId = XCHANDLES_MAINNET_REGISTRY_LAUNCHER_ID,
    storeBindings = {}
  } = {}
) {
  const clean = String(handle || '').trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9_-]{3,31}$/.test(clean)) {
    return {
      handle: clean,
      status: 'invalid_handle',
      registeredOnXchandles: false,
      network: 'chia-mainnet',
      verifyUrl: null,
      handleSlotHashHex: null,
      slotHashVerified: false,
      neighborOrderVerified: false,
      storeId: null
    };
  }

  const handleSlotHashHex = computeXchandleSlotHash(clean);
  const expectedHashRaw = handleSlotHashHex.slice(2);
  const verifyUrl = `https://xchandles.com/handle/${clean}`;

  if (!apiPayload || apiPayload.code === 'handle_not_found') {
    return {
      handle: clean,
      status: 'not_registered',
      registeredOnXchandles: false,
      network: 'chia-mainnet',
      verifyUrl,
      handleSlotHashHex,
      slotHashVerified: false,
      neighborOrderVerified: false,
      storeId: null
    };
  }

  if (apiPayload.code === 'handle_expired') {
    return {
      handle: clean,
      status: 'expired',
      registeredOnXchandles: false,
      network: 'chia-mainnet',
      verifyUrl,
      handleSlotHashHex,
      slotHashVerified: false,
      neighborOrderVerified: false,
      expirationSec: Number(apiPayload.details?.expiration || 0),
      storeId: null
    };
  }

  const slot = apiPayload.slot;
  if (!slot || typeof slot !== 'object') {
    return {
      handle: clean,
      status: 'upstream_unverified',
      registeredOnXchandles: false,
      network: 'chia-mainnet',
      verifyUrl,
      handleSlotHashHex,
      slotHashVerified: false,
      neighborOrderVerified: false,
      storeId: null
    };
  }

  const expectedRegClean = normalizeHex32(expectedRegistryLauncherId);
  const actualRegClean = normalizeHex32(apiPayload.registry_launcher_id);
  const actualSlotHash = String(slot.handle_hash || '').toLowerCase().replace(/^0x/, '');
  const slotHashVerified = actualRegClean === expectedRegClean && actualSlotHash === expectedHashRaw;

  const leftHex = String(slot.neighbors?.left_value || '').toLowerCase().replace(/^0x/, '');
  const rightHex = String(slot.neighbors?.right_value || '').toLowerCase().replace(/^0x/, '');
  const neighborOrderVerified = Boolean(
    leftHex && rightHex && leftHex < expectedHashRaw && expectedHashRaw < rightHex
  );

  const expirationSec = Number(slot.expiration || 0);
  const isActive = slotHashVerified && neighborOrderVerified && expirationSec > nowSec;
  const status =
    !slotHashVerified || !neighborOrderVerified
      ? 'slot_integrity_failed'
      : expirationSec <= nowSec
        ? 'expired'
        : 'registered';
  const boundStore = isActive && storeBindings[clean] ? '0x' + normalizeHex32(storeBindings[clean]) : null;

  return {
    handle: clean,
    status,
    registeredOnXchandles: isActive,
    network: 'chia-mainnet',
    verifyUrl,
    registryLauncherId: '0x' + actualRegClean,
    handleSlotHashHex,
    slotHashVerified,
    neighborOrderVerified,
    ownerLauncherId: slot.owner_launcher_id ? '0x' + normalizeHex32(slot.owner_launcher_id) : null,
    resolvedLauncherId: slot.resolved_launcher_id ? '0x' + normalizeHex32(slot.resolved_launcher_id) : null,
    expirationSec,
    slotConfirmationHeight: Number(apiPayload.slot_confirmation_height || 0),
    storeId: boundStore
  };
}

/**
 * Queries live on-chain XCHandles status (`https://api.xchandles.com/handle/<name>`) and verifies
 * its CLVM slot hash, doubly-linked neighbor bounds, and expiration timestamp.
 */
async function queryLiveXchandle(
  handle,
  {
    fetchImpl = globalThis.fetch,
    apiBaseUrl = XCHANDLES_MAINNET_API_BASE,
    timeoutMs = 4000,
    nowSec = Math.floor(Date.now() / 1000),
    storeBindings = {}
  } = {}
) {
  const clean = String(handle || '').trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9_-]{3,31}$/.test(clean)) {
    return verifyLiveXchandleRecord(clean, null, { nowSec, storeBindings });
  }
  try {
    const url = `${String(apiBaseUrl).replace(/\/+$/, '')}/handle/${encodeURIComponent(clean)}`;
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs)
    });
    const payload = await res.json();
    return verifyLiveXchandleRecord(clean, payload, { nowSec, storeBindings });
  } catch {
    return {
      handle: clean,
      status: 'indexer_unreachable',
      registeredOnXchandles: false,
      network: 'chia-mainnet',
      verifyUrl: `https://xchandles.com/handle/${clean}`,
      handleSlotHashHex: computeXchandleSlotHash(clean),
      slotHashVerified: false,
      neighborOrderVerified: false,
      storeId: null
    };
  }
}

/**
 * Builds the 4-rung Zero-SPOF endpoint resolution ladder (eliminating single-domain RPC bottlenecks).
 */
function resolveAethEndpointLadder({
  explicitRpc = null,
  envRpc = null,
  localLoopbackUrl = 'http://127.0.0.1:9780',
  activeMirrorSlots = [],
  seedGateways = SOVEREIGN_SEED_GATEWAYS,
  isBrowser = false
} = {}) {
  const candidates = [];
  if (explicitRpc) {
    const chk = validateMirrorEndpointSafety(explicitRpc, { allowLocalLoopback: !isBrowser });
    if (chk.safe) candidates.push({ rung: 'explicit', url: chk.origin, localOnly: chk.localOnly });
  }
  if (envRpc) {
    const chk = validateMirrorEndpointSafety(envRpc, { allowLocalLoopback: !isBrowser });
    if (chk.safe) candidates.push({ rung: 'env', url: chk.origin, localOnly: chk.localOnly });
  }
  if (!isBrowser && localLoopbackUrl) {
    const chk = validateMirrorEndpointSafety(localLoopbackUrl, { allowLocalLoopback: true });
    if (chk.safe) candidates.push({ rung: 'local_ring0', url: chk.origin, localOnly: true });
  }
  for (const slot of activeMirrorSlots) {
    const chk = validateMirrorEndpointSafety(slot.httpsOrigin);
    if (chk.safe) candidates.push({ rung: 'coinset_slot', url: chk.origin, asn: slot.asn || null, localOnly: false });
  }
  for (const gw of seedGateways) {
    const chk = validateMirrorEndpointSafety(gw);
    if (chk.safe && !candidates.some((c) => c.url === chk.origin)) {
      candidates.push({ rung: 'sovereign_seed_quorum', url: chk.origin, localOnly: false });
    }
  }
  return candidates;
}

/**
 * Enforces the `dthalamus` Ring-0 `-32043` (`>= 3` independent gateway `CHIP-0035` Merkle root quorum)
 * invariant across distinct gateway origins.
 */
function verifyGatewayMerkleQuorum(attestations, { minQuorum = 3 } = {}) {
  if (!Array.isArray(attestations)) {
    return { ok: false, errorCode: -32043, reason: 'DAETHER_GATEWAY_QUORUM_INSUFFICIENT', agreedRootHex: null, quorumCount: 0 };
  }
  const byOrigin = new Map();
  for (const att of attestations) {
    if (!att || !att.gatewayOrigin || !att.merkleRootHex) continue;
    const chk = validateMirrorEndpointSafety(att.gatewayOrigin);
    if (!chk.safe) continue;
    byOrigin.set(chk.origin, {
      rootHex: '0x' + normalizeHex32(att.merkleRootHex),
      generation: Number(att.generation || 0)
    });
  }
  const tallies = new Map();
  for (const { rootHex, generation } of byOrigin.values()) {
    const key = `${rootHex}:${generation}`;
    tallies.set(key, (tallies.get(key) || 0) + 1);
  }
  let bestKey = null;
  let bestCount = 0;
  for (const [k, cnt] of tallies.entries()) {
    if (cnt > bestCount) {
      bestKey = k;
      bestCount = cnt;
    }
  }
  if (!bestKey || bestCount < minQuorum) {
    return {
      ok: false,
      errorCode: -32043,
      reason: 'DAETHER_GATEWAY_QUORUM_INSUFFICIENT',
      agreedRootHex: null,
      quorumCount: bestCount
    };
  }
  const [agreedRootHex, genStr] = bestKey.split(':');
  return {
    ok: true,
    errorCode: 0,
    reason: 'QUORUM_VERIFIED',
    agreedRootHex,
    generation: Number(genStr),
    quorumCount: bestCount
  };
}

module.exports = Object.freeze({
  computeMirrorSlotHint,
  computeMirrorSlotKeyHash,
  curryMirrorSlotPuzzleHash,
  validateMirrorEndpointSafety,
  verifyAndFilterActiveMirrorSlots,
  computeXchandleSlotHash,
  resolveXchandleToStore,
  verifyLiveXchandleRecord,
  queryLiveXchandle,
  resolveAethEndpointLadder,
  verifyGatewayMerkleQuorum
});
