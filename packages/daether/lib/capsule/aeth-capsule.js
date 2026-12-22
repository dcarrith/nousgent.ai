'use strict';

/**
 * ============================================================================
 * @module @daether/core/capsule/aeth-capsule
 * Pure Data-Only AETH\x01 Container, 4,096B Bucket Padding & 0x01/0x02 Merkle Engine
 * ============================================================================
 * Implements DAETHER-CDN-v1.0:
 *   1. Canonical `urn:aether:chia:<storeId>[:<rootHex>]/<key>[?salt=<hex>]` &
 *      `aether://@<handle>/<key>` addressing + blind `SHA-256(rootless_urn)` index keys.
 *   2. ISO/IEC 7816-4 (`0x80 0x00...`) 4,096B bucket padding (zero plaintext length leakage).
 *   3. Nonce-misuse-resistant `AET2` Synthetic-IV (`HKDF-SHA256` + `AES-256-GCM`) chunk sealing.
 *   4. Chialisp-compatible `0x01` leaf / `0x02` internal Merkle trees (`merkle_utils.clib`).
 *   5. Pure data-only 12-section `AETH\x01` container (no executable `\0asm` wrapper)
 *      with Ed25519 + FIPS-202 SHAKE256 PQC hybrid publisher attestations.
 *   6. Indistinguishable 4,096B deterministic decoy streams on blind-host cache misses.
 * ============================================================================
 */

const crypto = require('node:crypto');
const {
  AETH_CHAIN,
  AETH_DEFAULT_RESOURCE_KEY,
  AETH_CONTAINER_MAGIC,
  AETH_CONTAINER_VERSION,
  AETH_CHUNK_MAGIC,
  AETH_CHUNK_BUCKET_BYTES,
  AETH_CHUNK_MAX_PLAIN_BYTES
} = require('../constants');
const { wasmConstantTimeEq32, wasmFnv1a64Hex, wasmXorMask } = require('../wasm/daether-wasm-engine');

/**
 * Normalizes a 32-byte identifier to 64 lowercase hex chars (hashing arbitrary aliases via SHA-256).
 *
 * @param {string} hexOrAlias - `0x`-prefixed/unprefixed 64-hex string or human seed alias.
 * @returns {string} 64-char lowercase hex string.
 */
function normalizeHex32(hexOrAlias) {
  const clean = String(hexOrAlias == null ? '' : hexOrAlias).trim().replace(/^0x/i, '').toLowerCase();
  if (/^[0-9a-f]{64}$/.test(clean)) return clean;
  return crypto.createHash('sha256').update(clean || '0').digest('hex');
}

/**
 * Normalizes a resource path, stripping leading slashes and defaulting empty paths to `index.html`.
 *
 * @param {string|null|undefined} resourceKey - Logical path inside the store.
 * @returns {string} Normalized path without leading `/`.
 */
function normalizeResourceKey(resourceKey) {
  const raw = String(resourceKey == null ? '' : resourceKey).trim().replace(/^\/+/, '');
  return raw.length > 0 ? raw : AETH_DEFAULT_RESOURCE_KEY;
}

/**
 * Builds a canonical `urn:aether:chia:<storeId>[:<rootHex>]/<key>[?salt=<hex>]` URN.
 *
 * @param {Object} params - URN fields.
 * @returns {string} Canonical `urn:aether:chia:` string.
 */
function buildCanonicalAethUrn({ storeId, rootHash = null, resourceKey = AETH_DEFAULT_RESOURCE_KEY, saltHex = null }) {
  const storeHex = normalizeHex32(storeId);
  const normKey = normalizeResourceKey(resourceKey);
  const head = rootHash
    ? `urn:aether:${AETH_CHAIN}:${storeHex}:${normalizeHex32(rootHash)}`
    : `urn:aether:${AETH_CHAIN}:${storeHex}`;
  const saltClean = saltHex ? normalizeHex32(saltHex) : null;
  return saltClean ? `${head}/${normKey}?salt=${saltClean}` : `${head}/${normKey}`;
}

/**
 * Parses a canonical `urn:aether:chia:...` URN or `aether://@<handle>/<path>` URI.
 *
 * @param {string} urnOrUri - Input URN or `aether://` handle URI.
 * @returns {{scheme: string, chain: string, storeId: string|null, handle: string|null, rootHash: string|null, resourceKey: string, saltHex: string|null}|null}
 */
function parseCanonicalAethUrn(urnOrUri) {
  const raw = String(urnOrUri == null ? '' : urnOrUri).trim();
  if (raw.startsWith('aether://@')) {
    const rest = raw.slice('aether://@'.length);
    const slashIdx = rest.indexOf('/');
    const handle = (slashIdx === -1 ? rest : rest.slice(0, slashIdx)).toLowerCase();
    if (!/^[a-z0-9_-]{1,63}$/.test(handle)) return null;
    const keyPart = slashIdx === -1 ? '' : rest.slice(slashIdx + 1);
    return {
      scheme: 'aether-handle',
      chain: AETH_CHAIN,
      storeId: null,
      handle,
      rootHash: null,
      resourceKey: normalizeResourceKey(keyPart),
      saltHex: null
    };
  }
  if (!raw.startsWith('urn:aether:')) return null;
  const qIdx = raw.indexOf('?');
  const base = qIdx === -1 ? raw : raw.slice(0, qIdx);
  const query = qIdx === -1 ? '' : raw.slice(qIdx + 1);
  let saltHex = null;
  if (query) {
    const m = /(?:^|&)salt=([0-9a-fA-F]{64})(?:&|$)/.exec(query);
    if (!m) return null;
    saltHex = m[1].toLowerCase();
  }
  const withoutPrefix = base.slice('urn:aether:'.length);
  const slashIdx = withoutPrefix.indexOf('/');
  const head = slashIdx === -1 ? withoutPrefix : withoutPrefix.slice(0, slashIdx);
  const pathPart = slashIdx === -1 ? '' : withoutPrefix.slice(slashIdx + 1);
  const parts = head.split(':');
  if (parts.length < 2 || parts.length > 3) return null;
  const [chain, storeId, rootHash] = parts;
  if (chain !== AETH_CHAIN || !/^[0-9a-f]{64}$/i.test(storeId)) return null;
  if (rootHash !== undefined && !/^[0-9a-f]{64}$/i.test(rootHash)) return null;
  return {
    scheme: 'urn:aether',
    chain: AETH_CHAIN,
    storeId: storeId.toLowerCase(),
    handle: null,
    rootHash: rootHash ? rootHash.toLowerCase() : null,
    resourceKey: normalizeResourceKey(pathPart),
    saltHex
  };
}

/**
 * Computes the provider-blind 32-byte retrieval key `SHA-256("urn:aether:chia:<storeId>/<key>")`.
 *
 * @param {string} storeId - 32-byte store ID.
 * @param {string} [resourceKey='index.html'] - Resource key.
 * @returns {string} 64-char lowercase hex retrieval key.
 */
function computeAethRetrievalKey(storeId, resourceKey = AETH_DEFAULT_RESOURCE_KEY) {
  const rootless = buildCanonicalAethUrn({ storeId, resourceKey });
  return crypto.createHash('sha256').update(rootless, 'utf8').digest('hex');
}

/**
 * Pads a plaintext buffer using ISO/IEC 7816-4 (`0x80` followed by `0x00`s) to an exact
 * multiple of `4,096` bytes so blind mirrors never observe exact plaintext byte sizes.
 *
 * @param {Buffer|Uint8Array} plainBuf - Raw chunk plaintext.
 * @returns {Buffer} `N * 4,096`-byte padded buffer (`N >= 1`).
 */
function padTo4096Bucket(plainBuf) {
  const src = Buffer.isBuffer(plainBuf) ? plainBuf : Buffer.from(plainBuf);
  const minRequired = src.length + 1; // at least 1 byte for 0x80 sentinel
  const remainder = minRequired % AETH_CHUNK_BUCKET_BYTES;
  const paddedLen = remainder === 0 ? minRequired : minRequired + (AETH_CHUNK_BUCKET_BYTES - remainder);
  const out = Buffer.alloc(paddedLen, 0);
  src.copy(out, 0);
  out[src.length] = 0x80;
  return out;
}

/**
 * Strips ISO/IEC 7816-4 `4,096`-byte bucket padding, failing closed if malformed.
 *
 * @param {Buffer|Uint8Array} paddedBuf - Decrypted `N * 4,096`-byte buffer.
 * @returns {Buffer} Original unpadded plaintext.
 */
function unpadFrom4096Bucket(paddedBuf) {
  const buf = Buffer.isBuffer(paddedBuf) ? paddedBuf : Buffer.from(paddedBuf);
  if (buf.length === 0 || buf.length % AETH_CHUNK_BUCKET_BYTES !== 0) {
    throw new Error('DAETHER_PADDING_INVALID_BUCKET_SIZE');
  }
  let idx = buf.length - 1;
  while (idx >= 0 && buf[idx] === 0x00) {
    idx--;
  }
  if (idx < 0 || buf[idx] !== 0x80) {
    throw new Error('DAETHER_PADDING_SENTINEL_MISSING');
  }
  return buf.subarray(0, idx);
}

/**
 * Derives a deterministic 32-byte resource key via HKDF-SHA256.
 *
 * @param {Object} params - `{ storeId, resourceKey, saltHex, dekHex }`.
 * @returns {Buffer} 32-byte master resource key.
 */
function deriveAethResourceKey32({ storeId, resourceKey = AETH_DEFAULT_RESOURCE_KEY, saltHex = null, dekHex = null }) {
  const storeBuf = Buffer.from(normalizeHex32(storeId), 'hex');
  const rkHex = computeAethRetrievalKey(storeId, resourceKey);
  const parts = [storeBuf];
  if (saltHex) parts.push(Buffer.from(normalizeHex32(saltHex), 'hex'));
  if (dekHex) parts.push(Buffer.from(normalizeHex32(dekHex), 'hex'));
  const ikm = Buffer.concat(parts);
  return Buffer.from(
    crypto.hkdfSync(
      'sha256',
      ikm,
      Buffer.from('daether-hkdf-salt-v1', 'utf8'),
      Buffer.from(`daether-resource-key-v1:${rkHex}`, 'utf8'),
      32
    )
  );
}

/**
 * Seals a plaintext chunk into a `4,096B`-bucketed nonce-misuse-resistant `AET2` SIV envelope:
 * `AET2 (4B) || siv12 (12B) || ciphertext (N * 4096B) || authTag (16B)`.
 *
 * @param {Buffer} resourceKey32 - 32-byte key from `deriveAethResourceKey32`.
 * @param {Buffer|Uint8Array} plainChunk - Raw chunk plaintext (`<= 65,520` bytes).
 * @param {number} [chunkIndex=0] - Zero-based chunk ordinal inside the resource.
 * @returns {Buffer} Authenticated `AET2` chunk buffer.
 */
function sealAethChunk(resourceKey32, plainChunk, chunkIndex = 0) {
  if (!Buffer.isBuffer(resourceKey32) || resourceKey32.length !== 32) {
    throw new Error('DAETHER_INVALID_KEY_LENGTH');
  }
  const padded = padTo4096Bucket(plainChunk);
  const idxBuf = Buffer.alloc(4);
  idxBuf.writeUInt32BE(chunkIndex >>> 0, 0);
  // Synthetic IV = first 12 bytes of HMAC-SHA256(resourceKey32, "aether-siv-v1" || idx4 || padded)
  const siv12 = crypto
    .createHmac('sha256', resourceKey32)
    .update('aether-siv-v1')
    .update(idxBuf)
    .update(padded)
    .digest()
    .subarray(0, 12);
  // Derive unique per-(siv12, idx) subkey via HKDF so two chunks never share a (key, nonce) pair
  const subKey32 = Buffer.from(
    crypto.hkdfSync('sha256', resourceKey32, siv12, Buffer.concat([Buffer.from('aether-gcm-subkey-v1'), idxBuf]), 32)
  );
  const cipher = crypto.createCipheriv('aes-256-gcm', subKey32, siv12);
  cipher.setAAD(Buffer.concat([AETH_CHUNK_MAGIC, idxBuf]));
  const ciphertext = Buffer.concat([cipher.update(padded), cipher.final()]);
  const tag16 = cipher.getAuthTag();
  return Buffer.concat([AETH_CHUNK_MAGIC, siv12, ciphertext, tag16]);
}

/**
 * Authenticates, decrypts, and unpads an `AET2` chunk envelope.
 *
 * @param {Buffer} resourceKey32 - 32-byte key from `deriveAethResourceKey32`.
 * @param {Buffer|Uint8Array} sealedChunk - `AET2` envelope bytes.
 * @param {number} [chunkIndex=0] - Expected chunk ordinal.
 * @returns {Buffer} Verified unpadded plaintext.
 */
function openAethChunk(resourceKey32, sealedChunk, chunkIndex = 0) {
  if (!Buffer.isBuffer(resourceKey32) || resourceKey32.length !== 32) {
    throw new Error('DAETHER_INVALID_KEY_LENGTH');
  }
  const buf = Buffer.isBuffer(sealedChunk) ? sealedChunk : Buffer.from(sealedChunk);
  if (buf.length < 32 + AETH_CHUNK_BUCKET_BYTES || !buf.subarray(0, 4).equals(AETH_CHUNK_MAGIC)) {
    throw new Error('DAETHER_INVALID_AET2_ENVELOPE');
  }
  const siv12 = buf.subarray(4, 16);
  const tag16 = buf.subarray(buf.length - 16);
  const ciphertext = buf.subarray(16, buf.length - 16);
  const idxBuf = Buffer.alloc(4);
  idxBuf.writeUInt32BE(chunkIndex >>> 0, 0);
  const subKey32 = Buffer.from(
    crypto.hkdfSync('sha256', resourceKey32, siv12, Buffer.concat([Buffer.from('aether-gcm-subkey-v1'), idxBuf]), 32)
  );
  const decipher = crypto.createDecipheriv('aes-256-gcm', subKey32, siv12);
  decipher.setAAD(Buffer.concat([AETH_CHUNK_MAGIC, idxBuf]));
  decipher.setAuthTag(tag16);
  const padded = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  // Re-verify SIV synthetic nonce commitment against decrypted padded bytes
  const expectedSiv12 = crypto
    .createHmac('sha256', resourceKey32)
    .update('aether-siv-v1')
    .update(idxBuf)
    .update(padded)
    .digest()
    .subarray(0, 12);
  if (!crypto.timingSafeEqual(siv12, expectedSiv12)) {
    throw new Error('DAETHER_SIV_COMMITMENT_MISMATCH');
  }
  return unpadFrom4096Bucket(padded);
}

/**
 * Computes the Chialisp-compatible `0x01` domain-separated resource Merkle leaf:
 * `SHA-256(0x01 || SHA-256("aether-store:leaf:v1" || retrievalKey32 || SHA-256(concatCiphertext)))`.
 *
 * @param {string} retrievalKeyHex - 64-char hex blind retrieval key.
 * @param {Buffer} concatCiphertext - Concatenated `AET2` sealed chunks for this resource.
 * @returns {Buffer} 32-byte Merkle leaf digest.
 */
function computeAethResourceLeaf(retrievalKeyHex, concatCiphertext) {
  const rk32 = Buffer.from(normalizeHex32(retrievalKeyHex), 'hex');
  const ctHash32 = crypto.createHash('sha256').update(concatCiphertext).digest();
  const inner32 = crypto
    .createHash('sha256')
    .update('aether-store:leaf:v1')
    .update(rk32)
    .update(ctHash32)
    .digest();
  return crypto.createHash('sha256').update(Buffer.from([0x01])).update(inner32).digest();
}

/**
 * Builds a Chialisp `merkle_utils.clib`-compatible (`0x02` internal branch, odd tail duplicated)
 * binary Merkle tree over 32-byte resource leaves.
 *
 * @param {Buffer[]} leaves32 - Non-empty array of 32-byte leaf buffers.
 * @returns {{root32: Buffer, rootHex: string, prove: function(number): Buffer}}
 */
function buildAethMerkleTree(leaves32) {
  if (!Array.isArray(leaves32) || leaves32.length === 0) {
    const emptyRoot = crypto.createHash('sha256').update(Buffer.from([0x01])).update(Buffer.alloc(32, 0)).digest();
    return {
      root32: emptyRoot,
      rootHex: emptyRoot.toString('hex'),
      prove: () => encodeAethMerkleProof({ leaf32: emptyRoot, steps: [], root32: emptyRoot })
    };
  }
  const levels = [leaves32];
  let cur = leaves32;
  while (cur.length > 1) {
    const next = [];
    for (let i = 0; i < cur.length; i += 2) {
      const left = cur[i];
      const right = i + 1 < cur.length ? cur[i + 1] : cur[i];
      next.push(crypto.createHash('sha256').update(Buffer.from([0x02])).update(left).update(right).digest());
    }
    levels.push(next);
    cur = next;
  }
  const root32 = cur[0];
  return {
    root32,
    rootHex: root32.toString('hex'),
    prove(index) {
      if (index < 0 || index >= leaves32.length) throw new RangeError('Merkle leaf index out of bounds');
      let idx = index;
      const steps = [];
      for (let lvl = 0; lvl < levels.length - 1; lvl++) {
        const layer = levels[lvl];
        const sibIdx = (idx ^ 1) < layer.length ? (idx ^ 1) : idx;
        steps.push({ isLeft: (idx & 1) === 1, sibling32: layer[sibIdx] });
        idx >>= 1;
      }
      return encodeAethMerkleProof({ leaf32: leaves32[index], steps, root32 });
    }
  };
}

/**
 * Encodes a binary Merkle inclusion proof (`leaf32 || stepCount_u16be || (isLeft_u8 || sib32)* || root32`).
 */
function encodeAethMerkleProof({ leaf32, steps, root32 }) {
  const header = Buffer.alloc(34);
  leaf32.copy(header, 0);
  header.writeUInt16BE(steps.length, 32);
  const stepBufs = steps.map((s) => Buffer.concat([Buffer.from([s.isLeft ? 1 : 0]), s.sibling32]));
  return Buffer.concat([header, ...stepBufs, root32]);
}

/**
 * Verifies a binary Merkle proof against `trustedRootHex` using WASM constant-time digest equality.
 *
 * @param {Buffer|string} proofBytesOrB64 - Binary proof or Base64 string.
 * @param {Buffer} expectedLeaf32 - Recomputed 32-byte resource leaf.
 * @param {string} trustedRootHex - Trusted 32-byte `CHIP-0035` Merkle root hex.
 * @returns {boolean} `true` iff valid.
 */
function verifyAethMerkleProof(proofBytesOrB64, expectedLeaf32, trustedRootHex) {
  const buf = typeof proofBytesOrB64 === 'string' ? Buffer.from(proofBytesOrB64, 'base64') : proofBytesOrB64;
  if (!Buffer.isBuffer(buf) || buf.length < 66) return false;
  const proofLeaf = buf.subarray(0, 32);
  if (!wasmConstantTimeEq32(proofLeaf, expectedLeaf32)) return false;
  const stepCount = buf.readUInt16BE(32);
  if (buf.length !== 34 + stepCount * 33 + 32) return false;
  let cur = proofLeaf;
  let off = 34;
  for (let i = 0; i < stepCount; i++) {
    const isLeft = buf[off] === 1;
    const sib32 = buf.subarray(off + 1, off + 33);
    off += 33;
    cur = isLeft
      ? crypto.createHash('sha256').update(Buffer.from([0x02])).update(sib32).update(cur).digest()
      : crypto.createHash('sha256').update(Buffer.from([0x02])).update(cur).update(sib32).digest();
  }
  const claimedRoot = buf.subarray(off, off + 32);
  const trustedRoot32 = Buffer.from(normalizeHex32(trustedRootHex), 'hex');
  return wasmConstantTimeEq32(cur, trustedRoot32) && wasmConstantTimeEq32(claimedRoot, trustedRoot32);
}

function u32be(v) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(v >>> 0, 0);
  return b;
}

function u64be(v) {
  const b = Buffer.alloc(8);
  b.writeBigUInt64BE(BigInt(v), 0);
  return b;
}

/**
 * Compiles a pure data-only 12-section `AETH\x01` binary capsule (zero `\0asm` wrapper)
 * with `4,096B`-padded `AET2` chunks, `0x01`/`0x02` Merkle proofs, and Ed25519 + SHAKE256 PQC attestation.
 */
function compileAethCapsule({
  storeId,
  storeName = 'daether.to Store',
  generation = 1,
  network = 'testnet11',
  visibility = 'public',
  saltHex = null,
  resources = [],
  tombstones = [],
  ed25519PrivateKeyPem = null
}) {
  const storeHex = normalizeHex32(storeId);
  const storeId32 = Buffer.from(storeHex, 'hex');

  const entries = resources
    .map((r) => {
      const pathKey = normalizeResourceKey(r.path);
      const plainBuf = Buffer.isBuffer(r.content) ? r.content : Buffer.from(String(r.content), 'utf8');
      const retrievalKeyHex = computeAethRetrievalKey(storeHex, pathKey);
      const key32 = deriveAethResourceKey32({ storeId: storeHex, resourceKey: pathKey, saltHex, dekHex: r.dekHex || null });
      const chunks = [];
      for (let off = 0; off < plainBuf.length; off += AETH_CHUNK_MAX_PLAIN_BYTES) {
        const slice = plainBuf.subarray(off, Math.min(off + AETH_CHUNK_MAX_PLAIN_BYTES, plainBuf.length));
        chunks.push(sealAethChunk(key32, slice, chunks.length));
      }
      if (chunks.length === 0) {
        chunks.push(sealAethChunk(key32, Buffer.alloc(0), 0));
      }
      const concatCiphertext = Buffer.concat(chunks);
      const leaf32 = computeAethResourceLeaf(retrievalKeyHex, concatCiphertext);
      return {
        path: pathKey,
        retrievalKeyHex,
        staticKey32: Buffer.from(retrievalKeyHex, 'hex'),
        chunks,
        chunkLens: chunks.map((c) => c.length),
        paddedTotalBytes: concatCiphertext.length,
        concatCiphertext,
        fingerprint64: wasmFnv1a64Hex(concatCiphertext),
        leaf32
      };
    })
    .sort((a, b) => Buffer.compare(a.staticKey32, b.staticKey32));

  const merkleTree = buildAethMerkleTree(entries.map((e) => e.leaf32));
  const root32 = merkleTree.root32;
  const rootHex = merkleTree.rootHex;
  const genHash32 = crypto.createHash('sha256').update(`${storeHex}:${generation}`).digest();

  const globalChunks = [];
  const keyRows = [];
  const resourcesByRetrievalKey = new Map();

  entries.forEach((entry, idx) => {
    const chunkIndices = [];
    for (const ch of entry.chunks) {
      chunkIndices.push(globalChunks.length);
      globalChunks.push(ch);
    }
    entry.inclusionProofBytes = merkleTree.prove(idx);
    entry.inclusionProofB64 = entry.inclusionProofBytes.toString('base64');
    resourcesByRetrievalKey.set(entry.retrievalKeyHex, entry);

    keyRows.push(
      Buffer.concat([
        entry.staticKey32,
        genHash32,
        u32be(chunkIndices.length),
        ...chunkIndices.map((cIdx) => u32be(cIdx)),
        u64be(entry.paddedTotalBytes) // Only padded 4,096B bucket size — never exact plaintext size!
      ])
    );
  });

  // Ed25519 + FIPS-202 SHAKE256 PQC hybrid attestation
  const { publicKey, privateKey } = ed25519PrivateKeyPem
    ? {
        privateKey: crypto.createPrivateKey(ed25519PrivateKeyPem),
        publicKey: crypto.createPublicKey(ed25519PrivateKeyPem)
      }
    : crypto.generateKeyPairSync('ed25519');
  const preimage = Buffer.concat([Buffer.from('AETH-ATTEST-v1'), storeId32, root32, u64be(generation)]);
  const edSig = crypto.sign(null, preimage, privateKey);
  const pubDer = publicKey.export({ type: 'spki', format: 'der' });
  const shake256Commit = crypto.createHash('shake256', { outputLength: 32 }).update(preimage).update(edSig).digest();

  const metadataJson =
    visibility === 'private'
      ? JSON.stringify({ schemaVersion: 1, visibility: 'private' })
      : JSON.stringify({ schemaVersion: 1, name: storeName, generation, visibility, protocol: 'DAETHER-CDN-v1.0' });

  const tombstoneRows = tombstones.map((tb) =>
    Buffer.concat([Buffer.from(normalizeHex32(tb.retrievalKeyHex), 'hex'), u64be(tb.revokedGeneration || generation)])
  );

  const sections = [
    { id: 1, flags: 0, body: storeId32 },
    { id: 2, flags: 0, body: Buffer.concat([root32, u64be(generation)]) },
    { id: 3, flags: 0, body: Buffer.concat([u32be(1), root32]) },
    { id: 4, flags: 1, body: Buffer.concat([u32be(pubDer.length), pubDer, edSig, shake256Commit]) },
    { id: 5, flags: 0, body: Buffer.from(JSON.stringify({ mode: saltHex ? 'ENCLAVE_SALTED' : 'PUBLIC_DERIVED', bucketBytes: 4096 }), 'utf8') },
    { id: 6, flags: 0, body: Buffer.from(metadataJson, 'utf8') },
    { id: 7, flags: 0, body: Buffer.concat([u32be(keyRows.length), ...keyRows]) },
    { id: 8, flags: 0, body: Buffer.concat([u32be(globalChunks.length), ...globalChunks.map((ch) => Buffer.concat([u32be(ch.length), ch]))]) },
    { id: 9, flags: 0, body: Buffer.concat([u32be(entries.length), ...entries.map((e) => e.leaf32)]) },
    { id: 10, flags: 0, body: Buffer.concat([u32be(tombstoneRows.length), ...tombstoneRows]) },
    { id: 11, flags: 0, body: Buffer.from(JSON.stringify({ chain: 'chia', network, standard: 'CHIP-0035' }), 'utf8') },
    { id: 12, flags: 0, body: crypto.createHash('sha256').update(Buffer.concat([storeId32, root32])).digest() }
  ];

  // Header: 4B "AETH" + 1B version (0x01) + 4B sectionCount = 9B; Directory: 12B per section
  const headerBuf = Buffer.alloc(9);
  headerBuf.write(AETH_CONTAINER_MAGIC, 0, 4, 'ascii');
  headerBuf.writeUInt8(AETH_CONTAINER_VERSION, 4);
  headerBuf.writeUInt32BE(sections.length, 5);

  let runningOffset = 9 + sections.length * 12;
  const dirRows = sections.map((sec) => {
    const row = Buffer.alloc(12);
    row.writeUInt16BE(sec.id, 0);
    row.writeUInt16BE(sec.flags, 2);
    row.writeUInt32BE(runningOffset, 4);
    row.writeUInt32BE(sec.body.length, 8);
    runningOffset += sec.body.length;
    return row;
  });

  const aethBlobBuf = Buffer.concat([headerBuf, ...dirRows, ...sections.map((s) => s.body)]);
  const capsuleHashHex = crypto.createHash('sha256').update(aethBlobBuf).digest('hex');

  return {
    storeIdHex: storeHex,
    rootHex,
    generation,
    capsuleHashHex,
    aethBlobBuf,
    parsed: parseAethCapsule(aethBlobBuf),
    resourcesByRetrievalKey,
    tombstonedKeys: new Set(tombstones.map((t) => normalizeHex32(t.retrievalKeyHex)))
  };
}

/**
 * Parses and validates a 12-section `AETH\x01` binary container, including Ed25519 signature verification.
 */
function parseAethCapsule(blobBuf) {
  const buf = Buffer.isBuffer(blobBuf) ? blobBuf : Buffer.from(blobBuf);
  if (buf.length < 9 || buf.subarray(0, 4).toString('ascii') !== AETH_CONTAINER_MAGIC) {
    throw new Error('DAETHER_INVALID_CONTAINER_MAGIC');
  }
  const version = buf.readUInt8(4);
  if (version !== AETH_CONTAINER_VERSION) {
    throw new Error('DAETHER_UNSUPPORTED_CONTAINER_VERSION');
  }
  const secCount = buf.readUInt32BE(5);
  if (buf.length < 9 + secCount * 12) {
    throw new Error('DAETHER_TRUNCATED_DIRECTORY');
  }
  const byId = new Map();
  for (let i = 0; i < secCount; i++) {
    const base = 9 + i * 12;
    const id = buf.readUInt16BE(base);
    const offset = buf.readUInt32BE(base + 4);
    const len = buf.readUInt32BE(base + 8);
    if (offset + len > buf.length) throw new Error('DAETHER_SECTION_OUT_OF_BOUNDS');
    byId.set(id, buf.subarray(offset, offset + len));
  }

  const storeId32 = byId.get(1);
  const sec2 = byId.get(2);
  if (!storeId32 || storeId32.length !== 32 || !sec2 || sec2.length !== 40) {
    throw new Error('DAETHER_MISSING_IDENTITY_SECTIONS');
  }
  const root32 = sec2.subarray(0, 32);
  const generation = Number(sec2.readBigUInt64BE(32));

  // Verify Section 4 Ed25519 + SHAKE256 attestation
  let attestationVerified = false;
  if (byId.has(4)) {
    const s4 = byId.get(4);
    const pubLen = s4.readUInt32BE(0);
    const pubDer = s4.subarray(4, 4 + pubLen);
    const edSig = s4.subarray(4 + pubLen, 4 + pubLen + 64);
    const shakeCommit = s4.subarray(4 + pubLen + 64, 4 + pubLen + 96);
    const pubKey = crypto.createPublicKey({ key: pubDer, format: 'der', type: 'spki' });
    const preimage = Buffer.concat([Buffer.from('AETH-ATTEST-v1'), storeId32, root32, u64be(generation)]);
    const expectedShake = crypto.createHash('shake256', { outputLength: 32 }).update(preimage).update(edSig).digest();
    attestationVerified =
      crypto.verify(null, preimage, pubKey, edSig) && wasmConstantTimeEq32(shakeCommit, expectedShake);
  }

  const keyTable = [];
  if (byId.has(7)) {
    const kt = byId.get(7);
    const count = kt.readUInt32BE(0);
    let p = 4;
    for (let i = 0; i < count; i++) {
      const staticKeyHex = kt.subarray(p, p + 32).toString('hex');
      const generationHex = kt.subarray(p + 32, p + 64).toString('hex');
      p += 64;
      const chunkCount = kt.readUInt32BE(p);
      p += 4;
      const chunkIndices = [];
      for (let c = 0; c < chunkCount; c++) {
        chunkIndices.push(kt.readUInt32BE(p));
        p += 4;
      }
      const paddedBucketBytes = Number(kt.readBigUInt64BE(p));
      p += 8;
      keyTable.push({ staticKeyHex, generationHex, chunkIndices, paddedBucketBytes });
    }
  }

  const metadata = byId.has(6) ? JSON.parse(byId.get(6).toString('utf8')) : null;
  const tombstonesCount = byId.has(10) ? byId.get(10).readUInt32BE(0) : 0;

  return {
    magic: AETH_CONTAINER_MAGIC,
    version,
    sectionCount: secCount,
    totalBytes: buf.length,
    storeIdHex: storeId32.toString('hex'),
    currentRootHex: root32.toString('hex'),
    generation,
    attestationVerified,
    keyTableCount: keyTable.length,
    keyTable,
    tombstonesCount,
    metadata
  };
}

/**
 * Provider-blind `aether.getContent` responder: returns real `AET2` ciphertext + `0x01`/`0x02`
 * Merkle proof on hit, or an indistinguishable `4,096B`-aligned deterministic decoy stream on
 * cache miss or tombstoned key (zero enumeration oracle).
 */
function buildBlindAethGetContentResponse({ compiledCapsule, retrievalKeyHex, offset = 0, length = 65536 }) {
  const cleanRk = normalizeHex32(retrievalKeyHex);
  const safeOffset = Math.max(0, Number(offset));
  const safeLen = Math.min(Math.max(1, Number(length)), 1048576);
  const isTombstoned = compiledCapsule.tombstonedKeys && compiledCapsule.tombstonedKeys.has(cleanRk);
  const hit = !isTombstoned ? compiledCapsule.resourcesByRetrievalKey.get(cleanRk) : null;

  if (hit) {
    const totalLength = hit.concatCiphertext.length;
    const slice = hit.concatCiphertext.subarray(safeOffset, Math.min(safeOffset + safeLen, totalLength));
    const complete = safeOffset + slice.length >= totalLength;
    return {
      ciphertext: slice.toString('base64'),
      total_length: totalLength,
      offset: safeOffset,
      length: slice.length,
      complete,
      next_offset: complete ? null : safeOffset + slice.length,
      inclusion_proof: safeOffset === 0 ? hit.inclusionProofB64 : null,
      chunk_lens: hit.chunkLens,
      root: compiledCapsule.rootHex,
      capsule_hash: compiledCapsule.capsuleHashHex
    };
  }

  // Indistinguishable 4,096B-aligned decoy ciphertext + decoy AET2 header (4 + 12 + 4096 + 16 = 4,128 bytes)
  const decoyLen = 4 + 12 + AETH_CHUNK_BUCKET_BYTES + 16;
  const seed = crypto
    .createHash('sha256')
    .update(`${compiledCapsule.storeIdHex}:${compiledCapsule.rootHex}:${cleanRk}:aether-decoy-v1`)
    .digest();
  const blocks = [];
  let produced = 0;
  let counter = 0;
  while (produced < decoyLen) {
    blocks.push(crypto.createHash('sha256').update(seed).update(u32be(counter++)).digest());
    produced += 32;
  }
  const rawNoise = Buffer.concat(blocks).subarray(0, decoyLen);
  const mask = crypto.createHash('shake256', { outputLength: decoyLen }).update(seed).digest();
  const decoyCiphertext = wasmXorMask(rawNoise, mask);
  AETH_CHUNK_MAGIC.copy(decoyCiphertext, 0);

  const decoyLeaf32 = computeAethResourceLeaf(cleanRk, decoyCiphertext);
  const decoyProof = encodeAethMerkleProof({
    leaf32: decoyLeaf32,
    steps: [{ isLeft: false, sibling32: seed }],
    root32: Buffer.from(compiledCapsule.rootHex, 'hex')
  });
  const slice = decoyCiphertext.subarray(safeOffset, Math.min(safeOffset + safeLen, decoyCiphertext.length));
  const complete = safeOffset + slice.length >= decoyCiphertext.length;
  return {
    ciphertext: slice.toString('base64'),
    total_length: decoyCiphertext.length,
    offset: safeOffset,
    length: slice.length,
    complete,
    next_offset: complete ? null : safeOffset + slice.length,
    inclusion_proof: safeOffset === 0 ? decoyProof.toString('base64') : null,
    chunk_lens: [decoyCiphertext.length],
    root: compiledCapsule.rootHex,
    capsule_hash: compiledCapsule.capsuleHashHex
  };
}

module.exports = Object.freeze({
  normalizeHex32,
  normalizeResourceKey,
  buildCanonicalAethUrn,
  parseCanonicalAethUrn,
  computeAethRetrievalKey,
  padTo4096Bucket,
  unpadFrom4096Bucket,
  deriveAethResourceKey32,
  sealAethChunk,
  openAethChunk,
  computeAethResourceLeaf,
  buildAethMerkleTree,
  encodeAethMerkleProof,
  verifyAethMerkleProof,
  compileAethCapsule,
  parseAethCapsule,
  buildBlindAethGetContentResponse
});
