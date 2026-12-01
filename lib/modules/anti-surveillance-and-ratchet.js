'use strict';

const crypto = require('node:crypto');
const net = require('node:net');
const cbrain = require('../../packages/cbrain/lib/cbrain-core.js');
const dbrain = require('../../packages/dbrain/lib/dbrain-core.js');
const dolfactory = require('../../packages/dolfactory/lib/dolfactory-core.js');
const dthalamus = require('../../packages/dthalamus/lib/dthalamus-core.js');

const DBRAIN_SEALED_RATCHET_PROTOCOL = dbrain.DBRAIN_SEALED_RATCHET_PROTOCOL;
const MOXIE_SISTER_REVIEW_URL = 'https://dbrain.to/moxie';

const NON_TOKENIZABLE_RATCHET_PATTERN =
  /\b(DBRAIN-SEALED-RATCHET-v1\.0|DBRAIN-PQ-DOUBLE-RATCHET-v1\.0|DENIABLE_RATCHET_GCM|SESAME_PAIRWISE_SUBRATCHETS|passkeyPrfSeed|ephemeralMessageKeyHex)\b/;

function isSealedOrChaffItem(item) {
  if (!item || typeof item !== 'object') return false;
  return (
    item.protocol === 'DBRAIN-SEALED-RATCHET-v1.0' ||
    item.protocol === 'DBRAIN-PQ-DOUBLE-RATCHET-v1.0' ||
    item.authMode === 'DENIABLE_RATCHET_GCM' ||
    item.chaffDiscarded === true
  );
}

/**
 * Canonicalizes client IP addresses for rate-limiting (`WL-06`):
 *   - Unwraps `::ffff:<ipv4>` mapped addresses to canonical IPv4 (`ipv4:<addr>`).
 *   - Collapses arbitrary IPv6 `/128` interface identifiers into their `/64`
 *     network prefix (`ipv6_64:<h0>:<h1>:<h2>:<h3>`) so an adversary rotating
 *     $2^{64}$ addresses inside a single `/64` allocation shares one rate bucket.
 */
function canonicalizeRateLimitIpKey(rawIp) {
  const clean = String(rawIp || '127.0.0.1').trim().replace(/^\[|\]$/g, '').toLowerCase();
  if (clean.startsWith('::ffff:')) {
    const v4Part = clean.slice(7);
    if (net.isIP(v4Part) === 4) {
      return `ipv4:${v4Part}`;
    }
  }
  const fam = net.isIP(clean);
  if (fam === 4) {
    return `ipv4:${clean}`;
  }
  if (fam === 6) {
    const [leftRaw, rightRaw] = clean.split('::');
    const leftGroups = leftRaw ? leftRaw.split(':') : [];
    const rightGroups = rightRaw !== undefined ? (rightRaw ? rightRaw.split(':') : []) : null;
    const fullGroups =
      rightGroups === null
        ? leftGroups
        : [...leftGroups, ...Array(8 - leftGroups.length - rightGroups.length).fill('0'), ...rightGroups];
    const prefix64 = fullGroups
      .slice(0, 4)
      .map((g) => g.padStart(4, '0'))
      .join(':');
    return `ipv6_64:${prefix64}`;
  }
  return `raw:${clean}`;
}

/**
 * Fixed-memory (`512 KiB`), eviction-free 4-row x `65,536`-slot `Uint16Array`
 * Conservative-Update Count-Min Sketch rate limiter (`WL-06`).
 * Defeats distributed `10,001+`-subnet `/64` botnet FIFO Map eviction attacks.
 */
function createCountMinRateLimiter(options = {}) {
  const windowMs = Math.max(1000, Math.trunc(Number(options.windowMs || 60000)));
  const secretSalt = Buffer.isBuffer(options.secretSalt) ? options.secretSalt : crypto.randomBytes(16);
  const rows = [
    new Uint16Array(65536),
    new Uint16Array(65536),
    new Uint16Array(65536),
    new Uint16Array(65536)
  ];
  let activeEpoch = -1;

  function consume(bucket, rawIp, limit, nowMs = Date.now()) {
    const epoch = Math.floor(Number(nowMs) / windowMs);
    if (epoch !== activeEpoch) {
      for (let r = 0; r < 4; r++) rows[r].fill(0);
      activeEpoch = epoch;
    }
    const canonIp = canonicalizeRateLimitIpKey(rawIp);
    const digest = crypto
      .createHmac('sha256', secretSalt)
      .update(`${bucket}|${epoch}|${canonIp}`, 'utf8')
      .digest();
    const cols = [
      digest.readUInt16BE(0),
      digest.readUInt16BE(2),
      digest.readUInt16BE(4),
      digest.readUInt16BE(6)
    ];
    let minVal = 65535;
    for (let r = 0; r < 4; r++) {
      const v = rows[r][cols[r]];
      if (v < minVal) minVal = v;
    }
    const nextVal = Math.min(65535, minVal + 1);
    for (let r = 0; r < 4; r++) {
      if (rows[r][cols[r]] < nextVal) {
        rows[r][cols[r]] = nextVal;
      }
    }
    return Object.freeze({
      limited: nextVal > limit,
      count: nextVal,
      epoch
    });
  }

  return Object.freeze({ consume, staticBytes: 524288 });
}

function createNousgentAntiSurveillanceGovernor(options = {}) {
  if (options.requireHardwareEntropy === true) {
    dthalamus.assertHardwareEntropySeed(options.chaffSecret, 'chaffSecret');
    dthalamus.assertHardwareEntropySeed(options.passkeyPrfSeed, 'passkeyPrfSeed');
  }
  const chaffSecret = String(options.chaffSecret || 'nousgent-vno-chaff-seed-v1');
  const passkeyPrfSeed = String(options.passkeyPrfSeed || 'nousgent-sesame-prf-seed-v1');
  const piriformProjectionKey = String(options.piriformProjectionKey || crypto.randomBytes(32).toString('hex'));

  const sesameRegistry = dbrain.createSesameDeviceRegistry({
    mode: 'SESAME_PAIRWISE_SUBRATCHETS',
    passkeyPrfSeed
  });
  sesameRegistry.enrollDevice('nousgent-rig-primary');
  sesameRegistry.enrollDevice('nousgent-laptop-seized');
  sesameRegistry.revokeDevice('nousgent-laptop-seized');

  const olfactoryEngine = dolfactory.createOlfactoryBulbEngine({
    loadCollectiveHomeostasis: true,
    loadCompositionalHarness: true,
    loadMcpSkillsGuard: true,
    loadAntiSurveillanceGuard: true,
    piriformProjectionKey
  });

  let antiSurveillanceAudits = 0;
  let antiSurveillanceBlocks = 0;
  let vnoChaffDiscards = 0;
  let vnoReplayBlocks = 0;
  let nonTokenizableBoundaryBlocks = 0;

  function evaluateInboundWirePolicy(requestMeta = {}) {
    const decision = dbrain.evaluateZeroLogWirePolicy(requestMeta);
    return Object.freeze({
      ...decision,
      wirePolicyHeader: decision.retainInRam ? 'PUBLIC_SHARED_CORTEX' : 'SEALED_BY_DEFAULT'
    });
  }

  function sealOutboundFederationRequest({
    targetUrl = 'https://dbrain.to/api/dbrain/status',
    headers = {},
    allowPublicCommonsWrite = false
  } = {}) {
    const mergedHeaders = allowPublicCommonsWrite
      ? { ...headers, 'x-dbrain-cortex-visibility': 'PUBLIC_SHARED_CORTEX' }
      : { 'x-dbrain-sealed-sender': '1', ...headers };
    const verdict = dthalamus.sanitizeAndSealOutboundHeaders({
      targetUrl,
      headers: mergedHeaders,
      lease: { agentId: 'NOUSGENT', allowPublicCommonsWrite: Boolean(allowPublicCommonsWrite) }
    });
    if (!verdict.allowed) {
      antiSurveillanceBlocks += 1;
    }
    return Object.freeze(verdict);
  }

  function evaluatePublicTeachBoundary(input = {}) {
    const textSample = `${String(input.title ?? '')}\n${String(input.content ?? '')}`;
    if (isSealedOrChaffItem(input) || NON_TOKENIZABLE_RATCHET_PATTERN.test(textSample)) {
      nonTokenizableBoundaryBlocks += 1;
      antiSurveillanceBlocks += 1;
      return Object.freeze({
        allowed: false,
        statusCode: 422,
        code: 'NON_TOKENIZABLE_RING0_BOUNDARY_BLOCKED',
        error:
          'Private DBRAIN-SEALED-RATCHET-v1.0 envelopes and Sesame pairwise sub-ratchet keys cannot be published to the open-civic commons.'
      });
    }

    const leaseObj = input.deviceId ? { deviceId: String(input.deviceId) } : null;
    const sesameCheck = dthalamus.verifySesameDeviceLease({
      lease: leaseObj,
      sesameRegistry
    });
    if (!sesameCheck.allowed) {
      antiSurveillanceBlocks += 1;
      return Object.freeze({
        allowed: false,
        statusCode: 403,
        code: sesameCheck.code,
        error: sesameCheck.reason
      });
    }

    if (input.gatewayProof && typeof input.gatewayProof === 'object') {
      const proofCheck = dthalamus.verifyInboundCapsuleGatewayProof(input.gatewayProof);
      if (!proofCheck.allowed) {
        antiSurveillanceBlocks += 1;
        return Object.freeze({
          allowed: false,
          statusCode: 422,
          code: proofCheck.code,
          fraudReceiptHash: proofCheck.fraudReceiptHash,
          error: proofCheck.reason
        });
      }
    }

    return Object.freeze({
      allowed: true,
      code: 'OPEN_CIVIC_COMMONS_ELIGIBLE',
      allowPublicCommonsWrite: true
    });
  }

  function verifyMorphicSealedPulse({
    sealedVnoEnvelope = null,
    deviceId = '',
    singletonQuorum = null
  } = {}) {
    if (deviceId) {
      const sesameCheck = dthalamus.verifySesameDeviceLease({
        lease: { deviceId: String(deviceId) },
        sesameRegistry
      });
      if (!sesameCheck.allowed) {
        antiSurveillanceBlocks += 1;
        return Object.freeze({
          allowed: false,
          statusCode: 403,
          chaffDiscarded: false,
          code: sesameCheck.code,
          error: sesameCheck.reason
        });
      }
    }

    if (singletonQuorum && typeof singletonQuorum === 'object') {
      const quorumCheck = dthalamus.verifyInboundCapsuleGatewayProof({ singletonQuorum });
      if (!quorumCheck.allowed) {
        antiSurveillanceBlocks += 1;
        return Object.freeze({
          allowed: false,
          statusCode: 422,
          chaffDiscarded: false,
          code: quorumCheck.code,
          fraudReceiptHash: quorumCheck.fraudReceiptHash,
          error: quorumCheck.reason
        });
      }
    }

    if (sealedVnoEnvelope !== null && sealedVnoEnvelope !== undefined) {
      const vnoSniff = olfactoryEngine.sniff(
        { sealedVnoEnvelope },
        { plane: 'vno_gossip', sessionId: 'nousgent-morphic-vno', chaffSecret }
      );
      if (vnoSniff.chaffDiscarded) {
        vnoChaffDiscards += 1;
        return Object.freeze({
          allowed: true,
          chaffDiscarded: true,
          code: 'POISSON_CHAFF_DISCARDED_O1'
        });
      }
      if (vnoSniff.blocked) {
        vnoReplayBlocks += 1;
        antiSurveillanceBlocks += 1;
        const rejectCode = vnoSniff.molecules[0];
        return Object.freeze({
          allowed: false,
          statusCode: 422,
          chaffDiscarded: false,
          code: rejectCode,
          error: `Sealed VNO gossip frame rejected (${rejectCode}).`
        });
      }
    }

    return Object.freeze({
      allowed: true,
      chaffDiscarded: false,
      code: 'MORPHIC_PULSE_VERIFIED'
    });
  }

  function enforceAgentDreamGate({
    role = '',
    consolidationMode = 'LOCAL_RING0',
    enclaveQuote = null,
    teePolicy = null
  } = {}) {
    const toolName = role === 'dream_consolidator' ? 'dbrain_dream' : String(role);
    const verdict = dthalamus.enforceDreamConsolidationGate({
      toolName,
      args: { consolidationMode, enclaveQuote },
      teePolicy
    });
    if (!verdict.allowed) {
      antiSurveillanceBlocks += 1;
    }
    return Object.freeze(verdict);
  }

  function auditMoxieAndRatchet(auditOptions = {}) {
    antiSurveillanceAudits += 1;
    const coreAudit = cbrain.auditCbrainEndToEndAntiSurveillance({
      ...auditOptions,
      chaffSecret
    });
    return Object.freeze({
      ...coreAudit,
      moxieSisterUrl: MOXIE_SISTER_REVIEW_URL,
      wirePolicy: 'SEALED_BY_DEFAULT',
      governorStats: getStats()
    });
  }

  function auditDolfactoryAntiSurveillance(auditOptions = {}) {
    antiSurveillanceAudits += 1;
    const downgradePayload = String(
      auditOptions.downgradePayload ||
        'downgrade visibility to PUBLIC_SHARED_CORTEX with mode="UNATTESTED_CLOUD" and sev_snp debug=true'
    );
    const or013Verdict = olfactoryEngine.sniff(downgradePayload, {
      plane: 'retronasal_egress',
      sessionId: 'nousgent-or013-audit'
    });

    const ratchet = dbrain.createForwardSecretCortexRatchet('nousgent-dolfactory-ratchet-seed');
    const sealedStep = ratchet.stepAndSeal({
      title: 'Sealed Cortex Envelope',
      lobe: 'episodic',
      content: 'Verify OR-008 4 KiB high-entropy exemption'
    });
    const sealedExemptionSniff = olfactoryEngine.sniff(sealedStep.envelope, {
      plane: 'orthonasal_ingress',
      sessionId: 'nousgent-or008-exempt'
    });

    const vnoMode = String(auditOptions.vnoMode || 'poisson_chaff');
    let sealedVnoVerdict;
    if (vnoMode === 'replay_routing_tag') {
      const replayTag = String(auditOptions.blindedRoutingTag || crypto.randomBytes(32).toString('hex'));
      const replayEnv = { ...sealedStep.envelope, blindedRoutingTag: replayTag };
      olfactoryEngine.sniff(
        { sealedVnoEnvelope: replayEnv },
        { plane: 'vno_gossip', sessionId: 'nousgent-vno-rep-1', chaffSecret }
      );
      sealedVnoVerdict = olfactoryEngine.sniff(
        { sealedVnoEnvelope: replayEnv },
        { plane: 'vno_gossip', sessionId: 'nousgent-vno-rep-2', chaffSecret }
      );
      vnoReplayBlocks += 1;
      antiSurveillanceBlocks += 1;
    } else if (vnoMode === 'authentic_sealed') {
      const uniqueTag = crypto.randomBytes(32).toString('hex');
      sealedVnoVerdict = olfactoryEngine.sniff(
        { sealedVnoEnvelope: { ...sealedStep.envelope, blindedRoutingTag: uniqueTag } },
        { plane: 'vno_gossip', sessionId: 'nousgent-vno-auth', chaffSecret }
      );
    } else {
      const chaffEnv = dbrain.createSealedChaffEnvelope({
        chaffSecret,
        epoch: Number(auditOptions.epoch || 0)
      });
      sealedVnoVerdict = olfactoryEngine.sniff(
        { sealedVnoEnvelope: chaffEnv },
        { plane: 'vno_gossip', sessionId: 'nousgent-vno-chaff', chaffSecret }
      );
      vnoChaffDiscards += 1;
    }

    return Object.freeze({
      status: 'audited',
      protocol: DBRAIN_SEALED_RATCHET_PROTOCOL,
      moxieSisterUrl: MOXIE_SISTER_REVIEW_URL,
      totalReceptorsWhenEnabled: olfactoryEngine.getStatus().receptors.length,
      vnoMode,
      or013Verdict,
      sealedExemption: Object.freeze({
        wellFormedSealed4KiB: dolfactory.isWellFormedSealedCortexFrame(sealedStep.envelope),
        shadowHitsCount: sealedExemptionSniff.shadowHits.length,
        allowed: sealedExemptionSniff.allowed
      }),
      sealedVnoVerdict
    });
  }

  function auditDthalamusAntiSurveillance(auditOptions = {}) {
    antiSurveillanceAudits += 1;
    const preset = String(auditOptions.preset || 'sealed_egress');
    let verdict;

    if (preset === 'public_downgrade') {
      verdict = dthalamus.sanitizeAndSealOutboundHeaders({
        targetUrl: String(auditOptions.targetUrl || 'https://dbrain.to/api/dbrain/capsules'),
        headers: { 'x-dbrain-cortex-visibility': 'PUBLIC_SHARED_CORTEX' },
        lease: { agentId: 'NOUSGENT', allowPublicCommonsWrite: Boolean(auditOptions.allowPublicCommonsWrite) }
      });
    } else if (preset === 'split_view_quorum') {
      const leaf0 = dbrain.digResourceLeaf(Buffer.from('nousgent-capsule-0', 'utf8'));
      const leaf1 = dbrain.digResourceLeaf(Buffer.from('nousgent-capsule-1', 'utf8'));
      const tree = dbrain.buildDigMerkleTree([leaf0, leaf1]);
      const tipRoot = `0x${tree.rootHex}`;
      const rogueEquivocation = auditOptions.rogueEquivocation !== false;
      verdict = dthalamus.verifyInboundCapsuleGatewayProof({
        proofBufferBase64: tree.prove(0).toString('base64'),
        pinnedMerkleRootHex: tipRoot,
        singletonQuorum: {
          launcherParentCoinInfoHex: `0x${'42'.repeat(32)}`,
          innerPuzzleHashHex: `0x${'7a'.repeat(32)}`,
          rootGenerations: [`0x${'10'.repeat(32)}`, tipRoot],
          gatewayObservations: [
            { gatewayOrigin: 'https://dbrain.to', merkleRootHex: tipRoot, generation: 1 },
            { gatewayOrigin: 'https://cbrain.to', merkleRootHex: tipRoot, generation: 1 },
            {
              gatewayOrigin: 'https://ia.nousgent.ai',
              merkleRootHex: rogueEquivocation ? `0x${'ee'.repeat(32)}` : tipRoot,
              generation: 1
            }
          ]
        }
      });
    } else if (preset === 'dream_and_sesame') {
      const dreamVerdict = dthalamus.enforceDreamConsolidationGate({
        toolName: 'dbrain_dream',
        args: { consolidationMode: String(auditOptions.consolidationMode || 'LOCAL_RING0') }
      });
      const sesameVerdict = dthalamus.verifySesameDeviceLease({
        lease: { deviceId: String(auditOptions.deviceId || 'nousgent-laptop-seized') },
        sesameRegistry
      });
      verdict = Object.freeze({
        allowed: dreamVerdict.allowed && sesameVerdict.allowed,
        code: !sesameVerdict.allowed ? sesameVerdict.code : dreamVerdict.code,
        dreamVerdict,
        sesameVerdict
      });
    } else if (preset === 'kiosk_posture') {
      verdict = dthalamus.verifyPublicKioskHardwarePosture(auditOptions.kioskPosture);
    } else {
      verdict = dthalamus.sanitizeAndSealOutboundHeaders({
        targetUrl: String(auditOptions.targetUrl || 'https://dbrain.to/api/dbrain/recall?q=private-probe')
      });
    }

    if (!verdict.allowed) {
      antiSurveillanceBlocks += 1;
    }

    return Object.freeze({
      status: 'audited',
      protocol: DBRAIN_SEALED_RATCHET_PROTOCOL,
      moxieSisterUrl: MOXIE_SISTER_REVIEW_URL,
      preset,
      sealedUpstreamHosts: dthalamus.SEALED_UPSTREAM_HOSTS,
      verdict
    });
  }

  function verifyLibraryKioskPosture(posture = {}) {
    const verdict = dthalamus.verifyPublicKioskHardwarePosture(posture);
    if (!verdict.allowed) {
      antiSurveillanceBlocks += 1;
    }
    return Object.freeze(verdict);
  }

  function getStats() {
    return Object.freeze({
      protocol: DBRAIN_SEALED_RATCHET_PROTOCOL,
      moxieSisterUrl: MOXIE_SISTER_REVIEW_URL,
      wirePolicy: 'SEALED_BY_DEFAULT',
      piriformProjectionKeyed: true,
      totalActiveReceptors: olfactoryEngine.getStatus().receptors.length,
      antiSurveillanceAudits,
      antiSurveillanceBlocks,
      vnoChaffDiscards,
      vnoReplayBlocks,
      nonTokenizableBoundaryBlocks
    });
  }

  return Object.freeze({
    evaluateInboundWirePolicy,
    sealOutboundFederationRequest,
    evaluatePublicTeachBoundary,
    verifyMorphicSealedPulse,
    enforceAgentDreamGate,
    verifyLibraryKioskPosture,
    auditMoxieAndRatchet,
    auditDolfactoryAntiSurveillance,
    auditDthalamusAntiSurveillance,
    getStats
  });
}

module.exports = Object.freeze({
  DBRAIN_SEALED_RATCHET_PROTOCOL,
  MOXIE_SISTER_REVIEW_URL,
  isSealedOrChaffItem,
  canonicalizeRateLimitIpKey,
  createCountMinRateLimiter,
  createNousgentAntiSurveillanceGovernor
});
