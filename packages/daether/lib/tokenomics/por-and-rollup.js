'use strict';

/**
 * ============================================================================
 * @module @daether/core/tokenomics/por-and-rollup
 * $AETH CAT2 Signage-Point Proof-of-Retrievability, Merkle Bag Rollup & Slashing
 * ============================================================================
 */

const crypto = require('node:crypto');
const { AETH_CAT2_ASSET_ID, AETH_MOJOS_PER_TOKEN } = require('../constants');
const BPS_DENOMINATOR = 10000;
const { normalizeHex32 } = require('../capsule/aeth-capsule');

/**
 * Deterministically selects the challenged chunk index for a Mirror Slot from an unpredictable
 * Chia L1 signage-point challenge hash, skipping tombstoned chunk indices cleanly.
 */
function selectSignagePointChallengedIndex({
  signageChallengeHex,
  slotKeyHashHex,
  storeIdHex,
  totalChunks,
  tombstonedIndices = new Set()
}) {
  const n = Number(totalChunks);
  if (!Number.isInteger(n) || n <= 0) throw new RangeError('totalChunks must be a positive integer');
  const activeIndices = [];
  for (let i = 0; i < n; i++) {
    if (!tombstonedIndices.has(i)) activeIndices.push(i);
  }
  if (activeIndices.length === 0) return null;

  const digest = crypto
    .createHash('sha256')
    .update('aether:por:challenge:v1')
    .update(Buffer.from(normalizeHex32(signageChallengeHex), 'hex'))
    .update(Buffer.from(normalizeHex32(slotKeyHashHex), 'hex'))
    .update(Buffer.from(normalizeHex32(storeIdHex), 'hex'))
    .digest();

  const pick = Number(digest.readBigUInt64BE(0) % BigInt(activeIndices.length));
  return activeIndices[pick];
}

/**
 * Produces a non-interactive Signage-Point Proof-of-Retrievability response proving that the
 * mirror holds the exact `4,096B`-aligned `AET2` ciphertext chunk at rest.
 */
function proveSignagePointPor({
  signageChallengeHex,
  slotKeyHashHex,
  storeIdHex,
  operatorPubkeyHex,
  chunks,
  tombstonedIndices = new Set()
}) {
  if (!Array.isArray(chunks) || chunks.length === 0) {
    throw new Error('DAETHER_POR_EMPTY_CHUNK_SET');
  }
  const idx = selectSignagePointChallengedIndex({
    signageChallengeHex,
    slotKeyHashHex,
    storeIdHex,
    totalChunks: chunks.length,
    tombstonedIndices
  });
  if (idx === null) {
    return { status: 'all_tombstoned', challengedIndex: null, responseHashHex: '0x' + '00'.repeat(32) };
  }
  const chunkBuf = Buffer.isBuffer(chunks[idx]) ? chunks[idx] : Buffer.from(chunks[idx]);
  const response32 = crypto
    .createHash('sha256')
    .update('aether:por:response:v1')
    .update(Buffer.from(normalizeHex32(signageChallengeHex), 'hex'))
    .update(Buffer.from(normalizeHex32(operatorPubkeyHex), 'hex'))
    .update(chunkBuf)
    .digest();

  return {
    status: 'proved',
    challengedIndex: idx,
    chunkByteLength: chunkBuf.length,
    chunkSha256Hex: '0x' + crypto.createHash('sha256').update(chunkBuf).digest('hex'),
    responseHashHex: '0x' + response32.toString('hex')
  };
}

/**
 * Verifies a mirror's Signage-Point PoR response against the canonical chunk ciphertext digest.
 */
function verifySignagePointPor({
  signageChallengeHex,
  operatorPubkeyHex,
  chunkBuf,
  claimedResponseHashHex
}) {
  const buf = Buffer.isBuffer(chunkBuf) ? chunkBuf : Buffer.from(chunkBuf);
  const expected = crypto
    .createHash('sha256')
    .update('aether:por:response:v1')
    .update(Buffer.from(normalizeHex32(signageChallengeHex), 'hex'))
    .update(Buffer.from(normalizeHex32(operatorPubkeyHex), 'hex'))
    .update(buf)
    .digest();
  const claimed = Buffer.from(normalizeHex32(claimedResponseHashHex), 'hex');
  return crypto.timingSafeEqual(expected, claimed);
}

/**
 * Builds a Chialisp `merkle_utils.clib` (`0x01` leaf / `0x02` internal) `$AETH` CAT2 payout bag
 * rollup (`~99.9%` L1 fee savings over individual payouts) using strict `BigInt` mojo arithmetic.
 *
 * @param {Array<{recipientPuzzleHash: string, amountAethMojos: bigint|number|string}>} payouts
 */
function buildAethPayoutMerkleBag(payouts) {
  if (!Array.isArray(payouts) || payouts.length === 0) {
    throw new Error('DAETHER_EMPTY_PAYOUT_BAG');
  }
  let totalMojos = 0n;
  const hashedLeaves = payouts.map((p) => {
    const amt = BigInt(p.amountAethMojos);
    if (amt <= 0n) throw new Error('DAETHER_NON_POSITIVE_AETH_PAYOUT');
    totalMojos += amt;
    const ph32 = Buffer.from(normalizeHex32(p.recipientPuzzleHash), 'hex');
    const amtBuf = Buffer.alloc(8);
    amtBuf.writeBigUInt64BE(amt, 0);
    const rawLeaf = crypto.createHash('sha256').update(ph32).update(amtBuf).digest();
    return crypto.createHash('sha256').update(Buffer.from([0x01])).update(rawLeaf).digest();
  });

  const levels = [hashedLeaves];
  let cur = hashedLeaves;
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

  return {
    assetId: AETH_CAT2_ASSET_ID,
    recipientCount: payouts.length,
    totalAethMojos: totalMojos,
    formattedTotalAeth: `${totalMojos / AETH_MOJOS_PER_TOKEN}.${String(totalMojos % AETH_MOJOS_PER_TOKEN).padStart(3, '0')} AETH`,
    bagRootHex: '0x' + cur[0].toString('hex'),
    getProof(index) {
      if (index < 0 || index >= payouts.length) throw new RangeError('Payout index out of bounds');
      let idx = index;
      const siblingsHex = [];
      for (let lvl = 0; lvl < levels.length - 1; lvl++) {
        const layer = levels[lvl];
        const sibIdx = (idx ^ 1) < layer.length ? (idx ^ 1) : idx;
        siblingsHex.push('0x' + layer[sibIdx].toString('hex'));
        idx >>= 1;
      }
      return { pathBits: index, siblingsHex };
    }
  };
}

/**
 * Evaluates a `0x17` / `0x12` bisect fraud-proof slash conserving every `$AETH` mojo between the
 * healer bounty recipient and the sovereign `p2_dao_vault` reserve.
 */
function evaluateBisectFraudSlash({
  bondedAethMojos,
  healerBountyBps = 5000,
  healerPuzzleHash,
  treasuryVaultPuzzleHash
}) {
  const bond = BigInt(bondedAethMojos);
  const bps = BigInt(healerBountyBps);
  if (bond <= 0n || bps < 0n || bps > BigInt(BPS_DENOMINATOR)) {
    throw new Error('DAETHER_INVALID_SLASH_PARAMETERS');
  }
  const healerRewardMojos = (bond * bps) / BigInt(BPS_DENOMINATOR);
  const treasuryReturnedMojos = bond - healerRewardMojos;
  return {
    assetId: AETH_CAT2_ASSET_ID,
    slashedBondMojos: bond,
    healerPuzzleHash: '0x' + normalizeHex32(healerPuzzleHash),
    healerRewardMojos,
    treasuryVaultPuzzleHash: '0x' + normalizeHex32(treasuryVaultPuzzleHash),
    treasuryReturnedMojos,
    valueConserved: healerRewardMojos + treasuryReturnedMojos === bond
  };
}

module.exports = Object.freeze({
  selectSignagePointChallengedIndex,
  proveSignagePointPor,
  verifySignagePointPor,
  buildAethPayoutMerkleBag,
  evaluateBisectFraudSlash
});
