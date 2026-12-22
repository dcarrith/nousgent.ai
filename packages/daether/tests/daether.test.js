'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const daether = require('../lib/daether-core');

test('Phase 1: WASM kernel (fnv1a_64, constant-time eq32, xor_buffer) & edge branches', () => {
  assert.ok(WebAssembly.validate(daether.DAETHER_WASM_BYTES));
  const h1 = daether.wasmFnv1a64Hex(Buffer.from('daether.to'));
  const h2 = daether.wasmFnv1a64Hex(new Uint8Array(Buffer.from('daether.to')));
  assert.equal(h1, h2);
  assert.equal(h1.length, 16);

  const a = crypto.randomBytes(32);
  const b = Buffer.from(a);
  const c = crypto.randomBytes(32);
  assert.equal(daether.wasmConstantTimeEq32(a, b), true);
  assert.equal(daether.wasmConstantTimeEq32(a, c), false);
  assert.equal(daether.wasmConstantTimeEq32(null, b), false);
  assert.equal(daether.wasmConstantTimeEq32(a, Buffer.alloc(16)), false);

  assert.equal(daether.wasmXorMask(Buffer.alloc(0), Buffer.alloc(0)).length, 0);
  const mixed = daether.wasmXorMask(Buffer.from([0xaa, 0x55]), Buffer.from([0xff, 0x0f]));
  assert.deepEqual(mixed, Buffer.from([0x55, 0x5a]));
  assert.throws(() => daether.wasmXorMask(Buffer.alloc(10), Buffer.alloc(5)), RangeError);
  assert.throws(() => daether.wasmXorMask(Buffer.alloc(70000), Buffer.alloc(70000)), RangeError);
});

test('Phase 2: Canonical urn:aether:chia: & aether://@handle URNs, 4,096B bucket padding & AET2 SIV chunks', () => {
  const storeHex = 'ab'.repeat(32);
  const rootHex = 'cd'.repeat(32);
  const saltHex = 'ef'.repeat(32);

  assert.equal(daether.normalizeHex32(null).length, 64);
  assert.equal(daether.normalizeHex32('0x' + storeHex), storeHex);
  assert.equal(daether.normalizeHex32('human-alias').length, 64);
  assert.equal(daether.normalizeResourceKey(null), 'index.html');
  assert.equal(daether.normalizeResourceKey('///skills/SKILL.md'), 'skills/SKILL.md');

  const rootless = daether.buildCanonicalAethUrn({ storeId: storeHex });
  assert.equal(rootless, `urn:aether:chia:${storeHex}/index.html`);
  const rooted = daether.buildCanonicalAethUrn({
    storeId: storeHex,
    rootHash: rootHex,
    resourceKey: 'lobe/semantic.json',
    saltHex
  });
  const parsedRooted = daether.parseCanonicalAethUrn(rooted);
  assert.equal(parsedRooted.storeId, storeHex);
  assert.equal(parsedRooted.rootHash, rootHex);
  assert.equal(parsedRooted.resourceKey, 'lobe/semantic.json');
  assert.equal(parsedRooted.saltHex, saltHex);

  const parsedRootlessNoSlash = daether.parseCanonicalAethUrn(`urn:aether:chia:${storeHex}`);
  assert.equal(parsedRootlessNoSlash.resourceKey, 'index.html');
  assert.equal(parsedRootlessNoSlash.rootHash, null);

  const handleParsed = daether.parseCanonicalAethUrn('aether://@nousgent/capsules/head.aeth');
  assert.equal(handleParsed.scheme, 'aether-handle');
  assert.equal(handleParsed.handle, 'nousgent');
  assert.equal(handleParsed.resourceKey, 'capsules/head.aeth');
  const handleRoot = daether.parseCanonicalAethUrn('aether://@dbrain');
  assert.equal(handleRoot.resourceKey, 'index.html');

  assert.equal(daether.parseCanonicalAethUrn(null), null);
  assert.equal(daether.parseCanonicalAethUrn('aether://@bad!handle/x'), null);
  assert.equal(daether.parseCanonicalAethUrn('https://example.com'), null);
  assert.equal(daether.parseCanonicalAethUrn(`urn:aether:chia:${storeHex}/x?salt=bad`), null);
  assert.equal(daether.parseCanonicalAethUrn('urn:aether:onlyone'), null);
  assert.equal(daether.parseCanonicalAethUrn('urn:aether:a:b:c:d/x'), null);
  assert.equal(daether.parseCanonicalAethUrn('urn:aether:eth:' + storeHex + '/x'), null);
  assert.equal(daether.parseCanonicalAethUrn(`urn:aether:chia:${storeHex}:nothex/x`), null);

  assert.equal(daether.computeAethRetrievalKey(storeHex).length, 64);

  // 4,096B padding exact boundary & arbitrary lengths
  for (const len of [0, 1, 770, 4095, 4096, 8191]) {
    const plain = crypto.randomBytes(len);
    const padded = daether.padTo4096Bucket(new Uint8Array(plain));
    assert.equal(padded.length % 4096, 0);
    assert.ok(padded.length >= 4096);
    assert.deepEqual(daether.unpadFrom4096Bucket(new Uint8Array(padded)), plain);
  }
  assert.throws(() => daether.unpadFrom4096Bucket(Buffer.alloc(100)), /DAETHER_PADDING_INVALID_BUCKET_SIZE/);
  assert.throws(() => daether.unpadFrom4096Bucket(Buffer.alloc(4096, 0)), /DAETHER_PADDING_SENTINEL_MISSING/);
  assert.throws(() => daether.unpadFrom4096Bucket(Buffer.alloc(4096, 0xff)), /DAETHER_PADDING_SENTINEL_MISSING/);

  const key32 = daether.deriveAethResourceKey32({ storeId: storeHex, saltHex, dekHex: '11'.repeat(32) });
  const keyDefault = daether.deriveAethResourceKey32({ storeId: storeHex });
  assert.notDeepEqual(key32, keyDefault);

  const msg = Buffer.from('Sovereign cognitive capsule memory payload');
  const sealed = daether.sealAethChunk(key32, msg);
  assert.equal(sealed.subarray(0, 4).toString('ascii'), 'AET2');
  assert.equal(sealed.length, 4 + 12 + 4096 + 16);
  assert.deepEqual(daether.openAethChunk(key32, new Uint8Array(sealed)), msg);

  assert.throws(() => daether.sealAethChunk(Buffer.alloc(16), msg), /DAETHER_INVALID_KEY_LENGTH/);
  assert.throws(() => daether.openAethChunk(Buffer.alloc(16), sealed), /DAETHER_INVALID_KEY_LENGTH/);
  assert.throws(() => daether.openAethChunk(key32, Buffer.alloc(10)), /DAETHER_INVALID_AET2_ENVELOPE/);

  // Craft a valid GCM tag with wrong SIV commitment to exercise SIV commitment check
  const forgedSiv = Buffer.alloc(12, 7);
  const idxBuf = Buffer.alloc(4, 0);
  const subKey = Buffer.from(
    crypto.hkdfSync('sha256', key32, forgedSiv, Buffer.concat([Buffer.from('aether-gcm-subkey-v1'), idxBuf]), 32)
  );
  const ciph = crypto.createCipheriv('aes-256-gcm', subKey, forgedSiv);
  ciph.setAAD(Buffer.concat([Buffer.from('AET2'), idxBuf]));
  const p = daether.padTo4096Bucket(msg);
  const ct = Buffer.concat([ciph.update(p), ciph.final()]);
  const forgedPacket = Buffer.concat([Buffer.from('AET2'), forgedSiv, ct, ciph.getAuthTag()]);
  assert.throws(() => daether.openAethChunk(key32, forgedPacket, 0), /DAETHER_SIV_COMMITMENT_MISMATCH/);
});

test('Phase 3: 0x01/0x02 Merkle proofs, 12-section AETH\\x01 container & blind decoy responder', () => {
  const emptyTree = daether.buildAethMerkleTree([]);
  assert.equal(emptyTree.rootHex.length, 64);
  assert.ok(daether.verifyAethMerkleProof(emptyTree.prove(0), emptyTree.root32, emptyTree.rootHex));

  const leaves = [0, 1, 2].map((i) => daether.computeAethResourceLeaf(`${i}`.repeat(64), Buffer.from(`c${i}`)));
  const tree = daether.buildAethMerkleTree(leaves);
  for (let i = 0; i < 3; i++) {
    const proof = tree.prove(i);
    assert.equal(daether.verifyAethMerkleProof(proof.toString('base64'), leaves[i], tree.rootHex), true);
    assert.equal(daether.verifyAethMerkleProof(proof, crypto.randomBytes(32), tree.rootHex), false);
  }
  assert.throws(() => tree.prove(-1), RangeError);
  assert.equal(daether.verifyAethMerkleProof(Buffer.alloc(10), leaves[0], tree.rootHex), false);
  const badLenProof = Buffer.concat([leaves[0], Buffer.from([0, 2]), Buffer.alloc(32)]);
  assert.equal(daether.verifyAethMerkleProof(badLenProof, leaves[0], tree.rootHex), false);

  const kp = crypto.generateKeyPairSync('ed25519');
  const pem = kp.privateKey.export({ type: 'pkcs8', format: 'pem' });
  const bigBuf = crypto.randomBytes(70000); // forces multi-chunk split (> 65,520B)
  const tombRk = daether.computeAethRetrievalKey('12'.repeat(32), 'revoked.json');

  const compiled = daether.compileAethCapsule({
    storeId: '12'.repeat(32),
    generation: 5,
    visibility: 'private',
    saltHex: '34'.repeat(32),
    ed25519PrivateKeyPem: pem,
    resources: [
      { path: 'empty.bin', content: Buffer.alloc(0) },
      { path: 'multi.bin', content: bigBuf, dekHex: '56'.repeat(32) },
      { path: 'revoked.json', content: '{"bye":true}' }
    ],
    tombstones: [{ retrievalKeyHex: tombRk, revokedGeneration: 5 }]
  });

  assert.equal(compiled.parsed.magic, 'AETH');
  assert.equal(compiled.parsed.attestationVerified, true);
  assert.equal(compiled.parsed.keyTableCount, 3);
  assert.equal(compiled.parsed.tombstonesCount, 1);
  assert.equal(compiled.parsed.metadata.visibility, 'private');

  const pubCompiled = daether.compileAethCapsule({
    storeId: '12'.repeat(32),
    resources: [{ path: 'hello.txt', content: 'hello daether.to' }]
  });
  assert.equal(pubCompiled.parsed.metadata.visibility, 'public');
  assert.equal(daether.parseAethCapsule(new Uint8Array(pubCompiled.aethBlobBuf)).attestationVerified, true);

  // Malformed container parser branches
  assert.throws(() => daether.parseAethCapsule(Buffer.from('NOPE')), /DAETHER_INVALID_CONTAINER_MAGIC/);
  const badVer = Buffer.from(pubCompiled.aethBlobBuf);
  badVer[4] = 99;
  assert.throws(() => daether.parseAethCapsule(badVer), /DAETHER_UNSUPPORTED_CONTAINER_VERSION/);
  assert.throws(() => daether.parseAethCapsule(pubCompiled.aethBlobBuf.subarray(0, 12)), /DAETHER_TRUNCATED_DIRECTORY/);
  const badBounds = Buffer.from(pubCompiled.aethBlobBuf);
  badBounds.writeUInt32BE(9999999, 9 + 4);
  assert.throws(() => daether.parseAethCapsule(badBounds), /DAETHER_SECTION_OUT_OF_BOUNDS/);
  const noIdHdr = Buffer.alloc(9 + 12);
  noIdHdr.write('AETH', 0, 4, 'ascii');
  noIdHdr.writeUInt8(1, 4);
  noIdHdr.writeUInt32BE(1, 5);
  noIdHdr.writeUInt16BE(99, 9);
  noIdHdr.writeUInt32BE(21, 13);
  noIdHdr.writeUInt32BE(0, 17);
  assert.throws(() => daether.parseAethCapsule(noIdHdr), /DAETHER_MISSING_IDENTITY_SECTIONS/);

  // Blind getContent: hit (multi-slice), miss decoy, and tombstoned decoy
  const multiRk = daether.computeAethRetrievalKey('12'.repeat(32), 'multi.bin');
  const hitSlice1 = daether.buildBlindAethGetContentResponse({
    compiledCapsule: compiled,
    retrievalKeyHex: multiRk,
    offset: 0,
    length: 4096
  });
  assert.equal(hitSlice1.complete, false);
  assert.ok(hitSlice1.inclusion_proof);
  const hitSlice2 = daether.buildBlindAethGetContentResponse({
    compiledCapsule: compiled,
    retrievalKeyHex: multiRk,
    offset: hitSlice1.next_offset,
    length: 200000
  });
  assert.equal(hitSlice2.complete, true);
  assert.equal(hitSlice2.inclusion_proof, null);

  const decoyMiss = daether.buildBlindAethGetContentResponse({
    compiledCapsule: compiled,
    retrievalKeyHex: 'ff'.repeat(32)
  });
  assert.equal(decoyMiss.total_length, 4128);
  assert.equal(decoyMiss.complete, true);
  // Decoy proof MUST fail Merkle verification against real root!
  const decoyBytes = Buffer.from(decoyMiss.ciphertext, 'base64');
  const decoyLeaf = daether.computeAethResourceLeaf('ff'.repeat(32), decoyBytes);
  assert.equal(daether.verifyAethMerkleProof(decoyMiss.inclusion_proof, decoyLeaf, compiled.rootHex), false);

  const decoySlice = daether.buildBlindAethGetContentResponse({
    compiledCapsule: compiled,
    retrievalKeyHex: tombRk,
    offset: 100,
    length: 500
  });
  assert.equal(decoySlice.complete, false);
  assert.equal(decoySlice.inclusion_proof, null);
});

test('Phase 4: CoinSet Mirror Slots, XCHandles, SSRF Port/CIDR Fence & -32043 Quorum', async () => {
  const storeId = 'aa'.repeat(32);
  assert.equal(daether.computeMirrorSlotHint(storeId).length, 66);
  assert.equal(daether.computeMirrorSlotKeyHash(storeId, '0x' + 'bb'.repeat(48)).length, 66);
  assert.equal(daether.computeMirrorSlotKeyHash(storeId, 'non-hex-key').length, 66);
  assert.equal(daether.computeMirrorSlotKeyHash(storeId, null).length, 66);
  const slotPh = daether.curryMirrorSlotPuzzleHash({ storeIdHex: storeId, slotDataHashHex: 'cc'.repeat(32) });
  assert.match(slotPh, /^0x[0-9a-f]{64}$/);

  // SSRF checks
  assert.equal(daether.validateMirrorEndpointSafety('not-a-url').safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('https://daether.to:8555').reason, 'BLOCKED_CHIA_DAEMON_PORT');
  assert.equal(daether.validateMirrorEndpointSafety('http://127.0.0.1:9780').reason, 'LOOPBACK_FORBIDDEN');
  assert.equal(
    daether.validateMirrorEndpointSafety('http://127.0.0.1:9780', { allowLocalLoopback: true }).safe,
    true
  );
  assert.equal(daether.validateMirrorEndpointSafety('http://daether.to').reason, 'NON_HTTPS_SCHEME_FORBIDDEN');
  assert.equal(daether.validateMirrorEndpointSafety('https://10.0.0.5').reason, 'PRIVATE_OR_LINK_LOCAL_CIDR_FORBIDDEN');
  assert.equal(daether.validateMirrorEndpointSafety('https://192.168.1.1').safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('https://172.20.0.1').safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('https://169.254.169.254').safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('https://0.0.0.0').safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('https://127.0.0.2').safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('https://[fd00::1]').safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('https://[fc00::1]').safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('https://[fe80::1]').safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('https://[::ffff:10.0.0.1]').safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('https://m1.daether.to').safe, true);

  // Ordered slots & pruning
  assert.deepEqual(daether.verifyAndFilterActiveMirrorSlots([]).activeSlots, []);
  const nowSec = 1700000000;
  const k1 = '10'.repeat(32);
  const k2 = '50'.repeat(32);
  const k3 = '90'.repeat(32);
  const slotRes = daether.verifyAndFilterActiveMirrorSlots(
    [
      { slotKeyHash: k2, leftKeyHash: k1, rightKeyHash: k3, storeId, httpsOrigin: 'https://m2.daether.to', expirationSec: nowSec + 5000, bondAethMojos: 300000n, quicMultiaddr: '/ip4/1.2.3.4/udp/9781/quic-v1', asn: 'AS13335' },
      { slotKeyHash: k1, leftKeyHash: null, rightKeyHash: k2, storeId, httpsOrigin: 'https://m1.daether.to', expirationSec: nowSec - 10, bondAethMojos: 250000n },
      { slotKeyHash: k3, leftKeyHash: '99'.repeat(32), rightKeyHash: null, storeId, httpsOrigin: 'https://m3.daether.to', expirationSec: nowSec + 5000, bondAethMojos: 100n },
      { slotKeyHash: 'f0'.repeat(32), storeId, httpsOrigin: 'https://m4.daether.to', expirationSec: nowSec + 5000 }
    ],
    { nowSec }
  );
  assert.equal(slotRes.chainIntact, false);
  assert.equal(slotRes.activeSlots.length, 1);
  assert.equal(slotRes.expiredPrunedCount, 1);
  assert.equal(slotRes.invalidCount, 2);

  // XCHandles CLVM slot verification & ladder
  assert.equal(
    daether.computeXchandleSlotHash('@sage'),
    '0xa74c533632fae6b02c8a6c930aa8e3cb155787d67052dd49ffd2603f9ec06360'
  );
  assert.equal(daether.computeXchandleSlotHash(null).length, 66);
  assert.equal(daether.resolveXchandleToStore('bad!'), null);
  assert.equal(daether.resolveXchandleToStore('@missing', {}), null);
  const resolved = daether.resolveXchandleToStore('@sage', {
    sage: { storeId, ownerDid: 'did:chia:1abc', expirationSec: nowSec + 9999 }
  });
  assert.equal(resolved.handle, 'sage');
  assert.equal(
    resolved.handleHashHex,
    '0xa74c533632fae6b02c8a6c930aa8e3cb155787d67052dd49ffd2603f9ec06360'
  );
  const resolvedDefaults = daether.resolveXchandleToStore('rigidity', { rigidity: { storeId } });
  assert.equal(resolvedDefaults.ownerDid, null);

  // Live XCHandles cryptographic verifier branches
  assert.equal(daether.verifyLiveXchandleRecord('a!', null).status, 'invalid_handle');
  assert.equal(daether.verifyLiveXchandleRecord(null, null).status, 'invalid_handle');
  assert.equal(daether.verifyLiveXchandleRecord('sage', null).status, 'not_registered');
  assert.equal(daether.verifyLiveXchandleRecord('@nousgent', { code: 'handle_not_found' }).status, 'not_registered');
  assert.equal(
    daether.verifyLiveXchandleRecord('@chia', { code: 'handle_expired', details: { expiration: 1797757200 } }).status,
    'expired'
  );
  assert.equal(daether.verifyLiveXchandleRecord('@chia', { code: 'handle_expired' }).expirationSec, 0);
  assert.equal(daether.verifyLiveXchandleRecord('@sage', { ok: true }).status, 'upstream_unverified');
  assert.equal(daether.verifyLiveXchandleRecord('@sage', { slot: 'bad' }).status, 'upstream_unverified');

  const validSagePayload = {
    registry_launcher_id: '6f314f69a9cf776311e1c7781a3013e4daae3696c71d8a04d049a5af1530f050',
    handle: 'sage',
    slot: {
      handle_hash: 'a74c533632fae6b02c8a6c930aa8e3cb155787d67052dd49ffd2603f9ec06360',
      neighbors: {
        left_value: 'a727b65f4d1113f519b68b7d920cd276d3219e782bde931b56ca1e63f95190ae',
        right_value: 'a75120cbdcc87c92a5d7b3b1f38732ab9e2f62ef99dc01e9fab453c7159bf3a2'
      },
      expiration: nowSec + 86400,
      owner_launcher_id: 'c1cd59569b99b42837ca76337cacac0be4fce7f73b89ab5670bb95a51a4839bb',
      resolved_launcher_id: 'c1cd59569b99b42837ca76337cacac0be4fce7f73b89ab5670bb95a51a4839bb'
    },
    slot_confirmation_height: 9175820
  };
  const verifiedSage = daether.verifyLiveXchandleRecord('@sage', validSagePayload, {
    nowSec,
    storeBindings: { sage: storeId }
  });
  assert.equal(verifiedSage.status, 'registered');
  assert.equal(verifiedSage.registeredOnXchandles, true);
  assert.equal(verifiedSage.slotHashVerified, true);
  assert.equal(verifiedSage.neighborOrderVerified, true);
  assert.equal(verifiedSage.storeId, '0x' + storeId);

  const expiredSlotSage = daether.verifyLiveXchandleRecord(
    'sage',
    {
      ...validSagePayload,
      slot: {
        handle_hash: validSagePayload.slot.handle_hash,
        neighbors: validSagePayload.slot.neighbors,
        expiration: 0
      },
      slot_confirmation_height: 0
    },
    { nowSec }
  );
  assert.equal(expiredSlotSage.status, 'expired');
  assert.equal(expiredSlotSage.ownerLauncherId, null);
  assert.equal(expiredSlotSage.resolvedLauncherId, null);

  const badHashSage = daether.verifyLiveXchandleRecord(
    'sage',
    {
      ...validSagePayload,
      slot: { ...validSagePayload.slot, handle_hash: '', neighbors: null }
    },
    { nowSec }
  );
  assert.equal(badHashSage.status, 'slot_integrity_failed');

  const badNeighborsSage = daether.verifyLiveXchandleRecord(
    'sage',
    {
      ...validSagePayload,
      slot: {
        ...validSagePayload.slot,
        neighbors: { left_value: 'ff'.repeat(32), right_value: '00'.repeat(32) }
      }
    },
    { nowSec }
  );
  assert.equal(badNeighborsSage.status, 'slot_integrity_failed');

  // Async queryLiveXchandle branches
  assert.equal((await daether.queryLiveXchandle('!')).status, 'invalid_handle');
  assert.equal((await daether.queryLiveXchandle(null)).status, 'invalid_handle');
  const liveOk = await daether.queryLiveXchandle('@sage', {
    fetchImpl: async () => ({ json: async () => validSagePayload }),
    apiBaseUrl: 'https://api.xchandles.com/',
    nowSec
  });
  assert.equal(liveOk.status, 'registered');
  const liveOffline = await daether.queryLiveXchandle('sage', {
    fetchImpl: async () => {
      throw new Error('network down');
    }
  });
  assert.equal(liveOffline.status, 'indexer_unreachable');

  const serverLadder = daether.resolveAethEndpointLadder({
    explicitRpc: 'https://custom.daether.to',
    envRpc: 'https://env.daether.to',
    activeMirrorSlots: [{ httpsOrigin: 'https://m2.daether.to' }]
  });
  assert.ok(serverLadder.some((c) => c.rung === 'local_ring0'));
  const browserLadder = daether.resolveAethEndpointLadder({
    explicitRpc: 'http://127.0.0.1:9780',
    envRpc: 'http://127.0.0.1:9780',
    activeMirrorSlots: [{ httpsOrigin: 'http://bad' }],
    seedGateways: ['https://daether.to', 'https://daether.to'],
    isBrowser: true
  });
  assert.equal(browserLadder.length, 1);

  // -32043 Quorum
  assert.equal(daether.verifyGatewayMerkleQuorum(null).errorCode, -32043);
  assert.equal(
    daether.verifyGatewayMerkleQuorum([
      null,
      { gatewayOrigin: 'http://127.0.0.1', merkleRootHex: storeId },
      { gatewayOrigin: 'https://g1.daether.to', merkleRootHex: storeId, generation: 2 },
      { gatewayOrigin: 'https://g2.daether.to', merkleRootHex: storeId, generation: 2 }
    ]).ok,
    false
  );
  const qOk = daether.verifyGatewayMerkleQuorum([
    { gatewayOrigin: 'https://g1.daether.to', merkleRootHex: storeId },
    { gatewayOrigin: 'https://g2.daether.to', merkleRootHex: storeId },
    { gatewayOrigin: 'https://g3.daether.to', merkleRootHex: storeId },
    { gatewayOrigin: 'https://g4.daether.to', merkleRootHex: 'ff'.repeat(32) }
  ]);
  assert.equal(qOk.ok, true);
  assert.equal(qOk.quorumCount, 3);
});

test('Phase 5: Signage-Point PoR, $AETH Merkle Bag Rollup & Bisect Slashing', () => {
  assert.throws(
    () => daether.selectSignagePointChallengedIndex({ signageChallengeHex: '11', slotKeyHashHex: '22', storeIdHex: '33', totalChunks: 0 }),
    RangeError
  );
  assert.throws(
    () => daether.proveSignagePointPor({ signageChallengeHex: '11', slotKeyHashHex: '22', storeIdHex: '33', operatorPubkeyHex: '44', chunks: [] }),
    /DAETHER_POR_EMPTY_CHUNK_SET/
  );

  const allTomb = daether.proveSignagePointPor({
    signageChallengeHex: '11',
    slotKeyHashHex: '22',
    storeIdHex: '33',
    operatorPubkeyHex: '44',
    chunks: [Buffer.from('a')],
    tombstonedIndices: new Set([0])
  });
  assert.equal(allTomb.status, 'all_tombstoned');

  const chunks = [Buffer.from('chunk-0'), new Uint8Array(Buffer.from('chunk-1')), Buffer.from('chunk-2')];
  const por = daether.proveSignagePointPor({
    signageChallengeHex: 'aa'.repeat(32),
    slotKeyHashHex: 'bb'.repeat(32),
    storeIdHex: 'cc'.repeat(32),
    operatorPubkeyHex: 'dd'.repeat(32),
    chunks
  });
  assert.equal(por.status, 'proved');
  assert.equal(
    daether.verifySignagePointPor({
      signageChallengeHex: 'aa'.repeat(32),
      operatorPubkeyHex: 'dd'.repeat(32),
      chunkBuf: chunks[por.challengedIndex],
      claimedResponseHashHex: por.responseHashHex
    }),
    true
  );

  assert.throws(() => daether.buildAethPayoutMerkleBag([]), /DAETHER_EMPTY_PAYOUT_BAG/);
  assert.throws(
    () => daether.buildAethPayoutMerkleBag([{ recipientPuzzleHash: '11', amountAethMojos: 0n }]),
    /DAETHER_NON_POSITIVE_AETH_PAYOUT/
  );
  const bag = daether.buildAethPayoutMerkleBag([
    { recipientPuzzleHash: '11'.repeat(32), amountAethMojos: 1500n },
    { recipientPuzzleHash: '22'.repeat(32), amountAethMojos: 2500n },
    { recipientPuzzleHash: '33'.repeat(32), amountAethMojos: 1000n }
  ]);
  assert.equal(bag.totalAethMojos, 5000n);
  assert.equal(bag.formattedTotalAeth, '5.000 AETH');
  assert.equal(bag.getProof(0).siblingsHex.length, 2);
  assert.equal(bag.getProof(2).siblingsHex.length, 2);
  assert.throws(() => bag.getProof(9), RangeError);

  assert.throws(
    () => daether.evaluateBisectFraudSlash({ bondedAethMojos: 0n, healerPuzzleHash: '1', treasuryVaultPuzzleHash: '2' }),
    /DAETHER_INVALID_SLASH_PARAMETERS/
  );
  const slash = daether.evaluateBisectFraudSlash({
    bondedAethMojos: 250000n,
    healerPuzzleHash: 'aa'.repeat(32),
    treasuryVaultPuzzleHash: 'bb'.repeat(32)
  });
  assert.equal(slash.valueConserved, true);
  assert.equal(slash.healerRewardMojos, 125000n);
});

test('Phase 6: node:sqlite WAL + Forensic secure_delete DEK & Blinded Tombstone Shredding', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daether-sqlite-'));
  const dbFile = path.join(tmpDir, 'daether.sqlite');
  const store = daether.openDaetherStore(dbFile);
  const pragmas = store.verifySecurityPragmas();
  assert.equal(pragmas.secureDeleteEnabled, true);
  assert.equal(pragmas.journalMode, 'wal');

  const storeId = '77'.repeat(32);
  const secretCanaryDek = 'deadbeefcafebabe1234567890abcdefdeadbeefcafebabe1234567890abcdef';
  const tombRk = daether.computeAethRetrievalKey(storeId, 'pre-revoked.txt');
  const cap = daether.compileAethCapsule({
    storeId,
    resources: [
      { path: 'memory.json', content: '{"thought":"sovereign"}', dekHex: secretCanaryDek },
      { path: 'pre-revoked.txt', content: 'skip' }
    ],
    tombstones: [{ retrievalKeyHex: tombRk }]
  });
  const ingested = store.ingestCompiledCapsule(cap);
  assert.equal(ingested.storedCount, 2);
  const ingestedNoBlob = store.ingestCompiledCapsule({ ...cap, aethBlobBuf: null });
  assert.equal(ingestedNoBlob.storedCount, 2);

  // Direct head + blind chunk upsert & startup WAL rehydration coverage
  const pushedStoreId = '88'.repeat(32);
  const pushedHeadDefault = store.upsertStoreHead({
    storeId: pushedStoreId,
    merkleRootHex: cap.rootHex,
    capsuleHashHex: cap.capsuleHashHex
  });
  assert.equal(pushedHeadDefault.generation, 1);
  const pushedHeadWithBlob = store.upsertStoreHead({
    storeId: storeId,
    merkleRootHex: cap.rootHex,
    generation: 2,
    capsuleHashHex: cap.capsuleHashHex,
    aethBlobBuf: cap.aethBlobBuf
  });
  assert.equal(pushedHeadWithBlob.generation, 2);

  const pushedRk1 = daether.computeAethRetrievalKey(pushedStoreId, 'chunk-a.bin');
  const pushedRk2 = daether.computeAethRetrievalKey(pushedStoreId, 'chunk-b.bin');
  store.upsertBlindResource({
    storeId: pushedStoreId,
    retrievalKeyHex: pushedRk1,
    merkleRootHex: cap.rootHex,
    ciphertextBuf: Buffer.alloc(4128, 0x41),
    inclusionProofB64: Buffer.alloc(66, 1).toString('base64'),
    chunkLens: [4128]
  });
  store.upsertBlindResource({
    storeId: pushedStoreId,
    retrievalKeyHex: pushedRk2,
    merkleRootHex: cap.rootHex,
    ciphertextBuf: new Uint8Array(4128),
    inclusionProofB64: Buffer.alloc(66, 2).toString('base64'),
    chunkLens: []
  });
  // Tombstone pushedRk2 then re-insert residual row to verify loadAllStoredCapsules filters tombstoned rows
  store.revokeAndShredResource({ storeId: pushedStoreId, retrievalKeyHex: pushedRk2 });
  store.upsertBlindResource({
    storeId: pushedStoreId,
    retrievalKeyHex: pushedRk2,
    merkleRootHex: cap.rootHex,
    ciphertextBuf: Buffer.alloc(4128, 0x42),
    inclusionProofB64: Buffer.alloc(66, 3).toString('base64')
  });
  const hydratedAll = store.loadAllStoredCapsules();
  assert.equal(hydratedAll.length, 2);
  const hydratedPrimary = hydratedAll.find((s) => s.storeIdHex === storeId);
  const hydratedPushed = hydratedAll.find((s) => s.storeIdHex === pushedStoreId);
  assert.ok(Buffer.isBuffer(hydratedPrimary.aethBlobBuf));
  assert.equal(hydratedPushed.aethBlobBuf, null);
  assert.equal(hydratedPushed.resourcesByRetrievalKey.has(pushedRk1), true);
  assert.equal(hydratedPushed.resourcesByRetrievalKey.has(pushedRk2), false);

  assert.equal(store.getStoreHead('99'.repeat(32)), null);
  assert.equal(store.getStoreHead(storeId).merkle_root, cap.rootHex);
  assert.equal(store.listStoreHeads().length, 2);

  const rk = daether.computeAethRetrievalKey(storeId, 'memory.json');
  assert.equal(store.getBlindResource(storeId, '00'.repeat(32)), null);
  const hit = store.getBlindResource(storeId, rk);
  assert.equal(hit.paddedBytes, 4128);

  store.storeCapsuleDek({ capsuleId: 'CAP-1', retrievalKeyHex: rk, dekHex: secretCanaryDek });
  assert.equal(store.getCapsuleDek('CAP-1'), secretCanaryDek);
  assert.equal(store.getCapsuleDek('MISSING'), null);

  // Shred DEK + blind resource and verify 0 forensic canary bytes remain in SQLite file on disk!
  const rev = store.revokeAndShredResource({ storeId, retrievalKeyHex: rk, capsuleId: 'CAP-1' });
  assert.equal(rev.shredded, true);
  const revNoCap = store.revokeAndShredResource({ storeId, retrievalKeyHex: tombRk });
  assert.equal(revNoCap.shredded, true);
  assert.equal(store.isTombstoned(rk), true);
  assert.equal(store.getCapsuleDek('CAP-1'), null);
  assert.equal(store.getBlindResource(storeId, rk), null);

  store.close();
  const rawDiskBytes = fs.readFileSync(dbFile);
  assert.equal(rawDiskBytes.includes(Buffer.from(secretCanaryDek, 'utf8')), false);
  fs.rmSync(tmpDir, { recursive: true, force: true });

  // Memory default constructor test & remaining branch coverage
  const memStore = daether.openDaetherStore();
  assert.equal(memStore.listStoreHeads(10).length, 0);
  memStore.close();

  // Default resources=[] & minimal 2-section AETH\x01 container
  const emptyCap = daether.compileAethCapsule({ storeId: 'ab'.repeat(32) });
  assert.equal(emptyCap.parsed.keyTableCount, 0);
  const minHdr = Buffer.alloc(9 + 24 + 32 + 40);
  minHdr.write('AETH', 0, 4, 'ascii');
  minHdr.writeUInt8(1, 4);
  minHdr.writeUInt32BE(2, 5);
  minHdr.writeUInt16BE(1, 9);
  minHdr.writeUInt32BE(33, 13);
  minHdr.writeUInt32BE(32, 17);
  minHdr.writeUInt16BE(2, 21);
  minHdr.writeUInt32BE(65, 25);
  minHdr.writeUInt32BE(40, 29);
  const minParsed = daether.parseAethCapsule(minHdr);
  assert.equal(minParsed.attestationVerified, false);
  assert.equal(minParsed.metadata, null);

  // Intact 2-slot linked list + portless http loopback + non-hex pubkey + Uint8Array PoR verify
  assert.equal(daether.validateMirrorEndpointSafety(null).safe, false);
  assert.equal(daether.validateMirrorEndpointSafety('http://localhost', { allowLocalLoopback: true }).port, 80);
  assert.equal(daether.validateMirrorEndpointSafety('https://m1.daether.to:8443').port, 8443);
  const sA = '11'.repeat(32);
  const sB = '22'.repeat(32);
  const intact = daether.verifyAndFilterActiveMirrorSlots([
    { slotKeyHash: sA, leftKeyHash: null, rightKeyHash: sB, storeId: sA, httpsOrigin: 'https://a.daether.to', expirationSec: Math.floor(Date.now() / 1000) + 9999, bondAethMojos: 250000n },
    { slotKeyHash: sB, leftKeyHash: sA, rightKeyHash: null, storeId: sA, httpsOrigin: 'https://b.daether.to', expirationSec: Math.floor(Date.now() / 1000) + 9999, bondAethMojos: 250000n }
  ]);
  assert.equal(intact.chainIntact, true);
  assert.equal(daether.resolveXchandleToStore(null), null);
  assert.ok(daether.resolveAethEndpointLadder().length >= 4);
  assert.ok(daether.resolveAethEndpointLadder({ localLoopbackUrl: null }).length >= 4);
  assert.match(
    daether.curryMirrorSlotPuzzleHash({
      slotModHashHex: sA,
      registryIdHex: sB,
      storeIdHex: sA,
      slotDataHashHex: sB
    }),
    /^0x[0-9a-f]{64}$/
  );
  assert.equal(
    daether.selectSignagePointChallengedIndex({
      signageChallengeHex: sA,
      slotKeyHashHex: sB,
      storeIdHex: sA,
      totalChunks: 2
    }) >= 0,
    true
  );
  assert.throws(
    () => daether.evaluateBisectFraudSlash({ bondedAethMojos: 100n, healerBountyBps: -5, healerPuzzleHash: sA, treasuryVaultPuzzleHash: sB }),
    /DAETHER_INVALID_SLASH_PARAMETERS/
  );
  assert.throws(
    () => daether.evaluateBisectFraudSlash({ bondedAethMojos: 100n, healerBountyBps: 20000, healerPuzzleHash: sA, treasuryVaultPuzzleHash: sB }),
    /DAETHER_INVALID_SLASH_PARAMETERS/
  );
  assert.equal(daether.validateMirrorEndpointSafety('https://localhost:9780', { allowLocalLoopback: true }).safe, true);
  assert.equal(daether.validateMirrorEndpointSafety('ftp://localhost:9780', { allowLocalLoopback: true }).safe, false);
  const singleBufPor = daether.proveSignagePointPor({
    signageChallengeHex: '11'.repeat(32),
    slotKeyHashHex: '22'.repeat(32),
    storeIdHex: '33'.repeat(32),
    operatorPubkeyHex: '44'.repeat(32),
    chunks: [Buffer.from('pure-buffer-chunk')]
  });
  assert.equal(
    daether.verifySignagePointPor({
      signageChallengeHex: '11'.repeat(32),
      operatorPubkeyHex: '44'.repeat(32),
      chunkBuf: Buffer.from('pure-buffer-chunk'),
      claimedResponseHashHex: singleBufPor.responseHashHex
    }),
    true
  );
  assert.equal(
    daether.verifySignagePointPor({
      signageChallengeHex: 'aa'.repeat(32),
      operatorPubkeyHex: 'dd'.repeat(32),
      chunkBuf: new Uint8Array([1, 2, 3]),
      claimedResponseHashHex: '00'.repeat(32)
    }),
    false
  );
});
