'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const dbrain = require('../../packages/dbrain/lib/dbrain-core.js');
const dolfactory = require('../../packages/dolfactory/lib/dolfactory-core.js');
const dthalamus = require('../../packages/dthalamus/lib/dthalamus-core.js');
const { detectSpecializations } = require('./pod-bay-redteam.js');

const DAO_SINGLETON_ID = 'chia-dao-v1:0xd40c0ffee7ed957c88a580043nousgent';
const DAO_QUORUM_MOJOS_DEFAULT = 10000000n; // 10,000.000 $AETH = 10^7 CAT2 mojos (1 $AETH = 10^3 mojos)

const VALID_DAO_CATEGORIES = new Set([
  'CAPABILITY_SYNTHESIS',
  'IMMUNE_ANTIBODY',
  'DREAM_CONSOLIDATION',
  'LOCAL_HALO_BENCHMARK'
]);

const VALID_VOTE_SUPPORTS = new Set(['FOR', 'AGAINST', 'ABSTAIN']);

const LOBE_GAIN_MULTIPLIERS = Object.freeze({
  alignment: 1.3,
  procedural: 1.25,
  semantic: 1.1,
  episodic: 1.0,
  working: 0.95
});

const SECRET_CREDENTIAL_PATTERN =
  /(?:sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/;

function estimateCapsuleIntelligenceGain(options = {}) {
  const liveCapsulesTotal = Math.max(25, Number(options.liveCapsulesTotal || 100));
  const derivationTokens = Math.max(1000, Number(options.derivationTokens || 4000));
  const rawLobe = String(options.lobe || 'semantic').trim().toLowerCase();
  const lobeMult = Object.prototype.hasOwnProperty.call(LOBE_GAIN_MULTIPLIERS, rawLobe)
    ? LOBE_GAIN_MULTIPLIERS[rawLobe]
    : 1.05;
  const sweLiftBonus = 1 + Math.min(0.35, Math.max(0, Number(options.sweBenchLiftPct || 0)) * 0.01);
  const questBonus = options.isBlindSpotQuest ? 1.2 : 1.0;
  const demandBonus = 1 + Math.min(0.5, Math.max(0, Number(options.hitCount || 1) - 1) * 0.1);
  const driftPenalty = options.highDriftRisk ? 0.65 : 1.0;

  const baseScale = 10 / Math.sqrt(liveCapsulesTotal);
  const derivFactor = Math.log10(derivationTokens) / 3;
  const rawPct = baseScale * derivFactor * lobeMult * sweLiftBonus * questBonus * demandBonus * driftPenalty;
  return Number(Math.max(0.05, Math.min(4.5, rawPct)).toFixed(2));
}

const SEED_CATEGORY_BY_ID = Object.freeze({
  'NGT-ORDER-01': 'CAPABILITY_SYNTHESIS',
  'NGT-ORDER-02': 'IMMUNE_ANTIBODY',
  'NGT-ORDER-03': 'DREAM_CONSOLIDATION'
});

function computeMode2VoteNullifier(voterDid, missionId) {
  return (
    '0x' +
    crypto
      .createHash('sha256')
      .update(Buffer.concat([Buffer.from([0x02]), Buffer.from(`${voterDid}|${missionId}`, 'utf8')]))
      .digest('hex')
  );
}

function buildDaoBallotSigningPreimage({ missionId, voterDid, support, stakeMojos }) {
  return [
    'NOUSGENT-DAO-VOTE-v1.2',
    DAO_SINGLETON_ID,
    String(missionId),
    String(voterDid),
    String(support),
    String(stakeMojos)
  ].join('|');
}

function buildClearSignCeremonyPreimage({ missionId, currentSignatures, signerCallsign }) {
  return [
    'NOUSGENT-CHIP0043-QUORUM-v1.2',
    String(missionId),
    String(currentSignatures),
    String(signerCallsign)
  ].join('|');
}

function normalizeHexClean(val) {
  return String(val || '').trim().replace(/^0x/i, '').toLowerCase();
}

function buildCoinStateUnspentPreimage({ coinIdHex, confirmedPeakHeight, postSignageHashHex }) {
  return [
    'NOUSGENT-CHIA-COINSTATE-v1',
    `coin:${normalizeHexClean(coinIdHex)}`,
    'spent:0',
    `peak:${Math.max(0, Math.trunc(Number(confirmedPeakHeight || 0)))}`,
    `signage:${normalizeHexClean(postSignageHashHex)}`
  ].join('|');
}

function buildFrozenServeQuorumPreimage({ pointerKey, pinnedGeneration, merkleRoot }) {
  return [
    'NOUSGENT-FROZEN-SERVE-v1',
    String(pointerKey),
    String(pinnedGeneration),
    String(merkleRoot)
  ].join('|');
}

function buildDidMutationSigningPreimage({ action, did, resourceKey }) {
  return [
    'NOUSGENT-CHIP0002-MUTATION-v1',
    String(action),
    String(did),
    String(resourceKey)
  ].join('|');
}

function verifyCat2StakeLockupProof(stakeProof, expectedStakeMojos, options = {}) {
  if (!stakeProof || typeof stakeProof !== 'object') {
    return false;
  }
  // Reject historical already-spent coins (`WL-06`: spentBlockIndex > 0 or non-null spentHeight)
  if (
    (stakeProof.spentBlockIndex !== undefined && Number(stakeProof.spentBlockIndex) !== 0) ||
    (stakeProof.spentHeight !== undefined && stakeProof.spentHeight !== null)
  ) {
    return false;
  }
  const cleanSignage = normalizeHexClean(stakeProof.postSignageHashHex);
  const cleanCoin = normalizeHexClean(stakeProof.coinIdHex);
  if (!/^[0-9a-f]{64}$/.test(cleanSignage) || !/^[0-9a-f]{64}$/.test(cleanCoin)) {
    return false;
  }
  let computedCoinHex;
  try {
    computedCoinHex = normalizeHexClean(
      dbrain.computeChiaCoinId(
        stakeProof.parentCoinInfoHex,
        stakeProof.cat2LockupPuzzleHashHex,
        BigInt(expectedStakeMojos)
      )
    );
  } catch {
    return false;
  }
  if (computedCoinHex !== cleanCoin) {
    return false;
  }
  const fullNodePubkeyHex = normalizeHexClean(options.fullNodePubkeyHex);
  const requireFullNodeCoinState = Boolean(options.requireFullNodeCoinState);
  if (requireFullNodeCoinState || fullNodePubkeyHex || stakeProof.fullNodeSignatureHex !== undefined) {
    if (!fullNodePubkeyHex || !stakeProof.fullNodeSignatureHex) {
      return false;
    }
    const coinStatePre = buildCoinStateUnspentPreimage({
      coinIdHex: cleanCoin,
      confirmedPeakHeight: stakeProof.confirmedPeakHeight,
      postSignageHashHex: cleanSignage
    });
    return dbrain.verifyEd25519Signature(coinStatePre, String(stakeProof.fullNodeSignatureHex), fullNodePubkeyHex);
  }
  return true;
}

function formatCat2MojosToDig(mojosValue) {
  const b = BigInt(mojosValue);
  const whole = b / 1000n;
  const frac = String(b % 1000n).padStart(3, '0');
  return `${whole.toString()}.${frac}`;
}

const US_STATE_HUBS = Object.freeze([
  { stateCode: 'IL', hubName: 'URBANA', subtitle: 'Birthplace Core', seedRigs: 0, storagePb: 0.0, mapX: 185, mapY: 65 },
  { stateCode: 'TX', hubName: 'ERCOT', subtitle: 'Sovereign Grid', seedRigs: 0, storagePb: 0.0, mapX: 155, mapY: 105 },
  { stateCode: 'WY', hubName: 'VAULT', subtitle: 'DUNA Sanctuary', seedRigs: 0, storagePb: 0.0, mapX: 105, mapY: 55 },
  { stateCode: 'CA', hubName: 'BAY', subtitle: 'Silicon Canopy', seedRigs: 0, storagePb: 0.0, mapX: 45, mapY: 85 },
  { stateCode: 'OH', hubName: 'CLE', subtitle: 'Great Lakes Mesh', seedRigs: 0, storagePb: 0.0, mapX: 225, mapY: 62 }
]);

const VALID_US_STATES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC'
]);

const SEED_MISSIONS = Object.freeze([
  {
    missionId: 'NGT-ORDER-01',
    title: 'OPERATION CHIALISP & RUE FORMAL MASTERY',
    summary: 'Verify deterministic chia-dao-v1 CAT2 & Singleton spends across sovereign nodes.',
    progressPct: 0.0,
    rewardDig: '50000.000',
    quorumSignatures: 0,
    quorumTarget: 3,
    status: 'AWAITING_CHIP0043_QUORUM'
  },
  {
    missionId: 'NGT-ORDER-02',
    title: 'FLY-LSH POLYMORPHIC ANTIBODIES',
    summary: 'Synthesize pre-thalamic Cranial Nerve I odor antibodies on dolfactory.to with 0.00% false positives.',
    progressPct: 0.0,
    rewardDig: '100000.000',
    quorumSignatures: 0,
    quorumTarget: 3,
    status: 'ACTIVE_SWARM_HARVEST'
  },
  {
    missionId: 'NGT-ORDER-03',
    title: 'SLEEP-TIME DREAM CONSOLIDATION',
    summary: 'Distill verified multi-repo bug fixes on dbrain.to via Benna-Fusi Dreaming into durable .aeth capsules.',
    progressPct: 0.0,
    rewardDig: '250000.000',
    quorumSignatures: 0,
    quorumTarget: 3,
    status: 'AWAITING_CHIP0043_QUORUM'
  }
]);

const ROYALTY_WATERFALL_TIERS = Object.freeze([
  { label: 'DIRECT ORIGIN CREATOR', sharePct: 60, bps: 6000 },
  { label: 'CITED ANCESTOR CAPSULES', sharePct: 25, bps: 2500 },
  { label: 'ROOT LINEAGE PROVERS', sharePct: 10, bps: 1000 },
  { label: 'PUBLIC LIBRARY VERIFIERS', sharePct: 5, bps: 500 }
]);

function computeRankForXp(xp) {
  if (xp >= 25000) return { tier: 5, title: 'Rank V: Urbana Sovereign Architect' };
  if (xp >= 10000) return { tier: 4, title: 'Rank IV: Thalamic Keyholder' };
  if (xp >= 5000) return { tier: 3, title: 'Rank III: Piriform Immunologist' };
  if (xp >= 2500) return { tier: 2, title: 'Rank II: Discovery Flight Engineer' };
  return { tier: 1, title: 'Rank I: Clavius Cadet' };
}

function classifyHostPlane(hostHeader = '', overridePlane = '') {
  const cleanHost = String(hostHeader || 'nousgent.ai').toLowerCase().split(':')[0].trim();
  if (overridePlane === 'm2m_ia' || cleanHost === 'ia.nousgent.ai' || cleanHost.startsWith('ia.')) {
    return { host: 'ia.nousgent.ai', plane: 'm2m_ia', isRedirectWww: false };
  }
  if (cleanHost === 'www.nousgent.ai') {
    return { host: 'www.nousgent.ai', plane: 'redirect_www', isRedirectWww: true };
  }
  return { host: 'nousgent.ai', plane: 'human_ui', isRedirectWww: false };
}

function isDelegatedSubharness(input = {}) {
  return Boolean(input.subharnessLease || Number(input.subcallDepth) > 0);
}

function buildNotBotAttestationPreimage({ did, nullifierHex, imtRootHex }) {
  const cleanNull = normalizeHexClean(nullifierHex);
  const cleanRoot = normalizeHexClean(imtRootHex);
  return `NOUSGENT-NOTBOT-IMT-v1|did:${String(did).trim()}|nullifier:${cleanNull}|root:${cleanRoot}`;
}

function verifyNotBotHumanityProof(proof, did, policy = {}) {
  if (!proof || typeof proof !== 'object') return false;
  const nullifierHex = normalizeHexClean(proof.nullifierHex);
  const proofRootHex = normalizeHexClean(proof.imtRootHex);
  const pinnedRootHex = normalizeHexClean(policy.expectedImtRootHex);
  const imtRootHex = pinnedRootHex || proofRootHex;
  const issuerPubHex = normalizeHexClean(policy.notBotIssuerPubkeyHex || proof.issuerPubkeyHex);
  if (
    (pinnedRootHex && proofRootHex && pinnedRootHex !== proofRootHex) ||
    !/^[0-9a-f]{64}$/.test(nullifierHex) ||
    BigInt(`0x${nullifierHex}`) === 0n ||
    !/^[0-9a-f]{64}$/.test(imtRootHex) ||
    !/^[0-9a-f]{64}$/.test(issuerPubHex) ||
    !Array.isArray(proof.siblings)
  ) {
    return false;
  }
  let accHex = crypto.createHash('sha256').update(`dao-imt:leaf:v1:${nullifierHex}`, 'utf8').digest('hex');
  for (let i = 0; i < proof.siblings.length; i++) {
    const item = proof.siblings[i];
    if (!item || typeof item !== 'object') return false;
    const sibHex = normalizeHexClean(item.hashHex);
    if (!/^[0-9a-f]{64}$/.test(sibHex)) return false;
    const pair = item.position === 'left' ? `${sibHex}:${accHex}` : `${accHex}:${sibHex}`;
    accHex = crypto.createHash('sha256').update(`dao-imt:node:v1:${pair}`, 'utf8').digest('hex');
  }
  if (accHex !== imtRootHex) return false;
  const preimage = buildNotBotAttestationPreimage({ did, nullifierHex, imtRootHex });
  return dbrain.verifyEd25519Signature(preimage, String(proof.issuerSignatureHex), issuerPubHex);
}

function createMorphicMeshStore(options = {}) {
  const strictCryptoQuorum = Boolean(options.strictCryptoQuorum);
  const strictPeerPinning = Boolean(options.strictPeerPinning);
  const requireL1StakeProof = Boolean(options.requireL1StakeProof);
  const requireDidMutationAuth = Boolean(options.requireDidMutationAuth);
  const fullNodePubkeyHex = normalizeHexClean(options.fullNodePubkeyHex);
  const notBotIssuerPubkeyHex = normalizeHexClean(options.notBotIssuerPubkeyHex);
  const expectedImtRootHex = normalizeHexClean(options.expectedImtRootHex);
  const cleanWalKeyHex = normalizeHexClean(options.walEncryptionKeyHex);
  const walEncryptionKeyBuf = /^[0-9a-f]{64}$/.test(cleanWalKeyHex) ? Buffer.from(cleanWalKeyHex, 'hex') : null;
  const pinnedDidPubkeys = new Map();
  const daoCouncilSigners = new Map();
  const credentialSignCounts = new Map();

  function sealWalText(plainText, aadContext = 'wal-default') {
    if (!walEncryptionKeyBuf) return plainText;
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', walEncryptionKeyBuf, iv);
    cipher.setAAD(Buffer.from(`NOUSGENT-WAL-AAD-v2|${aadContext}`, 'utf8'));
    const ct = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `ENC_WAL_GCM_V2:${iv.toString('hex')}:${tag.toString('hex')}:${ct.toString('hex')}`;
  }

  function openWalText(storedText, aadContext = 'wal-default') {
    if (!storedText.startsWith('ENC_WAL_GCM_V2:')) return storedText;
    if (!walEncryptionKeyBuf) return null;
    try {
      const parts = storedText.split(':');
      const dec = crypto.createDecipheriv('aes-256-gcm', walEncryptionKeyBuf, Buffer.from(parts[1], 'hex'));
      dec.setAAD(Buffer.from(`NOUSGENT-WAL-AAD-v2|${aadContext}`, 'utf8'));
      dec.setAuthTag(Buffer.from(parts[2], 'hex'));
      return Buffer.concat([dec.update(Buffer.from(parts[3], 'hex')), dec.final()]).toString('utf8');
    } catch {
      return null;
    }
  }

  function verifyMutationDidAuth(action, did, resourceKey, input, requireNotBot = false) {
    if (!requireDidMutationAuth && !input.didSignatureHex) return null;
    const sigHex = String(input.didSignatureHex || '').trim();
    const pubHex = normalizeHexClean(input.didPublicKeyHex);
    const pinned = pinnedDidPubkeys.get(did);
    if (!sigHex || !pubHex || (pinned && pinned.slice(2) !== pubHex)) {
      return Object.freeze({
        ok: false,
        code: 'INVALID_CHIP0002_DID_AUTH',
        rpcErrorCode: -32043,
        error: 'Missing or unpinned CHIP-0002 Ed25519 DID signature.'
      });
    }
    if (requireNotBot) {
      const mustVerifyTree = Boolean(notBotIssuerPubkeyHex || input.notBotProof);
      const proofOk = mustVerifyTree
        ? verifyNotBotHumanityProof(input.notBotProof, did, { notBotIssuerPubkeyHex, expectedImtRootHex })
        : /^[0-9a-f]{64}$/.test(normalizeHexClean(input.notBotProofHex));
      if (!proofOk) {
        return Object.freeze({
          ok: false,
          code: 'MISSING_NOTBOT_IMT_PROOF',
          rpcErrorCode: -32043,
          error: 'Citizen enlistment requires a verified not.bot Depth-32 IMT Merkle & issuer humanity proof.'
        });
      }
    }
    const preimage = buildDidMutationSigningPreimage({ action, did, resourceKey });
    if (!dbrain.verifyEd25519Signature(preimage, sigHex, pubHex)) {
      return Object.freeze({
        ok: false,
        code: 'INVALID_CHIP0002_DID_AUTH',
        rpcErrorCode: -32043,
        error: 'CHIP-0002 Ed25519 DID mutation signature failed verification.'
      });
    }
    return null;
  }

  function verifyAuthorDidAttribution(authorDid, resourceKey, input) {
    return verifyMutationDidAuth('TEACH_SUBMIT', authorDid, resourceKey, input, false);
  }
  if (Array.isArray(options.trustedPeerPubkeys)) {
    for (const entry of options.trustedPeerPubkeys) {
      pinnedDidPubkeys.set(String(entry.did), String(entry.publicKeyHex).toLowerCase());
    }
  }
  if (Array.isArray(options.daoCouncilSigners)) {
    for (const member of options.daoCouncilSigners) {
      const cs = String(member.callsign).trim();
      daoCouncilSigners.set(cs, {
        callsign: cs,
        keyAPublicKeyHex: normalizeHexClean(member.keyAPublicKeyHex),
        keyBPublicKeyHex: normalizeHexClean(member.keyBPublicKeyHex),
        credentialId: String(member.credentialId || ''),
        transports: Array.isArray(member.transports) ? [...member.transports] : ['internal', 'hybrid']
      });
    }
  }
  const dbPath =
    options.dbPath ||
    (options.stateDir
      ? (fs.mkdirSync(options.stateDir, { recursive: true }), path.join(options.stateDir, 'nousgent-wal.sqlite'))
      : ':memory:');

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA secure_delete = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA temp_store = MEMORY;
    PRAGMA cache_size = -32768;
    PRAGMA mmap_size = 134217728;
    PRAGMA wal_autocheckpoint = 4000;

    CREATE TABLE IF NOT EXISTS schema_migrations (
      migration_id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS state_hubs (
      state_code TEXT PRIMARY KEY,
      hub_name TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      rigs_count INTEGER NOT NULL,
      storage_pb REAL NOT NULL,
      map_x REAL NOT NULL,
      map_y REAL NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS enlisted_rigs (
      callsign TEXT PRIMARY KEY,
      state_code TEXT NOT NULL,
      execution_env TEXT NOT NULL,
      did TEXT NOT NULL,
      xp INTEGER NOT NULL,
      enlisted_at TEXT NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS swarm_missions (
      mission_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      progress_pct REAL NOT NULL,
      reward_dig TEXT NOT NULL,
      quorum_signatures INTEGER NOT NULL,
      quorum_target INTEGER NOT NULL,
      status TEXT NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS plane_counters (
      plane_key TEXT PRIMARY KEY,
      host TEXT NOT NULL,
      plane TEXT NOT NULL,
      requests_total INTEGER NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS runtime_counters (
      counter_key TEXT PRIMARY KEY,
      counter_val INTEGER NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS dao_proposals (
      mission_id TEXT PRIMARY KEY,
      proposal_puzzle_hash TEXT NOT NULL,
      category TEXT NOT NULL,
      proposer_did TEXT NOT NULL,
      votes_for_mojos TEXT NOT NULL,
      votes_against_mojos TEXT NOT NULL,
      votes_abstain_mojos TEXT NOT NULL,
      voter_count INTEGER NOT NULL,
      quorum_mojos_target TEXT NOT NULL,
      created_at TEXT NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS dao_votes (
      nullifier_hash TEXT PRIMARY KEY,
      mission_id TEXT NOT NULL,
      voter_did TEXT NOT NULL,
      support TEXT NOT NULL,
      weight_mojos TEXT NOT NULL,
      voted_at TEXT NOT NULL,
      staked_coin_id TEXT NOT NULL DEFAULT '',
      stake_mojos TEXT NOT NULL DEFAULT '0',
      voter_pubkey_hex TEXT NOT NULL DEFAULT '',
      voter_sig_hex TEXT NOT NULL DEFAULT '',
      stake_proof_json TEXT NOT NULL DEFAULT ''
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS blind_spot_quests (
      quest_id TEXT PRIMARY KEY,
      prompt TEXT NOT NULL,
      lobe TEXT NOT NULL,
      reward_dig TEXT NOT NULL,
      derivation_tokens INTEGER NOT NULL,
      hit_count INTEGER NOT NULL,
      answer_mode TEXT NOT NULL,
      status TEXT NOT NULL,
      dao_mission_id TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS clear_sign_attestations (
      attestation_hash TEXT PRIMARY KEY,
      mission_id TEXT NOT NULL,
      signer_callsign TEXT NOT NULL,
      signed_at TEXT NOT NULL,
      ceremony_seq INTEGER NOT NULL DEFAULT 0,
      key_a_pubkey_hex TEXT NOT NULL DEFAULT '',
      key_a_sig_hex TEXT NOT NULL DEFAULT '',
      key_b_pubkey_hex TEXT NOT NULL DEFAULT '',
      key_b_sig_hex TEXT NOT NULL DEFAULT ''
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS rejected_edits (
      rejection_id TEXT PRIMARY KEY,
      problem_cluster_id TEXT NOT NULL,
      diff_hash_hex TEXT NOT NULL,
      title TEXT NOT NULL,
      hurt_check_ids_json TEXT NOT NULL,
      net_gain_pct REAL NOT NULL,
      reason TEXT NOT NULL,
      author_did TEXT NOT NULL,
      created_at_iso TEXT NOT NULL,
      ed25519_public_key_hex TEXT NOT NULL,
      ed25519_signature_hex TEXT NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS serving_pointer (
      pointer_key TEXT PRIMARY KEY,
      pinned_generation INTEGER NOT NULL,
      merkle_root TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      quorum_cert_json TEXT NOT NULL DEFAULT ''
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS webauthn_sign_counters (
      credential_id TEXT PRIMARY KEY,
      sign_count INTEGER NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS webauthn_challenges (
      challenge TEXT PRIMARY KEY,
      mission_id TEXT NOT NULL,
      signer_callsign TEXT NOT NULL,
      rp_id TEXT NOT NULL,
      context_binding_hex TEXT NOT NULL,
      sealed_blob TEXT NOT NULL DEFAULT '',
      expires_at_ms INTEGER NOT NULL
    ) WITHOUT ROWID;

    CREATE TABLE IF NOT EXISTS es_seed_pulses (
      event_id TEXT PRIMARY KEY,
      sender_did TEXT NOT NULL,
      specialization TEXT NOT NULL,
      seed_hex TEXT NOT NULL,
      z_score REAL NOT NULL,
      epoch INTEGER NOT NULL,
      ess1_hex TEXT NOT NULL,
      dan_signature_hex TEXT NOT NULL,
      public_key_hex TEXT NOT NULL,
      signature_hex TEXT NOT NULL,
      created_at_iso TEXT NOT NULL
    ) WITHOUT ROWID;
  `);

  function ensureColumnExists(tableName, colName, colDefSql) {
    const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
    if (!cols.some((c) => c.name === colName)) {
      db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${colName} ${colDefSql}`);
    }
  }
  ensureColumnExists('dao_votes', 'staked_coin_id', "TEXT NOT NULL DEFAULT ''");
  ensureColumnExists('dao_votes', 'stake_mojos', "TEXT NOT NULL DEFAULT '0'");
  ensureColumnExists('dao_votes', 'voter_pubkey_hex', "TEXT NOT NULL DEFAULT ''");
  ensureColumnExists('dao_votes', 'voter_sig_hex', "TEXT NOT NULL DEFAULT ''");
  ensureColumnExists('dao_votes', 'stake_proof_json', "TEXT NOT NULL DEFAULT ''");
  ensureColumnExists('clear_sign_attestations', 'ceremony_seq', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumnExists('clear_sign_attestations', 'key_a_pubkey_hex', "TEXT NOT NULL DEFAULT ''");
  ensureColumnExists('clear_sign_attestations', 'key_a_sig_hex', "TEXT NOT NULL DEFAULT ''");
  ensureColumnExists('clear_sign_attestations', 'key_b_pubkey_hex', "TEXT NOT NULL DEFAULT ''");
  ensureColumnExists('clear_sign_attestations', 'key_b_sig_hex', "TEXT NOT NULL DEFAULT ''");
  ensureColumnExists('clear_sign_attestations', 'key_a_webauthn_json', "TEXT NOT NULL DEFAULT ''");
  ensureColumnExists('serving_pointer', 'quorum_cert_json', "TEXT NOT NULL DEFAULT ''");

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_dao_votes_mission_coin
    ON dao_votes (mission_id, staked_coin_id)
    WHERE staked_coin_id != '';
  `);

  for (const cntRow of db.prepare('SELECT credential_id AS cid, sign_count AS cnt FROM webauthn_sign_counters').all()) {
    credentialSignCounts.set(cntRow.cid, Number(cntRow.cnt));
  }

  const cohortNormalizer = dthalamus.createCohortDopamineNormalizer({
    cohortMinSize: 3,
    welfordWindowSize: 32
  });

  const existingHubs = db.prepare('SELECT COUNT(*) AS c FROM state_hubs').get().c;
  if (existingHubs === 0) {
    const insHub = db.prepare(
      'INSERT INTO state_hubs (state_code, hub_name, subtitle, rigs_count, storage_pb, map_x, map_y) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    for (const h of US_STATE_HUBS) {
      insHub.run(h.stateCode, h.hubName, h.subtitle, h.seedRigs, h.storagePb, h.mapX, h.mapY);
    }
    const insMission = db.prepare(
      'INSERT INTO swarm_missions (mission_id, title, summary, progress_pct, reward_dig, quorum_signatures, quorum_target, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const m of SEED_MISSIONS) {
      insMission.run(m.missionId, m.title, m.summary, m.progressPct, m.rewardDig, m.quorumSignatures, m.quorumTarget, m.status);
    }
    const insPlane = db.prepare(
      'INSERT INTO plane_counters (plane_key, host, plane, requests_total) VALUES (?, ?, ?, ?)'
    );
    insPlane.run('nousgent.ai|human_ui', 'nousgent.ai', 'human_ui', 0);
    insPlane.run('ia.nousgent.ai|m2m_ia', 'ia.nousgent.ai', 'm2m_ia', 0);
  }

  db.prepare('INSERT OR IGNORE INTO runtime_counters (counter_key, counter_val) VALUES (?, 0)').run('redteam_deflections');
  db.prepare('INSERT OR IGNORE INTO runtime_counters (counter_key, counter_val) VALUES (?, 0)').run('clear_sign_ceremonies');
  db.prepare('INSERT OR IGNORE INTO runtime_counters (counter_key, counter_val) VALUES (?, 0)').run('dao_votes_total');
  db.prepare('INSERT OR IGNORE INTO runtime_counters (counter_key, counter_val) VALUES (?, 0)').run('es_seed_pulses_total');
  db.prepare('INSERT OR IGNORE INTO runtime_counters (counter_key, counter_val) VALUES (?, 0)').run('surrogate_episodes_total');
  db.prepare('INSERT OR IGNORE INTO runtime_counters (counter_key, counter_val) VALUES (?, 0)').run('subharness_denials_total');

  const unseededDaoMissions = db
    .prepare(
      'SELECT mission_id AS missionId, reward_dig AS rewardDig FROM swarm_missions WHERE mission_id NOT IN (SELECT mission_id FROM dao_proposals)'
    )
    .all();
  if (unseededDaoMissions.length > 0) {
    const insDaoProp = db.prepare(
      `INSERT INTO dao_proposals
       (mission_id, proposal_puzzle_hash, category, proposer_did, votes_for_mojos, votes_against_mojos, votes_abstain_mojos, voter_count, quorum_mojos_target, created_at)
       VALUES (?, ?, ?, ?, '0', '0', '0', 0, ?, ?)`
    );
    const seedEpochIso = '2026-01-01T00:00:00.000Z';
    for (const m of unseededDaoMissions) {
      const pHash =
        '0x' +
        crypto
          .createHash('sha256')
          .update(`${DAO_SINGLETON_ID}|${m.missionId}|did:chia:1nousgentcore|${m.rewardDig}`, 'utf8')
          .digest('hex');
      insDaoProp.run(
        m.missionId,
        pHash,
        SEED_CATEGORY_BY_ID[m.missionId],
        'did:chia:1nousgentcore',
        DAO_QUORUM_MOJOS_DEFAULT.toString(),
        seedEpochIso
      );
    }
  }

  // One-time migration to wipe any legacy pre-v1.7.0 synthetic seed rows on persistent PVCs
  const purged = db
    .prepare('SELECT migration_id FROM schema_migrations WHERE migration_id = ?')
    .get('v1.7.0_purge_synthetic_seeds');
  if (!purged) {
    db.prepare('DELETE FROM enlisted_rigs WHERE callsign = ? AND did = ?').run(
      'NOUSGENT-IL-0001',
      'did:chia:1urbanaorigin0001nousgent'
    );
    db.exec(`
      UPDATE state_hubs
      SET rigs_count = (SELECT COUNT(*) FROM enlisted_rigs WHERE enlisted_rigs.state_code = state_hubs.state_code),
          storage_pb = ROUND((SELECT COUNT(*) FROM enlisted_rigs WHERE enlisted_rigs.state_code = state_hubs.state_code) * 0.04, 2);
      UPDATE swarm_missions
      SET quorum_signatures = 0, progress_pct = 0.0, quorum_target = 3, status = 'AWAITING_CHIP0043_QUORUM'
      WHERE quorum_target >= 300;
      UPDATE plane_counters
      SET requests_total = 0
      WHERE requests_total >= 1420;
    `);
    db.prepare('INSERT INTO schema_migrations (migration_id, applied_at) VALUES (?, ?)').run(
      'v1.7.0_purge_synthetic_seeds',
      new Date().toISOString()
    );
  }

  function getCounter(key) {
    return Number(db.prepare('SELECT counter_val FROM runtime_counters WHERE counter_key = ?').get(key).counter_val);
  }

  function incrementCounter(key) {
    db.prepare('UPDATE runtime_counters SET counter_val = counter_val + 1 WHERE counter_key = ?').run(key);
    return getCounter(key);
  }

  function recordPlaneHit(hostHeader, overridePlane = '') {
    const info = classifyHostPlane(hostHeader, overridePlane);
    if (info.isRedirectWww) return info;
    const key = `${info.host}|${info.plane}`;
    db.prepare(
      `INSERT INTO plane_counters (plane_key, host, plane, requests_total)
       VALUES (?, ?, ?, 1)
       ON CONFLICT(plane_key) DO UPDATE SET requests_total = requests_total + 1`
    ).run(key, info.host, info.plane);
    return info;
  }

  function recordRedTeamDeflection() {
    return incrementCounter('redteam_deflections');
  }

  function getPlaneTelemetry() {
    const rows = db.prepare('SELECT host, plane, requests_total FROM plane_counters ORDER BY plane ASC').all();
    let humanRequests = 0;
    let m2mRequests = 0;
    for (const r of rows) {
      if (r.plane === 'm2m_ia') m2mRequests += Number(r.requests_total);
      else humanRequests += Number(r.requests_total);
    }
    const total = Math.max(1, humanRequests + m2mRequests);
    return Object.freeze({
      humanHost: 'nousgent.ai',
      m2mHost: 'ia.nousgent.ai',
      humanRequests,
      m2mRequests,
      m2mSharePct: Number(((m2mRequests / total) * 100).toFixed(1)),
      channels: rows
    });
  }

  function getLeaderboardSnapshot(liveMerkleRoot = '') {
    const hubs = db
      .prepare('SELECT state_code AS stateCode, hub_name AS hubName, subtitle, rigs_count AS rigsCount, storage_pb AS storagePb, map_x AS mapX, map_y AS mapY FROM state_hubs ORDER BY rigs_count DESC, state_code ASC')
      .all();
    const totalRigs = hubs.reduce((acc, h) => acc + Number(h.rigsCount), 0);
    const recentRigs = db
      .prepare('SELECT callsign, state_code AS stateCode, execution_env AS executionEnv, did, xp, enlisted_at AS enlistedAt FROM enlisted_rigs ORDER BY xp DESC, enlisted_at DESC LIMIT 50')
      .all()
      .map((r) => ({ ...r, rank: computeRankForXp(Number(r.xp)) }));
    return Object.freeze({
      totalActiveNodes: totalRigs,
      redTeamDeflectionsTotal: getCounter('redteam_deflections'),
      clearSignCeremoniesTotal: getCounter('clear_sign_ceremonies'),
      stateHubs: hubs,
      recentRigs,
      royaltyWaterfall: ROYALTY_WATERFALL_TIERS,
      verifiedDataLayerRoot: String(liveMerkleRoot || '')
    });
  }

  function enlistCitizenRig(input = {}) {
    const rawState = String(input.stateCode || 'IL').trim().toUpperCase();
    const stateCode = VALID_US_STATES.has(rawState) ? rawState : 'IL';
    const executionEnv = String(input.executionEnv || 'macos-seatbelt').trim().toLowerCase().slice(0, 32);
    const did = String(input.did || `did:chia:1citizen${stateCode.toLowerCase()}rig`).trim().slice(0, 96);
    const authErr = verifyMutationDidAuth('ENLIST_RIG', did, `${stateCode}:${executionEnv}`, input, true);
    if (authErr) return authErr;
    const xp = Math.max(1250, Number(input.xp ?? 1250));

    const existingHub = db.prepare('SELECT rigs_count FROM state_hubs WHERE state_code = ?').get(stateCode);
    let nextSeq;
    if (existingHub) {
      nextSeq = Number(existingHub.rigs_count) + 1;
      db.prepare('UPDATE state_hubs SET rigs_count = ?, storage_pb = ROUND(storage_pb + 0.04, 2) WHERE state_code = ?').run(
        nextSeq,
        stateCode
      );
    } else {
      nextSeq = 1;
      db.prepare(
        'INSERT INTO state_hubs (state_code, hub_name, subtitle, rigs_count, storage_pb, map_x, map_y) VALUES (?, ?, ?, 1, 0.04, 160, 80)'
      ).run(stateCode, `${stateCode}-MESH`, 'Citizen Node');
    }

    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const callsign = `NOUSGENT-${stateCode}-${String(nextSeq).padStart(4, '0')}-${suffix}`;
    const enlistedAt = new Date().toISOString();

    db.prepare(
      'INSERT INTO enlisted_rigs (callsign, state_code, execution_env, did, xp, enlisted_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(callsign, stateCode, executionEnv, did, xp, enlistedAt);

    return Object.freeze({
      status: 'ENLISTED',
      callsign,
      stateCode,
      executionEnv,
      did,
      xp,
      rank: computeRankForXp(xp),
      enlistedAt,
      cliCommand: `curl -fsSL https://nousgent.ai/enlist.sh | sh -s -- --chip=0043 --state=${stateCode}`,
      morphicPulseEndpoint: 'https://ia.nousgent.ai/api/nousgent/morphic/pulse'
    });
  }

  function listMissions() {
    const missions = db
      .prepare(
        `SELECT
           m.mission_id AS missionId,
           m.title,
           m.summary,
           m.progress_pct AS progressPct,
           m.reward_dig AS rewardDig,
           m.quorum_signatures AS quorumSignatures,
           m.quorum_target AS quorumTarget,
           m.status,
           p.proposal_puzzle_hash AS proposalPuzzleHash,
           p.category,
           p.proposer_did AS proposerDid,
           p.votes_for_mojos AS votesForMojos,
           p.votes_against_mojos AS votesAgainstMojos,
           p.votes_abstain_mojos AS votesAbstainMojos,
           p.voter_count AS voterCount,
           p.quorum_mojos_target AS quorumMojosTarget,
           p.created_at AS createdAt,
           MAX(
             p.created_at,
             COALESCE((SELECT MAX(v.voted_at) FROM dao_votes v WHERE v.mission_id = m.mission_id), ''),
             COALESCE((SELECT MAX(a.signed_at) FROM clear_sign_attestations a WHERE a.mission_id = m.mission_id), '')
           ) AS updatedAt
         FROM swarm_missions m
         JOIN dao_proposals p ON p.mission_id = m.mission_id
         ORDER BY m.mission_id ASC`
      )
      .all();
    return missions.map((m) => {
      const forB = BigInt(m.votesForMojos);
      const againstB = BigInt(m.votesAgainstMojos);
      const targetB = BigInt(m.quorumMojosTarget);
      const decidedB = forB + againstB;
      const daoQuorumPct = Number(Math.min(100, (Number(forB) / Number(targetB)) * 100).toFixed(1));
      const daoApprovalPct = decidedB > 0n ? Number(((Number(forB) / Number(decidedB)) * 100).toFixed(1)) : 0;
      return {
        missionId: m.missionId,
        title: m.title,
        summary: m.summary,
        progressPct: m.progressPct,
        rewardDig: m.rewardDig,
        quorumSignatures: m.quorumSignatures,
        quorumTarget: m.quorumTarget,
        status: m.status,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
        quorumPct: Number(Math.min(100, (Number(m.quorumSignatures) / Number(m.quorumTarget)) * 100).toFixed(1)),
        clearSignUr: `ur:chia-clear-sign/v1/${crypto.createHash('sha256').update(`${m.missionId}:${m.quorumSignatures}`).digest('hex').slice(0, 24)}`,
        dao: Object.freeze({
          daoSingletonId: DAO_SINGLETON_ID,
          proposalPuzzleHash: m.proposalPuzzleHash,
          category: m.category,
          proposerDid: m.proposerDid,
          votesForMojos: m.votesForMojos,
          votesAgainstMojos: m.votesAgainstMojos,
          votesAbstainMojos: m.votesAbstainMojos,
          votesForDig: formatCat2MojosToDig(forB),
          votesAgainstDig: formatCat2MojosToDig(againstB),
          votesAbstainDig: formatCat2MojosToDig(m.votesAbstainMojos),
          voterCount: Number(m.voterCount),
          quorumTargetDig: formatCat2MojosToDig(targetB),
          quorumPct: daoQuorumPct,
          approvalPct: daoApprovalPct,
          daoApproved: forB >= targetB && forB > againstB
        })
      };
    });
  }

  function createDaoProposal(input = {}) {
    if (isDelegatedSubharness(input)) {
      incrementCounter('subharness_denials_total');
      return Object.freeze({
        ok: false,
        code: 'SUBHARNESS_TIER2_SPEND_DENIED',
        rpcErrorCode: -32043,
        error: 'Delegated sub-agent leases cannot initiate DAO proposals, governance votes, or two-key Clear-Signing.'
      });
    }
    const title = String(input.title || '').trim().slice(0, 96);
    if (title.length < 4) {
      return Object.freeze({
        ok: false,
        code: 'INVALID_PROPOSAL_TITLE',
        error: 'Proposal title must be at least 4 characters.'
      });
    }
    const summary =
      String(input.summary || '').trim().slice(0, 280) ||
      'Community mission for exocortex + verifier-driven decentralized recursive self-improvement.';
    const rawCat = String(input.category || 'CAPABILITY_SYNTHESIS').trim().toUpperCase();
    const category = VALID_DAO_CATEGORIES.has(rawCat) ? rawCat : 'CAPABILITY_SYNTHESIS';
    const proposerDid = String(input.proposerDid || 'did:chia:1citizenproposer').trim().slice(0, 96);
    const propAuthErr = verifyMutationDidAuth('CREATE_PROPOSAL', proposerDid, title, input, false);
    if (propAuthErr) return propAuthErr;

    let rewardMojos;
    try {
      rewardMojos = dbrain.parseDecimalToUnits(String(input.rewardDig || '25000.000').trim(), 3);
    } catch {
      rewardMojos = 25000000n;
    }
    if (rewardMojos <= 0n) {
      rewardMojos = 25000000n;
    }
    const rewardDig = formatCat2MojosToDig(rewardMojos);

    const countRow = db.prepare('SELECT COUNT(*) AS c FROM dao_proposals').get();
    const seq = Number(countRow.c) + 1;
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const missionId = `NGT-DAO-${String(seq).padStart(2, '0')}-${suffix}`;
    const proposalPuzzleHash =
      '0x' +
      crypto
        .createHash('sha256')
        .update(`${DAO_SINGLETON_ID}|${missionId}|${proposerDid}|${rewardDig}`, 'utf8')
        .digest('hex');
    const createdAt = new Date().toISOString();

    db.prepare(
      'INSERT INTO swarm_missions (mission_id, title, summary, progress_pct, reward_dig, quorum_signatures, quorum_target, status) VALUES (?, ?, ?, 0.0, ?, 0, 3, ?)'
    ).run(missionId, title, summary, rewardDig, 'DAO_VOTING_OPEN');

    db.prepare(
      `INSERT INTO dao_proposals
       (mission_id, proposal_puzzle_hash, category, proposer_did, votes_for_mojos, votes_against_mojos, votes_abstain_mojos, voter_count, quorum_mojos_target, created_at)
       VALUES (?, ?, ?, ?, '0', '0', '0', 0, ?, ?)`
    ).run(missionId, proposalPuzzleHash, category, proposerDid, DAO_QUORUM_MOJOS_DEFAULT.toString(), createdAt);

    return Object.freeze({
      ok: true,
      daoSingletonId: DAO_SINGLETON_ID,
      mission: listMissions().find((m) => m.missionId === missionId)
    });
  }

  function castDaoVote(input = {}) {
    if (isDelegatedSubharness(input)) {
      incrementCounter('subharness_denials_total');
      return Object.freeze({
        ok: false,
        code: 'SUBHARNESS_TIER2_SPEND_DENIED',
        rpcErrorCode: -32043,
        error: 'Delegated sub-agent leases cannot initiate DAO proposals, governance votes, or two-key Clear-Signing.'
      });
    }
    const missionId = String(input.missionId || '').trim();
    const prop = db.prepare('SELECT * FROM dao_proposals WHERE mission_id = ?').get(missionId);
    if (!prop) {
      return Object.freeze({
        ok: false,
        code: 'MISSION_NOT_FOUND',
        error: `Mission "${missionId}" not found.`
      });
    }

    const voterDid = String(input.voterDid || '').trim().slice(0, 96);
    if (!voterDid.startsWith('did:chia:') || voterDid.length < 12) {
      return Object.freeze({
        ok: false,
        code: 'INVALID_VOTER_DID',
        error: 'Enter a valid Chia DID starting with did:chia:.'
      });
    }

    const support = String(input.support || '').trim().toUpperCase();
    if (!VALID_VOTE_SUPPORTS.has(support)) {
      return Object.freeze({
        ok: false,
        code: 'INVALID_VOTE_SUPPORT',
        error: 'Vote support must be FOR, AGAINST, or ABSTAIN.'
      });
    }

    const nullifierHash = computeMode2VoteNullifier(voterDid, missionId);
    if (db.prepare('SELECT 1 FROM dao_votes WHERE nullifier_hash = ?').get(nullifierHash)) {
      return Object.freeze({
        ok: false,
        code: 'DUPLICATE_VOTE_NULLIFIER',
        nullifierHash,
        error: `DID "${voterDid}" has already voted on ${missionId}.`
      });
    }

    let stakeMojos;
    try {
      stakeMojos = dbrain.parseDecimalToUnits(String(input.stakeDig ?? '1000.000').trim(), 3);
    } catch {
      return Object.freeze({
        ok: false,
        code: 'INVALID_STAKE_DIG',
        error: 'Stake must be a valid $AETH decimal (up to 3 decimals).'
      });
    }
    if (stakeMojos <= 0n) {
      return Object.freeze({
        ok: false,
        code: 'INVALID_STAKE_DIG',
        error: 'Stake must be greater than 0.000 $AETH.'
      });
    }

    let stakedCoinId = '';
    if (requireL1StakeProof || input.stakeProof !== undefined) {
      if (!verifyCat2StakeLockupProof(input.stakeProof, stakeMojos, { fullNodePubkeyHex })) {
        return Object.freeze({
          ok: false,
          code: 'UNVERIFIED_L1_CAT2_STAKE_PROOF',
          rpcErrorCode: -32043,
          error: 'Chia Layer-1 $AETH CAT2 dao_member_lockup coin_id, unspent CoinState, or PoST signage proof failed verification.'
        });
      }
      stakedCoinId = normalizeHexClean(input.stakeProof.coinIdHex);
      if (
        db
          .prepare('SELECT 1 FROM dao_votes WHERE mission_id = ? AND staked_coin_id = ?')
          .get(missionId, stakedCoinId)
      ) {
        return Object.freeze({
          ok: false,
          code: 'DUPLICATE_STAKED_COIN_NULLIFIER',
          rpcErrorCode: -32043,
          error: `Staked CAT2 coin 0x${stakedCoinId.slice(0, 16)}... has already been committed on mission ${missionId}.`
        });
      }
    }

    // WL-04 Seam 2: Cryptographic CHIP-0002 DID ballot verification when signature supplied or strictCryptoQuorum active
    const hasVoterSigFields = Boolean(input.voterSignatureHex || input.voterPublicKeyHex);
    if (strictCryptoQuorum && !hasVoterSigFields) {
      return Object.freeze({
        ok: false,
        code: 'MISSING_DID_VOTE_SIGNATURE',
        rpcErrorCode: -32043,
        error: 'Strict cryptographic governance requires an Ed25519 voterSignatureHex and voterPublicKeyHex.'
      });
    }
    if (hasVoterSigFields) {
      const cleanVoterPub = String(input.voterPublicKeyHex).trim().toLowerCase();
      const pinnedPub = pinnedDidPubkeys.get(voterDid);
      const ballotPreimage = buildDaoBallotSigningPreimage({
        missionId,
        voterDid,
        support,
        stakeMojos: stakeMojos.toString()
      });
      const sigOk =
        (!pinnedPub || pinnedPub === cleanVoterPub) &&
        dbrain.verifyEd25519Signature(ballotPreimage, String(input.voterSignatureHex), cleanVoterPub);
      if (!sigOk) {
        return Object.freeze({
          ok: false,
          code: 'INVALID_DID_VOTE_SIGNATURE',
          rpcErrorCode: -32043,
          error: 'Ballot Ed25519 signature failed verification or diverged from pinned voter DID key.'
        });
      }
    }

    const rigRow = db.prepare('SELECT COALESCE(SUM(xp), 0) AS totalXp FROM enlisted_rigs WHERE did = ?').get(voterDid);
    const xpBonusMojos = BigInt(Number(rigRow.totalXp));
    const totalWeightMojos = stakeMojos + xpBonusMojos;

    let nextFor = BigInt(prop.votes_for_mojos);
    let nextAgainst = BigInt(prop.votes_against_mojos);
    let nextAbstain = BigInt(prop.votes_abstain_mojos);
    if (support === 'FOR') nextFor += totalWeightMojos;
    else if (support === 'AGAINST') nextAgainst += totalWeightMojos;
    else nextAbstain += totalWeightMojos;

    const nextVoterCount = Number(prop.voter_count) + 1;

    db.prepare(
      'UPDATE dao_proposals SET votes_for_mojos = ?, votes_against_mojos = ?, votes_abstain_mojos = ?, voter_count = ? WHERE mission_id = ?'
    ).run(nextFor.toString(), nextAgainst.toString(), nextAbstain.toString(), nextVoterCount, missionId);

    const storedVoterPub = hasVoterSigFields ? String(input.voterPublicKeyHex).trim().toLowerCase() : '';
    const storedVoterSig = hasVoterSigFields ? String(input.voterSignatureHex).trim() : '';
    const storedProofJson = input.stakeProof ? JSON.stringify(input.stakeProof) : '';

    db.prepare(
      `INSERT INTO dao_votes
       (nullifier_hash, mission_id, voter_did, support, weight_mojos, voted_at, staked_coin_id, stake_mojos, voter_pubkey_hex, voter_sig_hex, stake_proof_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      nullifierHash,
      missionId,
      voterDid,
      support,
      totalWeightMojos.toString(),
      new Date().toISOString(),
      stakedCoinId,
      stakeMojos.toString(),
      storedVoterPub,
      storedVoterSig,
      storedProofJson
    );

    incrementCounter('dao_votes_total');

    const missionRow = db.prepare('SELECT status FROM swarm_missions WHERE mission_id = ?').get(missionId);
    const targetMojos = BigInt(prop.quorum_mojos_target);
    const quorumApproved = nextFor >= targetMojos && nextFor > nextAgainst;
    if (quorumApproved && missionRow.status !== 'CHIP0043_QUORUM_SEALED') {
      db.prepare('UPDATE swarm_missions SET status = ? WHERE mission_id = ?').run(
        'DAO_APPROVED_AWAITING_SIGNING',
        missionId
      );
    }

    return Object.freeze({
      ok: true,
      missionId,
      voterDid,
      support,
      nullifierHash,
      weightCatMojos: totalWeightMojos.toString(),
      weightDig: formatCat2MojosToDig(totalWeightMojos),
      xpBonusCatMojos: xpBonusMojos.toString(),
      daoApproved: quorumApproved,
      mission: listMissions().find((m) => m.missionId === missionId)
    });
  }

  function recordBlindSpotQuest(input = {}) {
    const questId = String(input.questId || '').trim();
    const prompt = String(input.prompt || '').trim().slice(0, 280);
    if (!questId || !prompt) {
      return null;
    }
    const rawLobe = String(input.lobe || 'semantic').trim().toLowerCase();
    const lobe = Object.prototype.hasOwnProperty.call(LOBE_GAIN_MULTIPLIERS, rawLobe) ? rawLobe : 'semantic';
    const rewardDig = String(input.rewardDig || '300.000');
    const derivationTokens = Math.max(4000, Number(input.derivationTokens || 12000));
    const answerMode = String(input.answerMode || 'UNCHARTED_BLIND_SPOT_QUEST');
    const updatedAt = new Date().toISOString();

    db.prepare(
      `INSERT INTO blind_spot_quests
       (quest_id, prompt, lobe, reward_dig, derivation_tokens, hit_count, answer_mode, status, dao_mission_id, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, 'OPEN_BLIND_SPOT', '', ?)
       ON CONFLICT(quest_id) DO UPDATE SET
         hit_count = hit_count + 1,
         answer_mode = excluded.answer_mode,
         updated_at = excluded.updated_at`
    ).run(questId, prompt, lobe, rewardDig, derivationTokens, answerMode, updatedAt);

    return db.prepare('SELECT * FROM blind_spot_quests WHERE quest_id = ?').get(questId);
  }

  function listBlindSpotQuests(liveCapsulesTotal = 100) {
    const rows = db
      .prepare(
        `SELECT
           quest_id AS questId,
           prompt,
           lobe,
           reward_dig AS rewardDig,
           derivation_tokens AS derivationTokens,
           hit_count AS hitCount,
           answer_mode AS answerMode,
           status,
           dao_mission_id AS daoMissionId,
           updated_at AS updatedAt
         FROM blind_spot_quests
         ORDER BY hit_count DESC, updated_at DESC
         LIMIT 24`
      )
      .all();
    return rows
      .map((r) => ({
        ...r,
        specializations: detectSpecializations({ rawText: r.prompt }),
        estimatedGainPct: estimateCapsuleIntelligenceGain({
          liveCapsulesTotal,
          derivationTokens: r.derivationTokens,
          lobe: r.lobe,
          isBlindSpotQuest: true,
          hitCount: r.hitCount
        })
      }))
      .sort((a, b) => b.estimatedGainPct - a.estimatedGainPct);
  }

  function promoteQuestToDao(input = {}) {
    const questId = String(input.questId || '').trim();
    const row = db.prepare('SELECT * FROM blind_spot_quests WHERE quest_id = ?').get(questId);
    if (!row) {
      return Object.freeze({
        ok: false,
        code: 'QUEST_NOT_FOUND',
        error: `Blind-spot quest "${questId}" not found.`
      });
    }
    if (row.dao_mission_id) {
      return Object.freeze({
        ok: true,
        alreadyPromoted: true,
        questId,
        mission: listMissions().find((m) => m.missionId === row.dao_mission_id)
      });
    }
    const shortTitle = row.prompt.length > 68 ? `${row.prompt.slice(0, 65)}...` : row.prompt;
    const created = createDaoProposal({
      title: `Quest: ${shortTitle}`,
      summary: `Mint and verify a .aeth capsule resolving blind spot ${questId}: ${row.prompt}`,
      category: 'CAPABILITY_SYNTHESIS',
      rewardDig: row.reward_dig,
      proposerDid: input.proposerDid,
      didPublicKeyHex: input.didPublicKeyHex,
      didSignatureHex: input.didSignatureHex
    });
    if (!created.ok) return created;
    db.prepare(
      'UPDATE blind_spot_quests SET status = ?, dao_mission_id = ?, updated_at = ? WHERE quest_id = ?'
    ).run('PROMOTED_TO_DAO', created.mission.missionId, new Date().toISOString(), questId);

    return Object.freeze({
      ok: true,
      alreadyPromoted: false,
      questId,
      mission: created.mission
    });
  }

  function recordRejectedEdit(record) {
    const check = dbrain.verifyRejectedEditRecord(record);
    if (!check.valid) {
      return Object.freeze({ ok: false, reason: check.reason });
    }
    db.prepare(
      `INSERT OR IGNORE INTO rejected_edits
       (rejection_id, problem_cluster_id, diff_hash_hex, title, hurt_check_ids_json, net_gain_pct, reason, author_did, created_at_iso, ed25519_public_key_hex, ed25519_signature_hex)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      record.rejectionId,
      record.problemClusterId,
      record.diffHashHex,
      record.title,
      JSON.stringify(record.hurtCheckIds),
      Number(record.netGainPct),
      record.reason,
      record.authorDid,
      record.createdAtIso,
      record.ed25519PublicKeyHex,
      record.ed25519SignatureHex
    );
    return Object.freeze({ ok: true, rejectionId: record.rejectionId });
  }

  function listRejectedEdits(limit = 24) {
    const maxRows = Math.max(1, Number(limit) || 24);
    const rows = db
      .prepare(
        `SELECT rejection_id AS rejectionId, problem_cluster_id AS problemClusterId, diff_hash_hex AS diffHashHex,
                title, hurt_check_ids_json AS hurtCheckIdsJson, net_gain_pct AS netGainPct, reason,
                author_did AS authorDid, created_at_iso AS createdAtIso,
                ed25519_public_key_hex AS ed25519PublicKeyHex, ed25519_signature_hex AS ed25519SignatureHex
         FROM rejected_edits
         ORDER BY created_at_iso DESC
         LIMIT ?`
      )
      .all(maxRows);
    return Object.freeze(
      rows.map((r) =>
        Object.freeze({
          rejectionId: r.rejectionId,
          problemClusterId: r.problemClusterId,
          diffHashHex: r.diffHashHex,
          title: r.title,
          hurtCheckIds: Object.freeze(JSON.parse(r.hurtCheckIdsJson)),
          netGainPct: Number(r.netGainPct),
          reason: r.reason,
          authorDid: r.authorDid,
          createdAtIso: r.createdAtIso,
          ed25519PublicKeyHex: r.ed25519PublicKeyHex,
          ed25519SignatureHex: r.ed25519SignatureHex
        })
      )
    );
  }

  function verifyFrozenServeQuorumCert(pointerKey, pinnedGeneration, merkleRoot, quorumCert) {
    if (!quorumCert || typeof quorumCert !== 'object') return false;
    const member = daoCouncilSigners.get(String(quorumCert.signerCallsign));
    if (!member) return false;
    const preimage = buildFrozenServeQuorumPreimage({ pointerKey, pinnedGeneration, merkleRoot });
    return (
      dbrain.verifySecp256r1Signature(preimage, String(quorumCert.keyASignatureHex), member.keyAPublicKeyHex) &&
      dbrain.verifyEd25519Signature(preimage, String(quorumCert.keyBSignatureHex), member.keyBPublicKeyHex)
    );
  }

  function advanceFrozenServePointer({ generation = 1, merkleRoot = '', quorumCert = null } = {}) {
    const cleanGen = Math.max(1, Math.floor(Number(generation) || 1));
    const cleanRoot = String(merkleRoot || '');
    if (strictCryptoQuorum && !verifyFrozenServeQuorumCert('FROZEN_SERVE', cleanGen, cleanRoot, quorumCert)) {
      return Object.freeze({
        ok: false,
        code: 'MISSING_FROZEN_SERVE_QUORUM_CERT',
        rpcErrorCode: -32043,
        error: 'Advancing FROZEN_SERVE in strict mode requires a valid Two-Key CHIP-0043 dao_council quorum certificate.'
      });
    }
    const updatedAt = new Date().toISOString();
    const certJson = quorumCert ? JSON.stringify(quorumCert) : '';
    db.prepare(
      `INSERT INTO serving_pointer (pointer_key, pinned_generation, merkle_root, updated_at, quorum_cert_json)
       VALUES ('FROZEN_SERVE', ?, ?, ?, ?)
       ON CONFLICT(pointer_key) DO UPDATE SET
         pinned_generation = MAX(serving_pointer.pinned_generation, excluded.pinned_generation),
         merkle_root = CASE WHEN excluded.merkle_root != '' THEN excluded.merkle_root ELSE serving_pointer.merkle_root END,
         updated_at = excluded.updated_at,
         quorum_cert_json = CASE WHEN excluded.quorum_cert_json != '' THEN excluded.quorum_cert_json ELSE serving_pointer.quorum_cert_json END`
    ).run(cleanGen, cleanRoot, updatedAt, certJson);
    return getFrozenServePointer(cleanGen, cleanRoot);
  }

  function getFrozenServePointer(liveGeneration = 1, liveMerkleRoot = '') {
    const row = db
      .prepare(
        'SELECT pinned_generation AS pinnedGeneration, merkle_root AS merkleRoot, updated_at AS updatedAt FROM serving_pointer WHERE pointer_key = ?'
      )
      .get('FROZEN_SERVE');
    if (!row) {
      return Object.freeze({
        mode: 'FROZEN_SERVE',
        pinnedGeneration: Math.max(1, Math.floor(Number(liveGeneration) || 1)),
        merkleRoot: String(liveMerkleRoot || ''),
        updatedAt: null
      });
    }
    return Object.freeze({
      mode: 'FROZEN_SERVE',
      pinnedGeneration: Number(row.pinnedGeneration),
      merkleRoot: row.merkleRoot || String(liveMerkleRoot || ''),
      updatedAt: row.updatedAt
    });
  }

  function recordSurrogateEpisodes(count = 0) {
    const add = Math.max(0, Math.trunc(Number(count) || 0));
    db.prepare('UPDATE runtime_counters SET counter_val = counter_val + ? WHERE counter_key = ?').run(
      add,
      'surrogate_episodes_total'
    );
    return getCounter('surrogate_episodes_total');
  }

  function recordSubharnessDenial() {
    return incrementCounter('subharness_denials_total');
  }

  function registerTrustedPeerPubkey(did, publicKeyHex) {
    const cleanDid = String(did).trim();
    const cleanPub = String(publicKeyHex).trim().toLowerCase();
    if (!cleanDid || !/^0x[0-9a-f]{64}$/.test(cleanPub)) {
      return Object.freeze({ ok: false, code: 'INVALID_PEER_KEY_REGISTRATION' });
    }
    pinnedDidPubkeys.set(cleanDid, cleanPub);
    return Object.freeze({ ok: true, did: cleanDid, publicKeyHex: cleanPub });
  }

  function registerDaoCouncilSigner(entry = {}) {
    const callsign = String(entry.callsign || '').trim();
    const keyAPub = normalizeHexClean(entry.keyAPublicKeyHex);
    const keyBPub = normalizeHexClean(entry.keyBPublicKeyHex);
    if (
      !callsign ||
      !/^([0-9a-f]{66}|[0-9a-f]{130})$/.test(keyAPub) ||
      !/^[0-9a-f]{64}$/.test(keyBPub)
    ) {
      return Object.freeze({ ok: false, code: 'INVALID_COUNCIL_SIGNER_REGISTRATION' });
    }
    const record = Object.freeze({
      callsign,
      keyAPublicKeyHex: keyAPub,
      keyBPublicKeyHex: keyBPub,
      credentialId: String(entry.credentialId || ''),
      transports: Array.isArray(entry.transports) ? [...entry.transports] : ['internal', 'hybrid']
    });
    daoCouncilSigners.set(callsign, record);
    return Object.freeze({ ok: true, signer: record });
  }

  function listDaoCouncilSigners() {
    return Array.from(daoCouncilSigners.values());
  }

  function issueClearSignWebAuthnChallenge({
    missionId = 'NGT-ORDER-01',
    signerCallsign = 'NOUSGENT-IL-0001',
    rpId = 'nousgent.ai',
    nowMs = Date.now()
  } = {}) {
    db.prepare('DELETE FROM webauthn_challenges WHERE expires_at_ms < ?').run(nowMs);
    const cleanMission = String(missionId).trim();
    const cleanCallsign = String(signerCallsign).trim();
    const cleanRpId = String(rpId).trim();
    const mRow = db.prepare('SELECT quorum_signatures FROM swarm_missions WHERE mission_id = ?').get(cleanMission);
    const pRow = db.prepare('SELECT proposal_puzzle_hash FROM dao_proposals WHERE mission_id = ?').get(cleanMission);
    const ceremonyPreimage = buildClearSignCeremonyPreimage({
      missionId: cleanMission,
      currentSignatures: mRow ? Number(mRow.quorum_signatures) : 0,
      signerCallsign: cleanCallsign
    });
    const proposalPh = pRow ? String(pRow.proposal_puzzle_hash) : '0x0';
    const contextBindingHex = crypto
      .createHash('sha256')
      .update(`${ceremonyPreimage}|${proposalPh}`, 'utf8')
      .digest('hex');
    const serverNonceHex = crypto.randomBytes(16).toString('hex');
    const challenge = crypto
      .createHash('sha256')
      .update(`NOUSGENT-WA-CHAL-v2|${contextBindingHex}|${serverNonceHex}`, 'utf8')
      .digest('base64url');
    const member = daoCouncilSigners.get(cleanCallsign);
    const allowCredentials =
      member && member.credentialId
        ? [{ type: 'public-key', id: member.credentialId, transports: member.transports }]
        : [];
    const expiresAtMs = nowMs + 120_000;
    const walAad = `webauthn_challenge:${challenge}:${expiresAtMs}`;
    const sealedBlob = sealWalText(
      JSON.stringify({
        missionId: cleanMission,
        signerCallsign: cleanCallsign,
        rpId: cleanRpId,
        contextBindingHex,
        serverNonceHex,
        proposalPuzzleHash: proposalPh
      }),
      walAad
    );
    db.prepare(
      `INSERT OR REPLACE INTO webauthn_challenges
       (challenge, mission_id, signer_callsign, rp_id, context_binding_hex, sealed_blob, expires_at_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(challenge, cleanMission, cleanCallsign, cleanRpId, contextBindingHex, sealedBlob, expiresAtMs);
    return Object.freeze({
      challenge,
      contextBindingHex: `0x${contextBindingHex}`,
      serverNonceHex: `0x${serverNonceHex}`,
      rpId: cleanRpId,
      timeout: 60000,
      userVerification: 'required',
      allowCredentials
    });
  }

  function verifyWebAuthnClearSignAssertion(
    assertion,
    {
      expectedMissionId,
      expectedCallsign,
      expectedOrigin = 'https://nousgent.ai',
      nowMs = Date.now()
    }
  ) {
    let clientDataBytes;
    let clientData;
    try {
      clientDataBytes = Buffer.from(String(assertion.clientDataJsonB64Url), 'base64url');
      clientData = JSON.parse(clientDataBytes.toString('utf8'));
    } catch {
      return { ok: false, code: 'INVALID_WEBAUTHN_CLIENT_DATA', error: 'Malformed WebAuthn clientDataJSON.' };
    }
    const chalKey = String(clientData.challenge);
    const dbRec = db
      .prepare(
        'SELECT mission_id AS missionId, signer_callsign AS signerCallsign, rp_id AS rpId, sealed_blob AS sealedBlob, expires_at_ms AS expiresAtMs FROM webauthn_challenges WHERE challenge = ?'
      )
      .get(chalKey);
    db.prepare('DELETE FROM webauthn_challenges WHERE challenge = ?').run(chalKey);
    const walAad = dbRec ? `webauthn_challenge:${chalKey}:${Number(dbRec.expiresAtMs)}` : '';
    const unsealedJson = dbRec && dbRec.sealedBlob ? openWalText(dbRec.sealedBlob, walAad) : null;
    const rec = unsealedJson ? { ...JSON.parse(unsealedJson), expiresAtMs: Number(dbRec.expiresAtMs) } : null;
    if (
      !rec ||
      nowMs > rec.expiresAtMs ||
      clientData.type !== 'webauthn.get' ||
      clientData.origin !== expectedOrigin ||
      rec.missionId !== expectedMissionId ||
      rec.signerCallsign !== expectedCallsign
    ) {
      return {
        ok: false,
        code: 'INVALID_WEBAUTHN_CHALLENGE_OR_ORIGIN',
        error: 'WebAuthn step-up challenge expired, replayed, or mismatched origin/mission.'
      };
    }
    const liveMissionRow = db
      .prepare('SELECT quorum_signatures FROM swarm_missions WHERE mission_id = ?')
      .get(expectedMissionId);
    const liveProposalRow = db
      .prepare('SELECT proposal_puzzle_hash FROM dao_proposals WHERE mission_id = ?')
      .get(expectedMissionId);
    const livePreimage = buildClearSignCeremonyPreimage({
      missionId: expectedMissionId,
      currentSignatures: liveMissionRow ? Number(liveMissionRow.quorum_signatures) : 0,
      signerCallsign: expectedCallsign
    });
    const liveProposalPh = liveProposalRow ? String(liveProposalRow.proposal_puzzle_hash) : '0x0';
    const liveContextBindingHex = crypto
      .createHash('sha256')
      .update(`${livePreimage}|${liveProposalPh}`, 'utf8')
      .digest('hex');
    if (rec.contextBindingHex !== liveContextBindingHex) {
      return {
        ok: false,
        code: 'STALE_CEREMONY_SEQUENCE_MISMATCH',
        error: 'Mission quorum sequence or proposal puzzle hash advanced after challenge issuance; request a fresh step-up challenge.'
      };
    }
    const member = daoCouncilSigners.get(expectedCallsign);
    if (!member || !member.credentialId || String(assertion.credentialId) !== member.credentialId) {
      return {
        ok: false,
        code: 'WEBAUTHN_CREDENTIAL_NOT_FOUND',
        error: 'Authenticated passkey credentialId does not belong to the active dao_council signer.'
      };
    }
    const authDataBuf = Buffer.from(String(assertion.authenticatorDataB64Url), 'base64url');
    const expectedRpIdHash = crypto.createHash('sha256').update(rec.rpId, 'utf8').digest();
    // Enforce RP ID hash AND mandatory UP (0x01) | UV (0x04) = 0x05 hardware biometric/PIN verification (`WL-05`)
    if (
      authDataBuf.length < 37 ||
      !crypto.timingSafeEqual(authDataBuf.subarray(0, 32), expectedRpIdHash) ||
      (authDataBuf[32] & 0x05) !== 0x05
    ) {
      return {
        ok: false,
        code: 'INVALID_WEBAUTHN_AUTH_DATA',
        error: 'WebAuthn authenticatorData failed RP ID hash, User Presence (UP), or biometric/PIN User Verification (UV) check.'
      };
    }
    const signCount = authDataBuf.readUInt32BE(33);
    const prevSignCount = credentialSignCounts.get(member.credentialId) || 0;
    if ((signCount > 0 || prevSignCount > 0) && signCount <= prevSignCount) {
      return {
        ok: false,
        code: 'WEBAUTHN_SIGN_COUNT_CLONE_DETECTED',
        error: `Authenticator signCount rollback detected (${signCount} <= ${prevSignCount}); passkey quarantined for potential cloning.`
      };
    }
    const clientDataHash = crypto.createHash('sha256').update(clientDataBytes).digest();
    const signedPayload = Buffer.concat([authDataBuf, clientDataHash]);
    if (!dbrain.verifySecp256r1Signature(signedPayload, String(assertion.signatureHex), member.keyAPublicKeyHex)) {
      return {
        ok: false,
        code: 'INVALID_CHIP0043_CRYPTO_SIGNATURE',
        error: 'WebAuthn FIDO2 P-256 passkey signature failed verification.'
      };
    }
    credentialSignCounts.set(member.credentialId, signCount);
    db.prepare(
      `INSERT INTO webauthn_sign_counters (credential_id, sign_count) VALUES (?, ?)
       ON CONFLICT(credential_id) DO UPDATE SET sign_count = excluded.sign_count`
    ).run(member.credentialId, signCount);
    return {
      ok: true,
      credentialId: member.credentialId,
      signCount,
      rpId: rec.rpId,
      origin: clientData.origin,
      serverNonceHex: rec.serverNonceHex,
      proposalPuzzleHash: liveProposalPh
    };
  }

  function recordEsSeedPulse(envelope = {}) {
    // WL-04 Seam 3: Enforce pinned peer allowlists instead of dynamic self-trust when peers are pinned or strictPeerPinning is active
    const usePinnedAllowlist = strictPeerPinning || pinnedDidPubkeys.size > 0;
    const trusted = usePinnedAllowlist
      ? Array.from(pinnedDidPubkeys.values())
      : envelope && envelope.publicKeyHex
        ? [envelope.publicKeyHex]
        : [];
    const vnoEngine = dolfactory.createOlfactoryBulbEngine({
      trustedPeerPubkeys: trusted,
      requirePinnedPeers: strictPeerPinning
    });
    const verdict = vnoEngine.vno.verifyEsSeedPheromone(envelope);
    if (!verdict.valid) {
      return Object.freeze({ ok: false, reason: verdict.reason });
    }
    const epoch = Math.max(1, Math.trunc(Number(envelope.epoch || 1)));
    const ess1Buf = dbrain.encodeEsSeedPulseBinary({
      seedHex: verdict.seedHex,
      zScore: verdict.zScore,
      epoch,
      specialization: verdict.specialization,
      danSignatureHex: envelope.danSignatureHex,
      bibaPamVetoed: Boolean(envelope.bibaPamVetoed)
    });
    const decoded = dbrain.decodeEsSeedPulseBinary(ess1Buf);
    const ess1Hex = `0x${ess1Buf.toString('hex')}`;

    cohortNormalizer.recordCohortSample({
      cohortId: verdict.specialization,
      workerId: envelope.senderDid,
      rawReward: verdict.zScore
    });
    const cohortRpe = cohortNormalizer.evaluateCohortRpe({
      cohortId: verdict.specialization,
      episodeId: envelope.eventId,
      specialization: verdict.specialization,
      rawReward: verdict.zScore,
      seedHex: verdict.seedHex,
      bibaTainted: Boolean(envelope.bibaPamVetoed),
      trustedHostOracle: !envelope.bibaPamVetoed
    });

    db.prepare(
      `INSERT OR IGNORE INTO es_seed_pulses
       (event_id, sender_did, specialization, seed_hex, z_score, epoch, ess1_hex, dan_signature_hex, public_key_hex, signature_hex, created_at_iso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      envelope.eventId,
      envelope.senderDid,
      verdict.specialization,
      verdict.seedHex,
      verdict.zScore,
      epoch,
      ess1Hex,
      String(envelope.danSignatureHex || ''),
      envelope.publicKeyHex,
      envelope.signatureHex,
      envelope.timestamp
    );
    incrementCounter('es_seed_pulses_total');

    return Object.freeze({
      ok: true,
      eventId: envelope.eventId,
      specialization: verdict.specialization,
      ess1Hex,
      decoded,
      cohortZScore: cohortRpe.zScore,
      normalizationMode: cohortRpe.normalizationMode
    });
  }

  function listEsSeedPulses(limit = 24) {
    const maxRows = Math.max(1, Number(limit) || 24);
    const rows = db
      .prepare(
        `SELECT event_id AS eventId, sender_did AS senderDid, specialization, seed_hex AS seedHex,
                z_score AS zScore, epoch, ess1_hex AS ess1Hex, dan_signature_hex AS danSignatureHex,
                public_key_hex AS publicKeyHex, signature_hex AS signatureHex, created_at_iso AS timestamp
         FROM es_seed_pulses
         ORDER BY created_at_iso DESC
         LIMIT ?`
      )
      .all(maxRows);
    return Object.freeze(
      rows.map((r) =>
        Object.freeze({
          eventId: r.eventId,
          senderDid: r.senderDid,
          specialization: r.specialization,
          seedHex: r.seedHex,
          zScore: Number(r.zScore),
          epoch: Number(r.epoch),
          ess1Hex: r.ess1Hex,
          danSignatureHex: r.danSignatureHex,
          publicKeyHex: r.publicKeyHex,
          signatureHex: r.signatureHex,
          timestamp: r.timestamp
        })
      )
    );
  }

  function submitClearSignVote(input = {}) {
    if (isDelegatedSubharness(input)) {
      incrementCounter('subharness_denials_total');
      return Object.freeze({
        ok: false,
        code: 'SUBHARNESS_TIER2_SPEND_DENIED',
        rpcErrorCode: -32043,
        error: 'Delegated sub-agent leases cannot initiate DAO proposals, governance votes, or two-key Clear-Signing.'
      });
    }
    const keyAArmed = Boolean(input.keyAArmed);
    const keyBArmed = Boolean(input.keyBArmed);
    if (!keyAArmed || !keyBArmed) {
      return Object.freeze({
        ok: false,
        code: 'TWO_KEY_INTERLOCK_REQUIRED',
        error: 'Both Key A (Citizen Passkey) and Key B (Swarm Key) must be unlocked before co-signing.'
      });
    }

    const missionId = String(input.missionId || 'NGT-ORDER-01').trim();
    const row = db.prepare('SELECT * FROM swarm_missions WHERE mission_id = ?').get(missionId);
    if (!row) {
      return Object.freeze({
        ok: false,
        code: 'MISSION_NOT_FOUND',
        error: `Mission "${missionId}" not found.`
      });
    }

    const signerCallsign = String(input.signerCallsign || 'UNREGISTERED-KEYHOLDER').trim().slice(0, 48);
    const hasWebAuthn = Boolean(input.webauthnAssertion && typeof input.webauthnAssertion === 'object');
    const hasClearSigFields = Boolean(input.keyASignatureHex || input.keyBSignatureHex || hasWebAuthn);
    if (strictCryptoQuorum && !hasClearSigFields) {
      return Object.freeze({
        ok: false,
        code: 'MISSING_CHIP0043_CRYPTO_PROOF',
        rpcErrorCode: -32043,
        error: 'Strict CHIP-0043 Clear-Signing requires Key A (WebAuthn/secp256r1) and Key B (Ed25519) cryptographic signatures.'
      });
    }
    let verifiedWaMeta = null;
    if (hasClearSigFields) {
      const councilMember = daoCouncilSigners.size > 0 ? daoCouncilSigners.get(signerCallsign) : null;
      if (daoCouncilSigners.size > 0 && !councilMember) {
        return Object.freeze({
          ok: false,
          code: 'UNPINNED_DAO_COUNCIL_SIGNER',
          rpcErrorCode: -32043,
          error: `Signer "${signerCallsign}" is not enrolled in the pinned on-chain dao_council allowlist.`
        });
      }

      const ceremonyPreimage = buildClearSignCeremonyPreimage({
        missionId,
        currentSignatures: Number(row.quorum_signatures),
        signerCallsign
      });

      if (hasWebAuthn) {
        const waCheck = verifyWebAuthnClearSignAssertion(input.webauthnAssertion, {
          expectedMissionId: missionId,
          expectedCallsign: signerCallsign,
          expectedOrigin: input.expectedOrigin
        });
        if (!waCheck.ok) {
          return Object.freeze({
            ok: false,
            code: waCheck.code,
            rpcErrorCode: waCheck.code === 'WEBAUTHN_CREDENTIAL_NOT_FOUND' ? undefined : -32043,
            httpStatus: waCheck.code === 'WEBAUTHN_CREDENTIAL_NOT_FOUND' ? 404 : 403,
            error: waCheck.error
          });
        }
        verifiedWaMeta = waCheck;
        if (
          !dbrain.verifyEd25519Signature(
            ceremonyPreimage,
            String(input.keyBSignatureHex),
            councilMember.keyBPublicKeyHex
          )
        ) {
          return Object.freeze({
            ok: false,
            code: 'INVALID_CHIP0043_CRYPTO_SIGNATURE',
            rpcErrorCode: -32043,
            error: 'Swarm Key B Ed25519 co-signature failed verification.'
          });
        }
      } else {
        if (
          councilMember &&
          (normalizeHexClean(input.keyAPublicKeyHex) !== councilMember.keyAPublicKeyHex ||
            normalizeHexClean(input.keyBPublicKeyHex) !== councilMember.keyBPublicKeyHex)
        ) {
          return Object.freeze({
            ok: false,
            code: 'UNPINNED_DAO_COUNCIL_SIGNER',
            rpcErrorCode: -32043,
            error: 'Supplied Key A or Key B public key does not match the pinned on-chain dao_council allowlist.'
          });
        }
        const keyAValid = dbrain.verifySecp256r1Signature(
          ceremonyPreimage,
          String(input.keyASignatureHex),
          String(input.keyAPublicKeyHex)
        );
        const keyBValid = dbrain.verifyEd25519Signature(
          ceremonyPreimage,
          String(input.keyBSignatureHex),
          String(input.keyBPublicKeyHex)
        );
        if (!keyAValid || !keyBValid) {
          return Object.freeze({
            ok: false,
            code: 'INVALID_CHIP0043_CRYPTO_SIGNATURE',
            rpcErrorCode: -32043,
            error: 'Two-Key CHIP-0043 cryptographic co-signature verification failed (Key A secp256r1 / Key B Ed25519).'
          });
        }
      }
    }

    const priorSigsSeq = Number(row.quorum_signatures);
    const updatedSigs = priorSigsSeq + 1;
    const target = Number(row.quorum_target);
    const sealed = updatedSigs >= target;
    const nextStatus = sealed ? 'CHIP0043_QUORUM_SEALED' : 'AWAITING_CHIP0043_QUORUM';
    const nextProgress = Number(Math.min(100, (updatedSigs / target) * 100).toFixed(1));

    db.prepare(
      'UPDATE swarm_missions SET quorum_signatures = ?, progress_pct = ?, status = ? WHERE mission_id = ?'
    ).run(updatedSigs, nextProgress, nextStatus, missionId);

    incrementCounter('clear_sign_ceremonies');
    const signedAt = new Date().toISOString();
    const ceremonyNonce = crypto.randomBytes(4).toString('hex');
    const attestationHash =
      '0x' +
      crypto
        .createHash('sha256')
        .update(`CHIP-0043|${missionId}|${signerCallsign}|${updatedSigs}|${signedAt}|${ceremonyNonce}`, 'utf8')
        .digest('hex');

    const storedMember = daoCouncilSigners.get(signerCallsign);
    const storedKeyAPub = storedMember ? storedMember.keyAPublicKeyHex : normalizeHexClean(input.keyAPublicKeyHex);
    const hasWa = Boolean(input.webauthnAssertion && typeof input.webauthnAssertion === 'object');
    const storedKeyASig = hasWa
      ? String(input.webauthnAssertion.signatureHex)
      : String(input.keyASignatureHex || '');
    const storedWebauthnJson = verifiedWaMeta
      ? JSON.stringify({
            credentialId: String(input.webauthnAssertion.credentialId),
            authenticatorDataB64Url: String(input.webauthnAssertion.authenticatorDataB64Url),
            clientDataJsonB64Url: String(input.webauthnAssertion.clientDataJsonB64Url),
            signatureHex: String(input.webauthnAssertion.signatureHex),
            rpId: verifiedWaMeta.rpId,
            origin: verifiedWaMeta.origin,
            serverNonceHex: verifiedWaMeta.serverNonceHex,
            proposalPuzzleHash: verifiedWaMeta.proposalPuzzleHash
          })
        : '';
    const storedKeyBPub = storedMember ? storedMember.keyBPublicKeyHex : normalizeHexClean(input.keyBPublicKeyHex);
    const storedKeyBSig = String(input.keyBSignatureHex || '');

    db.prepare(
      `INSERT OR IGNORE INTO clear_sign_attestations
       (attestation_hash, mission_id, signer_callsign, signed_at, ceremony_seq, key_a_pubkey_hex, key_a_sig_hex, key_b_pubkey_hex, key_b_sig_hex, key_a_webauthn_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      attestationHash,
      missionId,
      signerCallsign,
      signedAt,
      priorSigsSeq,
      storedKeyAPub,
      storedKeyASig,
      storedKeyBPub,
      storedKeyBSig,
      storedWebauthnJson
    );

    return Object.freeze({
      ok: true,
      missionId,
      signerCallsign,
      quorumSignatures: updatedSigs,
      quorumTarget: target,
      quorumPct: nextProgress,
      status: nextStatus,
      attestationHash
    });
  }

  function renderFlightDossierSvg(callsignInput = 'NOUSGENT-UNBONDS-PREVIEW', liveMeta = {}) {
    const cleanCallsign =
      String(callsignInput || 'NOUSGENT-UNBONDS-PREVIEW')
        .replace(/[^A-Za-z0-9_-]/g, '')
        .slice(0, 36) || 'NOUSGENT-UNBONDS-PREVIEW';
    const rig =
      db
        .prepare('SELECT callsign, state_code AS stateCode, execution_env AS executionEnv, xp FROM enlisted_rigs WHERE callsign = ?')
        .get(cleanCallsign) || {
        callsign: cleanCallsign,
        stateCode: 'UNENLISTED',
        executionEnv: 'preview',
        xp: 0
      };
    const rank = computeRankForXp(Number(rig.xp));
    const snap = getLeaderboardSnapshot(liveMeta.verifiedMerkleRoot || '');
    const liveBrains = Number(liveMeta.activeMorphicBrainsCount || 0);
    const liveCaps = Number(liveMeta.liveCapsulesTotal || 0);
    const rootDisplay = snap.verifiedDataLayerRoot ? `${snap.verifiedDataLayerRoot.slice(0, 26)}...` : 'AWAITING_LIVE_SYNC';

    return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="NOUSGENT Morphic Persona Flight Card for ${rig.callsign}">
  <defs>
    <radialGradient id="nebula" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#7ed957" stop-opacity="0.20"/>
      <stop offset="55%" stop-color="#2dd4bf" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="#0e0806" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#0e0806"/>
  <rect width="1200" height="630" fill="url(#nebula)"/>
  <rect x="28" y="28" width="1144" height="574" rx="24" fill="#1a100c" fill-opacity="0.90" stroke="#4a3025" stroke-width="1.5"/>
  <text x="64" y="74" fill="#7ed957" font-family="JetBrains Mono, monospace" font-size="15" font-weight="600">// MORPHIC PERSONA &amp; @CBRAIN/CORE FLIGHT CARD</text>
  <text x="836" y="74" fill="#2dd4bf" font-family="JetBrains Mono, monospace" font-size="15" font-weight="600">CHIA PoST + CHIP-0043 VERIFIED</text>
  <rect x="64" y="106" width="224" height="456" rx="18" fill="#120a07" stroke="#c88a58" stroke-opacity="0.65" stroke-width="2"/>
  <ellipse cx="176" cy="236" rx="84" ry="66" fill="none" stroke="#2dd4bf" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="5 4"/>
  <path d="M 146 172 C 110 148, 112 118, 158 116 C 134 126, 134 148, 162 168 Z" fill="#23130d" stroke="#7ed957" stroke-width="2" stroke-linejoin="round"/>
  <path d="M 206 172 C 242 148, 240 118, 194 116 C 218 126, 218 148, 190 168 Z" fill="#9e633c" stroke="#c88a58" stroke-width="2" stroke-linejoin="round"/>
  <path d="M 176 166 A 64 64 0 0 0 176 294 Z" fill="#1c100b"/>
  <path d="M 176 166 A 64 64 0 0 1 176 294 Z" fill="#3b2115"/>
  <circle cx="176" cy="230" r="64" fill="none" stroke="#c88a58" stroke-width="2.5"/>
  <circle cx="176" cy="230" r="56" fill="none" stroke="#f5ebe4" stroke-width="3.5" stroke-dasharray="6 6"/>
  <circle cx="176" cy="230" r="56" fill="none" stroke="#7ed957" stroke-width="3.5" stroke-dasharray="6 6" stroke-dashoffset="6"/>
  <path d="M 134 214 Q 155 194 176 212 Q 197 194 218 214" fill="none" stroke="#c88a58" stroke-width="2.5" stroke-linecap="round"/>
  <line x1="176" y1="172" x2="176" y2="250" stroke="#c88a58" stroke-width="4" stroke-linecap="round"/>
  <circle cx="150" cy="224" r="12" fill="#120a07" stroke="#f5ebe4" stroke-width="2.4"/>
  <circle cx="150" cy="224" r="6.5" fill="none" stroke="#7ed957" stroke-width="2.4"/>
  <circle cx="202" cy="224" r="12" fill="#120a07" stroke="#f5ebe4" stroke-width="2.4"/>
  <circle cx="202" cy="224" r="6.5" fill="none" stroke="#2dd4bf" stroke-width="2.4"/>
  <rect x="150" y="258" width="52" height="16" rx="3" fill="#120a07" stroke="#c88a58" stroke-width="2"/>
  <line x1="160" y1="260" x2="160" y2="272" stroke="#f5ebe4" stroke-width="2.4"/>
  <line x1="168" y1="260" x2="168" y2="272" stroke="#7ed957" stroke-width="2.4"/>
  <line x1="176" y1="260" x2="176" y2="272" stroke="#2dd4bf" stroke-width="2.4"/>
  <line x1="184" y1="260" x2="184" y2="272" stroke="#7ed957" stroke-width="2.4"/>
  <line x1="192" y1="260" x2="192" y2="272" stroke="#f5ebe4" stroke-width="2.4"/>
  <circle cx="144" cy="368" r="8" fill="#7ed957"/>
  <circle cx="136" cy="404" r="7" fill="#c88a58"/>
  <circle cx="176" cy="390" r="11" fill="#2dd4bf"/>
  <circle cx="210" cy="414" r="8" fill="#10b981"/>
  <circle cx="206" cy="364" r="8" fill="#e89c94"/>
  <line x1="144" y1="368" x2="176" y2="390" stroke="#7ed957" stroke-width="2"/>
  <line x1="176" y1="390" x2="210" y2="414" stroke="#2dd4bf" stroke-width="2"/>
  <line x1="176" y1="390" x2="206" y2="364" stroke="#c88a58" stroke-width="2"/>
  <text x="176" y="528" text-anchor="middle" fill="#7ed957" font-family="JetBrains Mono, monospace" font-size="11">MORPHIC PERSONA + @CBRAIN/CORE</text>
  <text x="328" y="148" fill="#c7b2a3" font-family="JetBrains Mono, monospace" font-size="13">CITIZEN KEYHOLDER CALLSIGN · LIVE MORPHIC TELEMETRY</text>
  <text x="328" y="202" fill="#f5ebe4" font-family="Syne, Space Grotesk, sans-serif" font-size="42" font-weight="700">${rig.callsign}</text>
  <text x="328" y="238" fill="#7ed957" font-family="JetBrains Mono, monospace" font-size="17">${rank.title} · ${rig.xp} XP · POD ${rig.stateCode}</text>
  <rect x="328" y="272" width="804" height="104" rx="16" fill="#120a07" stroke="#4a3025"/>
  <text x="352" y="306" fill="#2dd4bf" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600">LIVE 5-ORGAN SYNAPTIC CONDUIT (0.00% FORGETTING)</text>
  <text x="352" y="344" fill="#f5ebe4" font-family="JetBrains Mono, monospace" font-size="16">Olfactory CN-I -&gt; Thalamus Ring-0 -&gt; 5-Lobe Cortex -&gt; 3D Connectome -&gt; $AETH Royalties</text>
  <rect x="328" y="396" width="804" height="104" rx="16" fill="#120a07" stroke="#7ed957" stroke-opacity="0.5"/>
  <text x="352" y="430" fill="#7ed957" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600">LIVE DBRAIN.TO STORES: ${liveBrains} · LIVE .AETH CAPSULES: ${liveCaps} · ENLISTED RIGS: ${snap.totalActiveNodes}</text>
  <text x="352" y="468" fill="#f5ebe4" font-family="JetBrains Mono, monospace" font-size="15">MERKLE ROOT: ${rootDisplay}</text>
  <text x="328" y="552" fill="#c7b2a3" font-family="JetBrains Mono, monospace" font-size="12.5">EXOCORTEX + VERIFIER-DRIVEN DECENTRALIZED RECURSIVE SELF-IMPROVEMENT</text>
</svg>`;
  }

  function renderPrometheusMetrics(bariSnapshot, extraTelemetry = {}) {
    const planes = getPlaneTelemetry();
    const lb = getLeaderboardSnapshot();
    const missions = listMissions();
    const daoVotesTotal = getCounter('dao_votes_total');
    const esSeedPulsesTotal = getCounter('es_seed_pulses_total');
    const surrogateEpisodesTotal = getCounter('surrogate_episodes_total');
    const subharnessDenialsTotal = getCounter('subharness_denials_total');

    const totalStoragePb = Number(lb.stateHubs.reduce((acc, h) => acc + Number(h.storagePb), 0).toFixed(2));
    const activeStatesCount = lb.stateHubs.filter((h) => Number(h.rigsCount) > 0).length;
    const combinedActiveNodes = lb.totalActiveNodes + bariSnapshot.dualEngineRsi.morphicFieldBrainsActive;
    const megawattsSaved = Number((combinedActiveNodes * 0.042).toFixed(3));
    const waterGallonsSaved = Math.round(combinedActiveNodes * 1840);

    const awaitingQuorum = missions.filter((m) => m.status === 'AWAITING_CHIP0043_QUORUM').length;
    const awaitingSigning = missions.filter((m) => m.status === 'DAO_APPROVED_AWAITING_SIGNING').length;
    const quorumSealed = missions.filter((m) => m.status === 'CHIP0043_QUORUM_SEALED').length;
    const openQuestsTotal = Number(
      db.prepare("SELECT COUNT(*) AS c FROM blind_spot_quests WHERE status = 'OPEN_BLIND_SPOT'").get().c
    );
    const rejectedEditsTotal = Number(db.prepare('SELECT COUNT(*) AS c FROM rejected_edits').get().c);

    const num = (key) => Math.max(0, Number(extraTelemetry[key] || 0));
    const primaryGen = Math.max(1, num('primaryGeneration'));
    const frozenServe = getFrozenServePointer(primaryGen);

    const organUpLines = bariSnapshot.organs.map(
      (org) => `nousgent_organ_up{organ="${org.domain}"} ${org.status === 'LIVE' ? 1 : 0}`
    );
    const organLatencyLines = bariSnapshot.organs.map(
      (org) => `nousgent_organ_latency_ms{organ="${org.domain}"} ${org.latencyMs}`
    );

    return [
      '# HELP nousgent_http_requests_total Host-segmented HTTP & MCP requests across nousgent.ai (human_ui) and ia.nousgent.ai (m2m_ia).',
      '# TYPE nousgent_http_requests_total counter',
      `nousgent_http_requests_total{host="nousgent.ai",plane="human_ui"} ${planes.humanRequests}`,
      `nousgent_http_requests_total{host="ia.nousgent.ai",plane="m2m_ia"} ${planes.m2mRequests}`,
      '# HELP nousgent_bari_score_pct Current Bounded ASI Readiness Index percentage.',
      '# TYPE nousgent_bari_score_pct gauge',
      `nousgent_bari_score_pct ${bariSnapshot.bariScorePct}`,
      '# HELP nousgent_bari_axis_pct Bounded ASI Readiness Index component sub-axes (0-100%).',
      '# TYPE nousgent_bari_axis_pct gauge',
      `nousgent_bari_axis_pct{axis="reasoning_rank1"} ${bariSnapshot.axes.reasoningRank1Pct}`,
      `nousgent_bari_axis_pct{axis="retention_score"} ${bariSnapshot.axes.retentionScorePct}`,
      `nousgent_bari_axis_pct{axis="pathogen_deflection"} ${bariSnapshot.axes.pathogenDeflectionPct}`,
      `nousgent_bari_axis_pct{axis="canary_diversity"} ${bariSnapshot.axes.canaryDiversityPct}`,
      `nousgent_bari_axis_pct{axis="mesh_readiness"} ${bariSnapshot.axes.meshReadinessAxisPct}`,
      '# HELP nousgent_swarm_consensus_pct Cross-organ and 50-state swarm consensus readiness percentage.',
      '# TYPE nousgent_swarm_consensus_pct gauge',
      `nousgent_swarm_consensus_pct ${bariSnapshot.swarmConsensusPct}`,
      '# HELP nousgent_catastrophic_forgetting_pct Observed cortical catastrophic forgetting rate (invariant target 0.00%).',
      '# TYPE nousgent_catastrophic_forgetting_pct gauge',
      `nousgent_catastrophic_forgetting_pct ${bariSnapshot.catastrophicForgettingPct}`,
      '# HELP nousgent_enlisted_nodes_total Active citizen & public library rigs enlisted directly on nousgent.ai.',
      '# TYPE nousgent_enlisted_nodes_total gauge',
      `nousgent_enlisted_nodes_total ${lb.totalActiveNodes}`,
      '# HELP nousgent_enlisted_storage_pb Total bonded Proof-of-Space-Time storage in petabytes across enlisted state hubs.',
      '# TYPE nousgent_enlisted_storage_pb gauge',
      `nousgent_enlisted_storage_pb ${totalStoragePb}`,
      '# HELP nousgent_active_states_count Number of US state hubs with at least one active enlisted rig.',
      '# TYPE nousgent_active_states_count gauge',
      `nousgent_active_states_count ${activeStatesCount}`,
      '# HELP nousgent_megawatts_saved Estimated megawatts saved vs PoW/GPU clusters by Green PoST civic mesh.',
      '# TYPE nousgent_megawatts_saved gauge',
      `nousgent_megawatts_saved ${megawattsSaved}`,
      '# HELP nousgent_water_gallons_saved Estimated weekly datacenter cooling water saved in gallons.',
      '# TYPE nousgent_water_gallons_saved gauge',
      `nousgent_water_gallons_saved ${waterGallonsSaved}`,
      '# HELP nousgent_morphic_field_brains_active Live sovereign Brain Stores discovered on dbrain.to.',
      '# TYPE nousgent_morphic_field_brains_active gauge',
      `nousgent_morphic_field_brains_active ${bariSnapshot.dualEngineRsi.morphicFieldBrainsActive}`,
      '# HELP nousgent_dbrain_live_capsules_total Live .aeth capsules indexed on dbrain.to.',
      '# TYPE nousgent_dbrain_live_capsules_total gauge',
      `nousgent_dbrain_live_capsules_total ${bariSnapshot.dualEngineRsi.liveCapsulesTotal}`,
      '# HELP nousgent_dbrain_primary_generation Active primary Brain Store Merkle generation on dbrain.to.',
      '# TYPE nousgent_dbrain_primary_generation gauge',
      `nousgent_dbrain_primary_generation ${num('primaryGeneration')}`,
      '# HELP nousgent_chia_peak_height Live Chia blockchain peak height reported by dbrain.to.',
      '# TYPE nousgent_chia_peak_height gauge',
      `nousgent_chia_peak_height ${num('chiaPeakHeight')}`,
      '# HELP nousgent_chia_netspace_bytes Live Chia Proof-of-Space-Time network space in bytes.',
      '# TYPE nousgent_chia_netspace_bytes gauge',
      `nousgent_chia_netspace_bytes ${num('chiaNetspaceBytes')}`,
      '# HELP nousgent_verified_antibodies_total Combined Ring-0, Piriform Fly-LSH, and Dream cognitive antibodies.',
      '# TYPE nousgent_verified_antibodies_total gauge',
      `nousgent_verified_antibodies_total ${bariSnapshot.dualEngineRsi.verifiedAntibodiesCount}`,
      '# HELP nousgent_upstream_organs_reachable Reachable live sister organ services out of 5.',
      '# TYPE nousgent_upstream_organs_reachable gauge',
      `nousgent_upstream_organs_reachable ${bariSnapshot.dualEngineRsi.organsReachableCount}`,
      '# HELP nousgent_organ_up Live upstream reachability per sister organ (1 = LIVE, 0 = UNREACHABLE/LOCAL).',
      '# TYPE nousgent_organ_up gauge',
      ...organUpLines,
      '# HELP nousgent_organ_latency_ms Live HTTP probe latency in milliseconds per sister organ.',
      '# TYPE nousgent_organ_latency_ms gauge',
      ...organLatencyLines,
      '# HELP nousgent_missions_total Bounded DRSI DAO & Two-Key Clear-Sign swarm missions by lifecycle status.',
      '# TYPE nousgent_missions_total gauge',
      `nousgent_missions_total{status="AWAITING_CHIP0043_QUORUM"} ${awaitingQuorum}`,
      `nousgent_missions_total{status="DAO_APPROVED_AWAITING_SIGNING"} ${awaitingSigning}`,
      `nousgent_missions_total{status="CHIP0043_QUORUM_SEALED"} ${quorumSealed}`,
      '# HELP nousgent_blind_spot_quests_total Open blind-spot capsule quests awaiting community or autonomous synthesis.',
      '# TYPE nousgent_blind_spot_quests_total gauge',
      `nousgent_blind_spot_quests_total ${openQuestsTotal}`,
      '# HELP nousgent_rejected_edits_total Regressive Teach edits vetoed and logged off-leaf by GUARD Soft-HURT.',
      '# TYPE nousgent_rejected_edits_total gauge',
      `nousgent_rejected_edits_total ${rejectedEditsTotal}`,
      '# HELP nousgent_frozen_serve_generation Pinned FROZEN_SERVE generation pointer in SQLite WAL.',
      '# TYPE nousgent_frozen_serve_generation gauge',
      `nousgent_frozen_serve_generation ${frozenServe.pinnedGeneration}`,
      '# HELP nousgent_redteam_deflections_total Adversarial Pod Bay attacks deflected across CN-I & Ring-0.',
      '# TYPE nousgent_redteam_deflections_total counter',
      `nousgent_redteam_deflections_total ${lb.redTeamDeflectionsTotal}`,
      '# HELP nousgent_clear_sign_signatures_total Human Two-Key CHIP-0043 Clear-Sign quorum co-signatures.',
      '# TYPE nousgent_clear_sign_signatures_total counter',
      `nousgent_clear_sign_signatures_total ${lb.clearSignCeremoniesTotal}`,
      '# HELP nousgent_dao_votes_total Mode-2 nullified chia-dao-v1 governance votes cast on Bounded RSI missions.',
      '# TYPE nousgent_dao_votes_total counter',
      `nousgent_dao_votes_total ${daoVotesTotal}`,
      '# HELP nousgent_es_seed_pulses_total Verified 89-byte ESS1 swarm seed pulses accepted via VNO gossip.',
      '# TYPE nousgent_es_seed_pulses_total counter',
      `nousgent_es_seed_pulses_total ${esSeedPulsesTotal}`,
      '# HELP nousgent_surrogate_episodes_total Zero-LLM surrogate replay episodes synthesized from blind spots & blocked edits.',
      '# TYPE nousgent_surrogate_episodes_total counter',
      `nousgent_surrogate_episodes_total ${surrogateEpisodesTotal}`,
      '# HELP nousgent_subharness_denials_total Delegated sub-agent Tier-2 spend or specialization-widening attempts blocked.',
      '# TYPE nousgent_subharness_denials_total counter',
      `nousgent_subharness_denials_total ${subharnessDenialsTotal}`,
      '# HELP nousgent_mcp_skill_reads_total SEP-2640 skill:// resource reads partitioned by Ring-0 firewall outcome.',
      '# TYPE nousgent_mcp_skill_reads_total counter',
      `nousgent_mcp_skill_reads_total{outcome="verified"} ${num('mcpSkillReads')}`,
      `nousgent_mcp_skill_reads_total{outcome="blocked"} ${num('mcpSkillBlocks')}`,
      '# HELP nousgent_vno_skill_audits_total VNO East-West SEP-2640 skill manifest verification passes.',
      '# TYPE nousgent_vno_skill_audits_total counter',
      `nousgent_vno_skill_audits_total ${num('vnoSkillAudits')}`,
      '# HELP nousgent_vno_skill_anomalies_total VNO East-West SEP-2640 skill manifest mutations or cross-server shadows detected.',
      '# TYPE nousgent_vno_skill_anomalies_total counter',
      `nousgent_vno_skill_anomalies_total ${num('vnoAnomaliesDetected')}`,
      '# HELP nousgent_ontology_coverage_checks_total Pre-flight DBRAIN-EPISTEMIC-ONTOLOGY-v1.0 query coverage checks executed.',
      '# TYPE nousgent_ontology_coverage_checks_total counter',
      `nousgent_ontology_coverage_checks_total ${num('ontologyCoverageChecks')}`,
      '# HELP nousgent_biba_epistemic_demotions_total Untrusted bibaTainted Teach writes clamped to modality="proposed" by Ring-0.',
      '# TYPE nousgent_biba_epistemic_demotions_total counter',
      `nousgent_biba_epistemic_demotions_total ${num('bibaEpistemicDemotions')}`,
      '# HELP nousgent_provenance_gradings_total Ring-0 3-stage episode capsule provenance gradings (RETRIEVED/REFERENCED/EXECUTED).',
      '# TYPE nousgent_provenance_gradings_total counter',
      `nousgent_provenance_gradings_total ${num('provenanceGradings')}`,
      '# HELP nousgent_anti_surveillance_audits_total 3-organ DBRAIN-SEALED-RATCHET-v1.0 & split-view verification audits executed.',
      '# TYPE nousgent_anti_surveillance_audits_total counter',
      `nousgent_anti_surveillance_audits_total ${num('antiSurveillanceAudits')}`,
      '# HELP nousgent_cryptanalysis_audits_total 4-organ CBRAIN-CRYPTANALYSIS-v3.28 PQC, BLS12-381, Fly-LSH, VNO & TPM 2.0 audits executed.',
      '# TYPE nousgent_cryptanalysis_audits_total counter',
      `nousgent_cryptanalysis_audits_total ${num('cryptanalyticAudits')}`,
      '# HELP dolfactory_vno_chaff_discarded_total Total 4 KiB VNO Poisson and pairwise X25519 stealth cover-traffic chaff envelopes discarded in O(1).',
      '# TYPE dolfactory_vno_chaff_discarded_total counter',
      `dolfactory_vno_chaff_discarded_total{service="nousgent.ai"} ${num('vnoChaffDiscards')}`,
      '# HELP dthalamus_anti_surveillance_blocks_total Total Ring-0 anti-surveillance, public-visibility downgrade, split-view quorum, unattested-dream, and revoked-Sesame blocks.',
      '# TYPE dthalamus_anti_surveillance_blocks_total counter',
      `dthalamus_anti_surveillance_blocks_total{service="nousgent.ai"} ${num('antiSurveillanceBlocks')}`,
      '# HELP dthalamus_dns_pinned_ssrf_blocks_total Total Ring-0 DNS-pinned SSRF and private/IMDS CIDR egress blocks.',
      '# TYPE dthalamus_dns_pinned_ssrf_blocks_total counter',
      `dthalamus_dns_pinned_ssrf_blocks_total{service="nousgent.ai"} ${num('dnsPinnedSsrfBlocks')}`,
      '# HELP dthalamus_tpm2_verifications_total Total hardware TPM 2.0 0xff544347 TPMS_ATTEST and X.509 EK chain verifications.',
      '# TYPE dthalamus_tpm2_verifications_total counter',
      `dthalamus_tpm2_verifications_total{service="nousgent.ai"} ${num('tpm2Verifications')}`,
      '# HELP nousgent_rate_limited_blocks_total HTTP 429 rate-limited requests blocked across POST /api/* and POST /api/mcp.',
      '# TYPE nousgent_rate_limited_blocks_total counter',
      `nousgent_rate_limited_blocks_total ${num('rateLimitedBlocks')}`,
      '# HELP nousgent_active_evolutions_streams Active real-time NDJSON evolutions stream client connections.',
      '# TYPE nousgent_active_evolutions_streams gauge',
      `nousgent_active_evolutions_streams ${num('activeEvolutionsStreams')}`,
      '# HELP nousgent_halo_configured Whether local AMD Ryzen AI Halo inference endpoint is configured (1=yes, 0=no).',
      '# TYPE nousgent_halo_configured gauge',
      `nousgent_halo_configured ${num('haloConfigured')}`,
      '# HELP nousgent_dolfactory_total_receptors Total configured dolfactory OR-001..OR-013 cartridges including homeostasis, harness, skill, and anti-surveillance guards.',
      '# TYPE nousgent_dolfactory_total_receptors gauge',
      `nousgent_dolfactory_total_receptors ${num('dolfactoryTotalReceptors')}`,
      '# HELP nousgent_dolfactory_imprinted_odors Active conditioned Piriform 2,048-KC aversion odors on dolfactory.to.',
      '# TYPE nousgent_dolfactory_imprinted_odors gauge',
      `nousgent_dolfactory_imprinted_odors ${num('dolfactoryImprintedOdors')}`,
      '# HELP nousgent_dthalamus_ratchet_passed Self-repairing dthalamus Ring-0 regression ratchet status (1=PASS, 0=FAIL).',
      '# TYPE nousgent_dthalamus_ratchet_passed gauge',
      `nousgent_dthalamus_ratchet_passed ${num('dthalamusRatchetPassed')}`,
      '# HELP nousgent_dthalamus_ratchet_cases_total Total regression ratchet invariants verified on dthalamus.to.',
      '# TYPE nousgent_dthalamus_ratchet_cases_total gauge',
      `nousgent_dthalamus_ratchet_cases_total ${num('dthalamusRatchetCasesTotal')}`,
      '# HELP nousgent_dthalamus_governed_calls_total Total MCP tool calls governed by the dthalamus Observation Governor.',
      '# TYPE nousgent_dthalamus_governed_calls_total gauge',
      `nousgent_dthalamus_governed_calls_total ${num('dthalamusGovernedCallsTotal')}`,
      '# HELP nousgent_cbrain_coherence_pct 4D holographic connectome semantic drift coherence percentage on cbrain.to.',
      '# TYPE nousgent_cbrain_coherence_pct gauge',
      `nousgent_cbrain_coherence_pct ${num('cbrainCoherencePct')}`,
      '# HELP nousgent_cbrain_wasm_verified Whether cbrain-spatial-wasm kernel is verified active on cbrain.to (1=yes).',
      '# TYPE nousgent_cbrain_wasm_verified gauge',
      `nousgent_cbrain_wasm_verified ${num('cbrainWasmVerified')}`,
      '# HELP nousgent_liquidish_orderbook_available Total swappable assets available on the liquidi.sh orderbook.',
      '# TYPE nousgent_liquidish_orderbook_available gauge',
      `nousgent_liquidish_orderbook_available ${num('liquidishOrderbookAvailable')}`,
      '# HELP nousgent_liquidish_royalties_dig Cumulative Citation-DAG royalties streamed on liquidi.sh in $AETH.',
      '# TYPE nousgent_liquidish_royalties_dig gauge',
      `nousgent_liquidish_royalties_dig ${num('liquidishRoyaltiesDig')}`,
      '# HELP nousgent_liquidish_antibody_tvl_dig Total staked Ring-0 antibody TVL on liquidi.sh in $AETH.',
      '# TYPE nousgent_liquidish_antibody_tvl_dig gauge',
      `nousgent_liquidish_antibody_tvl_dig ${num('liquidishAntibodyTvlDig')}`,
      '# HELP nousgent_liquidish_dream_survivors Sleep-time dream consolidation verified capsules surviving falsification.',
      '# TYPE nousgent_liquidish_dream_survivors gauge',
      `nousgent_liquidish_dream_survivors ${num('liquidishDreamSurvivors')}`,
      '# HELP nousgent_liquidish_dream_antibodies Cognitive antibodies synthesized during sleep-time dream consolidation.',
      '# TYPE nousgent_liquidish_dream_antibodies gauge',
      `nousgent_liquidish_dream_antibodies ${num('liquidishDreamAntibodies')}`,
      '# HELP nousgent_liquidish_candidate_queue_total Ranked +Delta% autonomous evolution candidates queued from liquidi.sh.',
      '# TYPE nousgent_liquidish_candidate_queue_total gauge',
      `nousgent_liquidish_candidate_queue_total ${num('liquidishCandidateQueueTotal')}`,
      '# HELP nousgent_liquidish_shi_requests Host-isolated traffic counters across shi.liquidi.sh (m2m_shi) and liquidi.sh (human_ui).',
      '# TYPE nousgent_liquidish_shi_requests gauge',
      `nousgent_liquidish_shi_requests{plane="m2m_shi"} ${num('liquidishShiM2mRequests')}`,
      `nousgent_liquidish_shi_requests{plane="human_ui"} ${num('liquidishShiHumanRequests')}`,
      '# HELP nousgent_liquidish_shi_m2m_share_pct Autonomous M2M request share percentage on shi.liquidi.sh.',
      '# TYPE nousgent_liquidish_shi_m2m_share_pct gauge',
      `nousgent_liquidish_shi_m2m_share_pct ${num('liquidishShiM2mSharePct')}`,
      ''
    ].join('\n');
  }

  function exportReplicaSnapshot() {
    return Object.freeze({
      missions: db
        .prepare(
          'SELECT mission_id AS missionId, title, summary, progress_pct AS progressPct, reward_dig AS rewardDig, quorum_signatures AS quorumSignatures, quorum_target AS quorumTarget, status FROM swarm_missions ORDER BY mission_id ASC'
        )
        .all(),
      proposals: db
        .prepare(
          'SELECT mission_id AS missionId, proposal_puzzle_hash AS proposalPuzzleHash, category, proposer_did AS proposerDid, votes_for_mojos AS votesForMojos, votes_against_mojos AS votesAgainstMojos, votes_abstain_mojos AS votesAbstainMojos, voter_count AS voterCount, quorum_mojos_target AS quorumMojosTarget, created_at AS createdAt FROM dao_proposals ORDER BY mission_id ASC'
        )
        .all(),
      votes: db
        .prepare(
          `SELECT nullifier_hash AS nullifierHash, mission_id AS missionId, voter_did AS voterDid, support,
                  weight_mojos AS weightMojos, voted_at AS votedAt, staked_coin_id AS stakedCoinId,
                  stake_mojos AS stakeMojos, voter_pubkey_hex AS voterPublicKeyHex,
                  voter_sig_hex AS voterSignatureHex, stake_proof_json AS stakeProofJson
           FROM dao_votes ORDER BY nullifier_hash ASC`
        )
        .all(),
      attestations: db
        .prepare(
          `SELECT attestation_hash AS attestationHash, mission_id AS missionId, signer_callsign AS signerCallsign,
                  signed_at AS signedAt, ceremony_seq AS ceremonySeq, key_a_pubkey_hex AS keyAPublicKeyHex,
                  key_a_sig_hex AS keyASignatureHex, key_b_pubkey_hex AS keyBPublicKeyHex,
                  key_b_sig_hex AS keyBSignatureHex, key_a_webauthn_json AS keyAWebauthnJson
           FROM clear_sign_attestations ORDER BY attestation_hash ASC`
        )
        .all(),
      quests: db
        .prepare(
          'SELECT quest_id AS questId, prompt, lobe, reward_dig AS rewardDig, derivation_tokens AS derivationTokens, hit_count AS hitCount, answer_mode AS answerMode, status, dao_mission_id AS daoMissionId, updated_at AS updatedAt FROM blind_spot_quests ORDER BY quest_id ASC'
        )
        .all(),
      rigs: db
        .prepare(
          'SELECT callsign, state_code AS stateCode, execution_env AS executionEnv, did, xp, enlisted_at AS enlistedAt FROM enlisted_rigs ORDER BY callsign ASC'
        )
        .all(),
      servingPointers: db
        .prepare(
          'SELECT pointer_key AS pointerKey, pinned_generation AS pinnedGeneration, merkle_root AS merkleRoot, updated_at AS updatedAt, quorum_cert_json AS quorumCertJson FROM serving_pointer ORDER BY pointer_key ASC'
        )
        .all(),
      rejectedEdits: listRejectedEdits(128),
      esSeedPulses: listEsSeedPulses(128)
    });
  }

  function mergeReplicaSnapshot(snapshot = {}) {
    const missionsIn = Array.isArray(snapshot.missions) ? snapshot.missions : [];
    const proposalsIn = Array.isArray(snapshot.proposals) ? snapshot.proposals : [];
    const votesIn = Array.isArray(snapshot.votes) ? snapshot.votes : [];
    const attestationsIn = Array.isArray(snapshot.attestations) ? snapshot.attestations : [];
    const questsIn = Array.isArray(snapshot.quests) ? snapshot.quests : [];
    const rigsIn = Array.isArray(snapshot.rigs) ? snapshot.rigs : [];
    const pointersIn = Array.isArray(snapshot.servingPointers) ? snapshot.servingPointers : [];
    const rejectedIn = Array.isArray(snapshot.rejectedEdits) ? snapshot.rejectedEdits : [];
    const esSeedsIn = Array.isArray(snapshot.esSeedPulses) ? snapshot.esSeedPulses : [];

    db.exec('BEGIN IMMEDIATE');
    const insHub = db.prepare(
      'INSERT OR IGNORE INTO state_hubs (state_code, hub_name, subtitle, rigs_count, storage_pb, map_x, map_y) VALUES (?, ?, ?, 0, 0.0, 160, 80)'
    );
    const upRig = db.prepare(
      `INSERT INTO enlisted_rigs (callsign, state_code, execution_env, did, xp, enlisted_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(callsign) DO UPDATE SET xp = MAX(enlisted_rigs.xp, excluded.xp)`
    );
    for (const r of rigsIn) {
      insHub.run(r.stateCode, `${r.stateCode}-MESH`, 'Citizen Node');
      upRig.run(r.callsign, r.stateCode, r.executionEnv, r.did, Number(r.xp), r.enlistedAt);
    }
    db.exec(`
      UPDATE state_hubs
      SET rigs_count = (SELECT COUNT(*) FROM enlisted_rigs WHERE enlisted_rigs.state_code = state_hubs.state_code),
          storage_pb = ROUND((SELECT COUNT(*) FROM enlisted_rigs WHERE enlisted_rigs.state_code = state_hubs.state_code) * 0.04, 2);
    `);

    const upMission = db.prepare(
      `INSERT INTO swarm_missions (mission_id, title, summary, progress_pct, reward_dig, quorum_signatures, quorum_target, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(mission_id) DO UPDATE SET
         quorum_signatures = CASE WHEN ? = 1 THEN swarm_missions.quorum_signatures ELSE MAX(swarm_missions.quorum_signatures, excluded.quorum_signatures) END,
         progress_pct = CASE WHEN ? = 1 THEN swarm_missions.progress_pct ELSE MAX(swarm_missions.progress_pct, excluded.progress_pct) END`
    );
    const strictFlag = strictCryptoQuorum ? 1 : 0;
    for (const m of missionsIn) {
      upMission.run(
        m.missionId,
        m.title,
        m.summary,
        strictCryptoQuorum ? 0 : Number(m.progressPct),
        m.rewardDig,
        strictCryptoQuorum ? 0 : Number(m.quorumSignatures),
        Number(m.quorumTarget),
        strictCryptoQuorum ? 'AWAITING_CHIP0043_QUORUM' : m.status,
        strictFlag,
        strictFlag
      );
    }

    const insProp = db.prepare(
      `INSERT INTO dao_proposals
       (mission_id, proposal_puzzle_hash, category, proposer_did, votes_for_mojos, votes_against_mojos, votes_abstain_mojos, voter_count, quorum_mojos_target, created_at)
       VALUES (?, ?, ?, ?, '0', '0', '0', 0, ?, ?)
       ON CONFLICT(mission_id) DO UPDATE SET
         created_at = MIN(dao_proposals.created_at, excluded.created_at)`
    );
    for (const p of proposalsIn) {
      insProp.run(p.missionId, p.proposalPuzzleHash, p.category, p.proposerDid, p.quorumMojosTarget, p.createdAt);
    }

    const upPointer = db.prepare(
      `INSERT INTO serving_pointer (pointer_key, pinned_generation, merkle_root, updated_at, quorum_cert_json)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(pointer_key) DO UPDATE SET
         pinned_generation = MAX(serving_pointer.pinned_generation, excluded.pinned_generation),
         merkle_root = CASE
           WHEN excluded.pinned_generation >= serving_pointer.pinned_generation AND excluded.merkle_root != '' THEN excluded.merkle_root
           WHEN serving_pointer.merkle_root = '' THEN excluded.merkle_root
           ELSE serving_pointer.merkle_root
         END,
         updated_at = MAX(serving_pointer.updated_at, excluded.updated_at),
         quorum_cert_json = CASE WHEN excluded.quorum_cert_json != '' THEN excluded.quorum_cert_json ELSE serving_pointer.quorum_cert_json END`
    );
    for (const ptr of pointersIn) {
      const certJsonStr = String(ptr.quorumCertJson || '');
      if (strictCryptoQuorum || certJsonStr) {
        let parsedCert = null;
        try {
          parsedCert = certJsonStr ? JSON.parse(certJsonStr) : null;
        } catch {
          parsedCert = null;
        }
        if (!verifyFrozenServeQuorumCert(ptr.pointerKey, Number(ptr.pinnedGeneration), ptr.merkleRoot, parsedCert)) {
          continue;
        }
      }
      upPointer.run(ptr.pointerKey, Number(ptr.pinnedGeneration), ptr.merkleRoot, ptr.updatedAt, certJsonStr);
    }

    const insVote = db.prepare(
      `INSERT OR IGNORE INTO dao_votes
       (nullifier_hash, mission_id, voter_did, support, weight_mojos, voted_at, staked_coin_id, stake_mojos, voter_pubkey_hex, voter_sig_hex, stake_proof_json)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
       WHERE EXISTS (SELECT 1 FROM dao_proposals WHERE mission_id = ?)`
    );
    for (const v of votesIn) {
      if (computeMode2VoteNullifier(v.voterDid, v.missionId) !== v.nullifierHash) {
        continue;
      }
      const vSig = String(v.voterSignatureHex || '').trim();
      const vPub = String(v.voterPublicKeyHex || '').trim().toLowerCase();
      const vStakeMojos = String(v.stakeMojos || v.weightMojos);
      const vProofJson = String(v.stakeProofJson || '');
      let vCoinId = normalizeHexClean(v.stakedCoinId);

      if (strictCryptoQuorum || vSig) {
        const pinnedPub = pinnedDidPubkeys.get(v.voterDid);
        const ballotPreimage = buildDaoBallotSigningPreimage({
          missionId: v.missionId,
          voterDid: v.voterDid,
          support: v.support,
          stakeMojos: vStakeMojos
        });
        if (!vSig || !vPub || (pinnedPub && pinnedPub !== vPub) || !dbrain.verifyEd25519Signature(ballotPreimage, vSig, vPub)) {
          continue;
        }
      }
      if (requireL1StakeProof || vProofJson) {
        let parsedProof = null;
        try {
          parsedProof = vProofJson ? JSON.parse(vProofJson) : null;
        } catch {
          parsedProof = null;
        }
        if (!verifyCat2StakeLockupProof(parsedProof, vStakeMojos, { fullNodePubkeyHex })) {
          continue;
        }
        vCoinId = normalizeHexClean(parsedProof.coinIdHex);
      }
      insVote.run(
        v.nullifierHash,
        v.missionId,
        v.voterDid,
        v.support,
        v.weightMojos,
        v.votedAt,
        vCoinId,
        vStakeMojos,
        vPub,
        vSig,
        vProofJson,
        v.missionId
      );
    }

    const insAtt = db.prepare(
      `INSERT OR IGNORE INTO clear_sign_attestations
       (attestation_hash, mission_id, signer_callsign, signed_at, ceremony_seq, key_a_pubkey_hex, key_a_sig_hex, key_b_pubkey_hex, key_b_sig_hex, key_a_webauthn_json)
       SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
       WHERE EXISTS (SELECT 1 FROM swarm_missions WHERE mission_id = ?)`
    );
    for (const a of attestationsIn) {
      const aSeq = Math.max(0, Math.trunc(Number(a.ceremonySeq || 0)));
      const aKeyAPub = normalizeHexClean(a.keyAPublicKeyHex);
      const aKeyASig = String(a.keyASignatureHex || '');
      const aKeyBPub = normalizeHexClean(a.keyBPublicKeyHex);
      const aKeyBSig = String(a.keyBSignatureHex || '');
      const aWebauthnJson = String(a.keyAWebauthnJson || '');

      if (strictCryptoQuorum || aKeyBSig) {
        const councilMember = daoCouncilSigners.size > 0 ? daoCouncilSigners.get(a.signerCallsign) : null;
        if (daoCouncilSigners.size > 0 && !councilMember) {
          continue;
        }
        const effectiveKeyBPub = councilMember ? councilMember.keyBPublicKeyHex : aKeyBPub;
        const effectiveKeyAPub = councilMember ? councilMember.keyAPublicKeyHex : aKeyAPub;
        const ceremonyPreimage = buildClearSignCeremonyPreimage({
          missionId: a.missionId,
          currentSignatures: aSeq,
          signerCallsign: a.signerCallsign
        });
        const keyBOk = Boolean(aKeyBSig && effectiveKeyBPub && dbrain.verifyEd25519Signature(ceremonyPreimage, aKeyBSig, effectiveKeyBPub));
        let keyAOk = false;
        if (aWebauthnJson) {
          try {
            const waObj = JSON.parse(aWebauthnJson);
            const waAuthBuf = Buffer.from(String(waObj.authenticatorDataB64Url), 'base64url');
            const waClientBytes = Buffer.from(String(waObj.clientDataJsonB64Url), 'base64url');
            const waClientData = JSON.parse(waClientBytes.toString('utf8'));
            const expectedRpId = String(waObj.rpId || 'nousgent.ai');
            const expectedRpHash = crypto.createHash('sha256').update(expectedRpId, 'utf8').digest();
            const expectedCtxHex = crypto
              .createHash('sha256')
              .update(`${ceremonyPreimage}|${String(waObj.proposalPuzzleHash || '0x0')}`, 'utf8')
              .digest('hex');
            const expectedChallenge = crypto
              .createHash('sha256')
              .update(`NOUSGENT-WA-CHAL-v2|${expectedCtxHex}|${String(waObj.serverNonceHex || '')}`, 'utf8')
              .digest('base64url');
            const originHost = new URL(String(waClientData.origin)).hostname;
            const waHash = crypto.createHash('sha256').update(waClientBytes).digest();
            keyAOk =
              waAuthBuf.length >= 37 &&
              crypto.timingSafeEqual(waAuthBuf.subarray(0, 32), expectedRpHash) &&
              (waAuthBuf[32] & 0x05) === 0x05 &&
              waClientData.type === 'webauthn.get' &&
              originHost === expectedRpId &&
              waClientData.challenge === expectedChallenge &&
              dbrain.verifySecp256r1Signature(Buffer.concat([waAuthBuf, waHash]), String(waObj.signatureHex), effectiveKeyAPub);
          } catch {
            keyAOk = false;
          }
        } else if (aKeyASig) {
          keyAOk = dbrain.verifySecp256r1Signature(ceremonyPreimage, aKeyASig, effectiveKeyAPub);
        }
        if (!keyBOk || !keyAOk) {
          continue;
        }
      }
      insAtt.run(
        a.attestationHash,
        a.missionId,
        a.signerCallsign,
        a.signedAt,
        aSeq,
        aKeyAPub,
        aKeyASig,
        aKeyBPub,
        aKeyBSig,
        aWebauthnJson,
        a.missionId
      );
    }

    const allProps = db.prepare('SELECT mission_id, quorum_mojos_target FROM dao_proposals').all();
    const votesByMission = db.prepare('SELECT support, weight_mojos FROM dao_votes WHERE mission_id = ?');
    const updPropTallies = db.prepare(
      'UPDATE dao_proposals SET votes_for_mojos = ?, votes_against_mojos = ?, votes_abstain_mojos = ?, voter_count = ? WHERE mission_id = ?'
    );
    for (const p of allProps) {
      const vRows = votesByMission.all(p.mission_id);
      let forB = 0n;
      let againstB = 0n;
      let abstainB = 0n;
      for (const vr of vRows) {
        const w = BigInt(vr.weight_mojos);
        if (vr.support === 'FOR') forB += w;
        else if (vr.support === 'AGAINST') againstB += w;
        else abstainB += w;
      }
      updPropTallies.run(forB.toString(), againstB.toString(), abstainB.toString(), vRows.length, p.mission_id);
    }

    const allMissions = db.prepare('SELECT mission_id, quorum_signatures, quorum_target, status FROM swarm_missions').all();
    const attCountStmt = db.prepare('SELECT COUNT(*) AS c FROM clear_sign_attestations WHERE mission_id = ?');
    const propLookupStmt = db.prepare('SELECT votes_for_mojos, votes_against_mojos, quorum_mojos_target FROM dao_proposals WHERE mission_id = ?');
    const updMissionStmt = db.prepare(
      'UPDATE swarm_missions SET quorum_signatures = ?, progress_pct = ?, status = ? WHERE mission_id = ?'
    );
    for (const m of allMissions) {
      const attCount = Number(attCountStmt.get(m.mission_id).c);
      const nextSigs = Math.max(Number(m.quorum_signatures), attCount);
      const target = Number(m.quorum_target);
      const nextProg = Number(Math.min(100, (nextSigs / target) * 100).toFixed(1));
      const propRow = propLookupStmt.get(m.mission_id);
      const daoApproved =
        BigInt(propRow.votes_for_mojos) >= BigInt(propRow.quorum_mojos_target) &&
        BigInt(propRow.votes_for_mojos) > BigInt(propRow.votes_against_mojos);
      let nextStatus = m.status;
      if (nextSigs >= target) nextStatus = 'CHIP0043_QUORUM_SEALED';
      else if (nextSigs > 0) nextStatus = 'AWAITING_CHIP0043_QUORUM';
      else if (daoApproved) nextStatus = 'DAO_APPROVED_AWAITING_SIGNING';
      updMissionStmt.run(nextSigs, nextProg, nextStatus, m.mission_id);
    }

    const upQuest = db.prepare(
      `INSERT INTO blind_spot_quests
       (quest_id, prompt, lobe, reward_dig, derivation_tokens, hit_count, answer_mode, status, dao_mission_id, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(quest_id) DO UPDATE SET
         hit_count = MAX(blind_spot_quests.hit_count, excluded.hit_count),
         status = CASE WHEN blind_spot_quests.dao_mission_id != '' THEN blind_spot_quests.status WHEN excluded.dao_mission_id != '' THEN excluded.status ELSE blind_spot_quests.status END,
         dao_mission_id = CASE WHEN blind_spot_quests.dao_mission_id != '' THEN blind_spot_quests.dao_mission_id ELSE excluded.dao_mission_id END,
         updated_at = MAX(blind_spot_quests.updated_at, excluded.updated_at)`
    );
    for (const q of questsIn) {
      upQuest.run(
        q.questId,
        q.prompt,
        q.lobe,
        q.rewardDig,
        Number(q.derivationTokens),
        Number(q.hitCount),
        q.answerMode,
        q.status,
        q.daoMissionId,
        q.updatedAt
      );
    }

    const insRej = db.prepare(
      `INSERT OR IGNORE INTO rejected_edits
       (rejection_id, problem_cluster_id, diff_hash_hex, title, hurt_check_ids_json, net_gain_pct, reason, author_did, created_at_iso, ed25519_public_key_hex, ed25519_signature_hex)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const rej of rejectedIn) {
      if (dbrain.verifyRejectedEditRecord(rej).valid) {
        insRej.run(
          rej.rejectionId,
          rej.problemClusterId,
          rej.diffHashHex,
          rej.title,
          JSON.stringify(rej.hurtCheckIds),
          Number(rej.netGainPct),
          rej.reason,
          rej.authorDid,
          rej.createdAtIso,
          rej.ed25519PublicKeyHex,
          rej.ed25519SignatureHex
        );
      }
    }

    const insEsSeed = db.prepare(
      `INSERT OR IGNORE INTO es_seed_pulses
       (event_id, sender_did, specialization, seed_hex, z_score, epoch, ess1_hex, dan_signature_hex, public_key_hex, signature_hex, created_at_iso)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const usePinnedEsAllowlist = strictPeerPinning || pinnedDidPubkeys.size > 0;
    const pinnedEsList = usePinnedEsAllowlist ? Array.from(pinnedDidPubkeys.values()) : null;
    for (const seedEnv of esSeedsIn) {
      const trusted = usePinnedEsAllowlist
        ? pinnedEsList
        : seedEnv && seedEnv.publicKeyHex
          ? [seedEnv.publicKeyHex]
          : [];
      const check = dolfactory
        .createOlfactoryBulbEngine({ trustedPeerPubkeys: trusted, requirePinnedPeers: strictPeerPinning })
        .vno.verifyEsSeedPheromone(seedEnv);
      if (check.valid) {
        insEsSeed.run(
          seedEnv.eventId,
          seedEnv.senderDid,
          check.specialization,
          check.seedHex,
          check.zScore,
          Math.max(1, Math.trunc(Number(seedEnv.epoch || 1))),
          String(seedEnv.ess1Hex || ''),
          String(seedEnv.danSignatureHex || ''),
          seedEnv.publicKeyHex,
          seedEnv.signatureHex,
          seedEnv.timestamp
        );
      }
    }

    db.exec(`
      UPDATE runtime_counters
      SET counter_val = MAX(counter_val, (SELECT COUNT(*) FROM dao_votes))
      WHERE counter_key = 'dao_votes_total';
      UPDATE runtime_counters
      SET counter_val = MAX(counter_val, (SELECT COALESCE(SUM(quorum_signatures), 0) FROM swarm_missions))
      WHERE counter_key = 'clear_sign_ceremonies';
      UPDATE runtime_counters
      SET counter_val = MAX(counter_val, (SELECT COUNT(*) FROM es_seed_pulses))
      WHERE counter_key = 'es_seed_pulses_total';
    `);
    db.exec('COMMIT');

    return Object.freeze({
      ok: true,
      missionsCount: Number(db.prepare('SELECT COUNT(*) AS c FROM swarm_missions').get().c),
      votesCount: Number(db.prepare('SELECT COUNT(*) AS c FROM dao_votes').get().c),
      rigsCount: Number(db.prepare('SELECT COUNT(*) AS c FROM enlisted_rigs').get().c),
      questsCount: Number(db.prepare('SELECT COUNT(*) AS c FROM blind_spot_quests').get().c),
      rejectedEditsCount: Number(db.prepare('SELECT COUNT(*) AS c FROM rejected_edits').get().c),
      esSeedPulsesCount: Number(db.prepare('SELECT COUNT(*) AS c FROM es_seed_pulses').get().c)
    });
  }

  function close() {
    db.close();
  }

  return Object.freeze({
    dbPath,
    recordPlaneHit,
    recordRedTeamDeflection,
    recordSurrogateEpisodes,
    recordSubharnessDenial,
    verifyAuthorDidAttribution,
    registerTrustedPeerPubkey,
    registerDaoCouncilSigner,
    listDaoCouncilSigners,
    issueClearSignWebAuthnChallenge,
    verifyWebAuthnClearSignAssertion,
    recordEsSeedPulse,
    listEsSeedPulses,
    getPlaneTelemetry,
    getLeaderboardSnapshot,
    enlistCitizenRig,
    listMissions,
    createDaoProposal,
    castDaoVote,
    recordBlindSpotQuest,
    listBlindSpotQuests,
    promoteQuestToDao,
    recordRejectedEdit,
    listRejectedEdits,
    advanceFrozenServePointer,
    getFrozenServePointer,
    submitClearSignVote,
    exportReplicaSnapshot,
    mergeReplicaSnapshot,
    renderFlightDossierSvg,
    renderPrometheusMetrics,
    close
  });
}

module.exports = Object.freeze({
  DAO_SINGLETON_ID,
  LOBE_GAIN_MULTIPLIERS,
  SECRET_CREDENTIAL_PATTERN,
  US_STATE_HUBS,
  SEED_MISSIONS,
  ROYALTY_WATERFALL_TIERS,
  estimateCapsuleIntelligenceGain,
  computeMode2VoteNullifier,
  buildDaoBallotSigningPreimage,
  buildClearSignCeremonyPreimage,
  buildCoinStateUnspentPreimage,
  buildFrozenServeQuorumPreimage,
  buildDidMutationSigningPreimage,
  buildNotBotAttestationPreimage,
  verifyNotBotHumanityProof,
  verifyCat2StakeLockupProof,
  formatCat2MojosToDig,
  computeRankForXp,
  classifyHostPlane,
  isDelegatedSubharness,
  createMorphicMeshStore
});
