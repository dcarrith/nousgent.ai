'use strict';

/**
 * ============================================================================
 * @module @daether/core/storage/sqlite-pack-store
 * Zero-Dependency `node:sqlite` WAL + Forensic `secure_delete` Blind Chunk Store
 * ============================================================================
 * Enforces CAP-BRAIN-2026-5208-B6D2D3 storage invariants:
 *   - `PRAGMA journal_mode = WAL`
 *   - `PRAGMA secure_delete = ON` + `wal_checkpoint(TRUNCATE)` on DEK/tombstone shred
 *   - `PRAGMA mmap_size = 268435456` & `PRAGMA wal_autocheckpoint = 4000`
 *   - Hoisted `StatementSync` prepared statements
 * ============================================================================
 */

const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const { normalizeHex32 } = require('../capsule/aeth-capsule');

function openDaetherStore(dbPath = ':memory:') {
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA secure_delete = ON;
    PRAGMA mmap_size = 268435456;
    PRAGMA wal_autocheckpoint = 4000;

    CREATE TABLE IF NOT EXISTS aether_store_heads (
      store_id TEXT PRIMARY KEY,
      merkle_root TEXT NOT NULL,
      generation INTEGER NOT NULL,
      capsule_hash TEXT NOT NULL,
      updated_at_ms INTEGER NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS aether_blind_resources (
      retrieval_key TEXT NOT NULL,
      store_id TEXT NOT NULL,
      merkle_root TEXT NOT NULL,
      ciphertext_blob BLOB NOT NULL,
      inclusion_proof_b64 TEXT NOT NULL,
      chunk_lens_json TEXT NOT NULL,
      padded_bytes INTEGER NOT NULL,
      PRIMARY KEY (retrieval_key, store_id)
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS aether_dek_keyring (
      capsule_id TEXT PRIMARY KEY,
      retrieval_key TEXT NOT NULL,
      dek_hex TEXT NOT NULL,
      created_at_ms INTEGER NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS aether_blinded_tombstones (
      retrieval_key TEXT PRIMARY KEY,
      store_id TEXT NOT NULL,
      revoked_generation INTEGER NOT NULL,
      signature_hex TEXT NOT NULL,
      revoked_at_ms INTEGER NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS aether_capsule_blobs (
      store_id TEXT PRIMARY KEY,
      merkle_root TEXT NOT NULL,
      capsule_hash TEXT NOT NULL,
      aeth_blob BLOB NOT NULL,
      updated_at_ms INTEGER NOT NULL
    ) WITHOUT ROWID;
  `);

  // Hoist all StatementSync handles outside hot loops (CAP-BRAIN-2026-5208-B6D2D3)
  const stmtUpsertHead = db.prepare(`
    INSERT INTO aether_store_heads (store_id, merkle_root, generation, capsule_hash, updated_at_ms)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(store_id) DO UPDATE SET
      merkle_root = excluded.merkle_root,
      generation = excluded.generation,
      capsule_hash = excluded.capsule_hash,
      updated_at_ms = excluded.updated_at_ms
  `);
  const stmtGetHead = db.prepare(`SELECT * FROM aether_store_heads WHERE store_id = ?`);
  const stmtListHeads = db.prepare(`SELECT * FROM aether_store_heads ORDER BY updated_at_ms DESC LIMIT ?`);
  const stmtUpsertResource = db.prepare(`
    INSERT INTO aether_blind_resources
      (retrieval_key, store_id, merkle_root, ciphertext_blob, inclusion_proof_b64, chunk_lens_json, padded_bytes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(retrieval_key, store_id) DO UPDATE SET
      merkle_root = excluded.merkle_root,
      ciphertext_blob = excluded.ciphertext_blob,
      inclusion_proof_b64 = excluded.inclusion_proof_b64,
      chunk_lens_json = excluded.chunk_lens_json,
      padded_bytes = excluded.padded_bytes
  `);
  const stmtGetResource = db.prepare(
    `SELECT * FROM aether_blind_resources WHERE retrieval_key = ? AND store_id = ?`
  );
  const stmtDeleteResource = db.prepare(
    `DELETE FROM aether_blind_resources WHERE retrieval_key = ? AND store_id = ?`
  );
  const stmtSaveDek = db.prepare(`
    INSERT OR REPLACE INTO aether_dek_keyring (capsule_id, retrieval_key, dek_hex, created_at_ms)
    VALUES (?, ?, ?, ?)
  `);
  const stmtGetDek = db.prepare(`SELECT dek_hex FROM aether_dek_keyring WHERE capsule_id = ?`);
  const stmtShredDek = db.prepare(`DELETE FROM aether_dek_keyring WHERE capsule_id = ?`);
  const stmtInsertTombstone = db.prepare(`
    INSERT OR REPLACE INTO aether_blinded_tombstones
      (retrieval_key, store_id, revoked_generation, signature_hex, revoked_at_ms)
    VALUES (?, ?, ?, ?, ?)
  `);
  const stmtGetTombstone = db.prepare(
    `SELECT * FROM aether_blinded_tombstones WHERE retrieval_key = ?`
  );
  const stmtListAllHeadsAsc = db.prepare(
    `SELECT * FROM aether_store_heads ORDER BY updated_at_ms ASC`
  );
  const stmtListResourcesByStore = db.prepare(
    `SELECT * FROM aether_blind_resources WHERE store_id = ?`
  );
  const stmtListTombstonesByStore = db.prepare(
    `SELECT retrieval_key FROM aether_blinded_tombstones WHERE store_id = ?`
  );
  const stmtUpsertCapsuleBlob = db.prepare(`
    INSERT INTO aether_capsule_blobs (store_id, merkle_root, capsule_hash, aeth_blob, updated_at_ms)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(store_id) DO UPDATE SET
      merkle_root = excluded.merkle_root,
      capsule_hash = excluded.capsule_hash,
      aeth_blob = excluded.aeth_blob,
      updated_at_ms = excluded.updated_at_ms
  `);
  const stmtGetCapsuleBlob = db.prepare(
    `SELECT aeth_blob FROM aether_capsule_blobs WHERE store_id = ?`
  );

  return Object.freeze({
    ingestCompiledCapsule(compiled) {
      const now = Date.now();
      const storeHex = normalizeHex32(compiled.storeIdHex);
      stmtUpsertHead.run(storeHex, compiled.rootHex, compiled.generation, compiled.capsuleHashHex, now);
      if (Buffer.isBuffer(compiled.aethBlobBuf)) {
        stmtUpsertCapsuleBlob.run(storeHex, compiled.rootHex, compiled.capsuleHashHex, compiled.aethBlobBuf, now);
      }
      for (const [rkHex, entry] of compiled.resourcesByRetrievalKey.entries()) {
        if (compiled.tombstonedKeys && compiled.tombstonedKeys.has(rkHex)) continue;
        stmtUpsertResource.run(
          rkHex,
          storeHex,
          compiled.rootHex,
          entry.concatCiphertext,
          entry.inclusionProofB64,
          JSON.stringify(entry.chunkLens),
          entry.paddedTotalBytes
        );
      }
      return { storeIdHex: storeHex, rootHex: compiled.rootHex, storedCount: compiled.resourcesByRetrievalKey.size };
    },

    upsertStoreHead({ storeId, merkleRootHex, generation = 1, capsuleHashHex, aethBlobBuf = null }) {
      const now = Date.now();
      const storeHex = normalizeHex32(storeId);
      const rootHex = normalizeHex32(merkleRootHex);
      const capHash = normalizeHex32(capsuleHashHex);
      const gen = Math.max(0, Number(generation));
      stmtUpsertHead.run(storeHex, rootHex, gen, capHash, now);
      if (Buffer.isBuffer(aethBlobBuf)) {
        stmtUpsertCapsuleBlob.run(storeHex, rootHex, capHash, aethBlobBuf, now);
      }
      return { storeIdHex: storeHex, merkleRootHex: rootHex, generation: gen, capsuleHashHex: capHash, updatedAtMs: now };
    },

    upsertBlindResource({ storeId, retrievalKeyHex, merkleRootHex, ciphertextBuf, inclusionProofB64, chunkLens }) {
      const storeHex = normalizeHex32(storeId);
      const rkHex = normalizeHex32(retrievalKeyHex);
      const rootHex = normalizeHex32(merkleRootHex);
      const ct = Buffer.isBuffer(ciphertextBuf) ? ciphertextBuf : Buffer.from(ciphertextBuf);
      const lens = Array.isArray(chunkLens) && chunkLens.length > 0 ? chunkLens.map(Number) : [ct.length];
      stmtUpsertResource.run(rkHex, storeHex, rootHex, ct, String(inclusionProofB64), JSON.stringify(lens), ct.length);
      return { storeIdHex: storeHex, retrievalKeyHex: rkHex, paddedBytes: ct.length };
    },

    loadAllStoredCapsules() {
      const heads = stmtListAllHeadsAsc.all();
      return heads.map((h) => {
        const resRows = stmtListResourcesByStore.all(h.store_id);
        const tombRows = stmtListTombstonesByStore.all(h.store_id);
        const blobRow = stmtGetCapsuleBlob.get(h.store_id);
        const tombstonedKeys = new Set(tombRows.map((t) => t.retrieval_key));
        const resourcesByRetrievalKey = new Map();
        for (const r of resRows) {
          if (tombstonedKeys.has(r.retrieval_key)) continue;
          const concatCiphertext = Buffer.from(r.ciphertext_blob);
          const chunkLens = JSON.parse(r.chunk_lens_json);
          const chunks = [];
          let off = 0;
          for (const len of chunkLens) {
            chunks.push(concatCiphertext.subarray(off, off + len));
            off += len;
          }
          resourcesByRetrievalKey.set(r.retrieval_key, {
            retrievalKeyHex: r.retrieval_key,
            concatCiphertext,
            inclusionProofB64: r.inclusion_proof_b64,
            inclusionProofBytes: Buffer.from(r.inclusion_proof_b64, 'base64'),
            chunkLens,
            chunks,
            paddedTotalBytes: Number(r.padded_bytes)
          });
        }
        return {
          storeIdHex: h.store_id,
          rootHex: h.merkle_root,
          generation: Number(h.generation),
          capsuleHashHex: h.capsule_hash,
          updatedAtMs: Number(h.updated_at_ms),
          aethBlobBuf: blobRow ? Buffer.from(blobRow.aeth_blob) : null,
          resourcesByRetrievalKey,
          tombstonedKeys
        };
      });
    },

    getStoreHead(storeId) {
      return stmtGetHead.get(normalizeHex32(storeId)) || null;
    },

    listStoreHeads(limit = 50) {
      return stmtListHeads.all(Math.max(1, Number(limit)));
    },

    getBlindResource(storeId, retrievalKeyHex) {
      const rk = normalizeHex32(retrievalKeyHex);
      if (stmtGetTombstone.get(rk)) return null;
      const row = stmtGetResource.get(rk, normalizeHex32(storeId));
      if (!row) return null;
      return {
        retrievalKeyHex: row.retrieval_key,
        storeIdHex: row.store_id,
        merkleRootHex: row.merkle_root,
        ciphertextBuf: Buffer.from(row.ciphertext_blob),
        inclusionProofB64: row.inclusion_proof_b64,
        chunkLens: JSON.parse(row.chunk_lens_json),
        paddedBytes: row.padded_bytes
      };
    },

    storeCapsuleDek({ capsuleId, retrievalKeyHex, dekHex }) {
      stmtSaveDek.run(String(capsuleId), normalizeHex32(retrievalKeyHex), normalizeHex32(dekHex), Date.now());
    },

    getCapsuleDek(capsuleId) {
      const row = stmtGetDek.get(String(capsuleId));
      return row ? row.dek_hex : null;
    },

    /**
     * Executes GDPR Art. 17 / poisoned-capsule erasure: shreds per-capsule DEK, deletes blind
     * ciphertext chunks, records an owner-signed blinded tombstone (`retrievalKeyHex` only),
     * and forces `wal_checkpoint(TRUNCATE)` so zero secret bytes persist in the WAL or B-tree.
     */
    revokeAndShredResource({ storeId, retrievalKeyHex, capsuleId = null, revokedGeneration = 1, ownerSecretSeed = 'owner' }) {
      const storeHex = normalizeHex32(storeId);
      const rkHex = normalizeHex32(retrievalKeyHex);
      if (capsuleId) stmtShredDek.run(String(capsuleId));
      stmtDeleteResource.run(rkHex, storeHex);
      const sigHex = crypto
        .createHmac('sha256', String(ownerSecretSeed))
        .update(`aether:tombstone:v1:${storeHex}:${rkHex}:${revokedGeneration}`)
        .digest('hex');
      stmtInsertTombstone.run(rkHex, storeHex, Number(revokedGeneration), sigHex, Date.now());
      db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      return {
        shredded: true,
        retrievalKeyHex: rkHex,
        storeIdHex: storeHex,
        revokedGeneration: Number(revokedGeneration),
        signatureHex: '0x' + sigHex
      };
    },

    isTombstoned(retrievalKeyHex) {
      return Boolean(stmtGetTombstone.get(normalizeHex32(retrievalKeyHex)));
    },

    verifySecurityPragmas() {
      const sd = db.prepare('PRAGMA secure_delete;').get();
      const jm = db.prepare('PRAGMA journal_mode;').get();
      return {
        secureDeleteEnabled: Number(sd.secure_delete) === 1,
        journalMode: String(jm.journal_mode).toLowerCase()
      };
    },

    close() {
      db.close();
    }
  });
}

module.exports = Object.freeze({
  openDaetherStore
});
