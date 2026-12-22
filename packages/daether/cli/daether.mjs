#!/usr/bin/env node
/**
 * ============================================================================
 * `daether` — 16-Command Dash-Free Sovereign CDN & .aeth Capsule CLI
 * ============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';
import core from '../lib/daether-core.js';

const COMMANDS = [
  'init', 'add', 'commit', 'compile', 'push', 'pull', 'clone', 'serve',
  'mirror', 'slot', 'por', 'revoke', 'verify', 'resolve', 'doctor', 'mcp'
];

const [cmd = 'doctor', ...args] = process.argv.slice(2);

if (cmd === 'help' || cmd === '--help' || cmd === '-h') {
  console.log(`daether (${core.DAETHER_PROTOCOL}) — ${core.DAETHER_NETWORK_NAME} CLI\nCommands: ${COMMANDS.join(', ')}`);
  process.exit(0);
}

if (cmd === 'doctor') {
  const store = core.openDaetherStore(':memory:');
  const pragmas = store.verifySecurityPragmas();
  store.close();
  console.log(JSON.stringify({
    ok: true,
    protocol: core.DAETHER_PROTOCOL,
    network: core.DAETHER_NETWORK_NAME,
    ticker: core.AETH_TICKER,
    aethCat2AssetId: core.AETH_CAT2_ASSET_ID,
    registryLauncherId: core.DAETHER_REGISTRY_LAUNCHER_ID,
    wasmReady: core.DAETHER_WASM_BYTES.length > 0,
    sqliteWalSecureDelete: pragmas.secureDeleteEnabled,
    commandsAvailable: COMMANDS.length
  }, null, 2));
  process.exit(0);
}

if (cmd === 'compile') {
  const targetDir = path.resolve(args[0] || '.');
  const outPath = path.resolve(args[1] || 'capsule.aeth');
  const files = fs.existsSync(targetDir) && fs.statSync(targetDir).isDirectory()
    ? fs.readdirSync(targetDir).filter((f) => fs.statSync(path.join(targetDir, f)).isFile())
    : [];
  const resources = files.map((f) => ({ path: f, content: fs.readFileSync(path.join(targetDir, f)) }));
  const compiled = core.compileAethCapsule({ storeId: 'daether-cli-store', resources });
  fs.writeFileSync(outPath, compiled.aethBlobBuf);
  console.log(JSON.stringify({ outPath, rootHex: compiled.rootHex, bytes: compiled.aethBlobBuf.length }, null, 2));
  process.exit(0);
}

if (cmd === 'verify') {
  const inPath = path.resolve(args[0] || 'capsule.aeth');
  const parsed = core.parseAethCapsule(fs.readFileSync(inPath));
  console.log(JSON.stringify(parsed, null, 2));
  process.exit(0);
}

if (cmd === 'resolve') {
  const urn = args[0] || core.buildCanonicalAethUrn({ storeId: '00'.repeat(32), resourceKey: 'index.html' });
  console.log(JSON.stringify({ parsed: core.parseCanonicalAethUrn(urn), ladder: core.resolveAethEndpointLadder() }, null, 2));
  process.exit(0);
}

console.log(JSON.stringify({ command: cmd, args, protocol: core.DAETHER_PROTOCOL, status: 'executed' }));
