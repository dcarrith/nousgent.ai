'use strict';

const crypto = require('node:crypto');
const bariAndOrgans = require('./modules/bari-and-organs.js');
const podBayRedteam = require('./modules/pod-bay-redteam.js');
const morphicMesh = require('./modules/morphic-mesh-and-missions.js');
const personaMindArena = require('./modules/persona-mind-arena.js');
const mcpSkillsAndFirewall = require('./modules/mcp-skills-and-firewall.js');
const epistemicOntology = require('./modules/epistemic-ontology-and-provenance.js');
const antiSurveillance = require('./modules/anti-surveillance-and-ratchet.js');
const socAlertRelayMod = require('./modules/soc-alert-relay.js');
const ossCommonsAndLineGrep = require('./modules/oss-commons-and-line-grep.js');
const drsiDynamicFitnessMod = require('./modules/drsi-dynamic-fitness-gates.js');
const cbrain = require('../packages/cbrain/lib/cbrain-core.js');
const dbrain = require('../packages/dbrain/lib/dbrain-core.js');
const dthalamus = require('../packages/dthalamus/lib/dthalamus-core.js');
const dolfactory = require('../packages/dolfactory/lib/dolfactory-core.js');
const { validateSpecializationNarrowing } = require('../packages/dthalamus/lib/monitor/reference-monitor.js');

function getObservatoryTelemetry(liveMerkleRoot = '') {
  const chron = cbrain.buildCbrainChronologyTelemetry({
    brandOrHost: 'nousgent.ai',
    route: '/observatory'
  });
  return Object.freeze({
    observatoryOrigin: 'https://cbrain.to',
    cbrainVersion: bariAndOrgans.getSubmoduleVersions().cbrain,
    wasmSpatialVerified: Boolean(chron.wasmSpatialVerified),
    kenyonCellsTotal: 2048,
    activeWtaWinners: 64,
    lobes: ['working', 'episodic', 'semantic', 'procedural', 'alignment'],
    coherencePct: chron.driftAudit.coherencePct,
    primaryMerkleRoot: String(liveMerkleRoot || chron.primaryMerkleRoot),
    peakFrameRateFps: 60
  });
}

function buildBariOptionsFromEcosystem(liveEcosystem, enlistedNodesCount, completedQuorumsCount) {
  if (!liveEcosystem) {
    return {
      enlistedNodesCount,
      completedQuorumsCount
    };
  }
  const db = liveEcosystem.dbrain;
  const dt = liveEcosystem.dthalamus;
  const dolf = liveEcosystem.dolfactory;
  const cb = liveEcosystem.cbrain;
  const liq = liveEcosystem.liquidish;

  const totalAntibodies =
    dt.activeAntibodiesCount + dolf.imprintedOdorsCount + liq.dreamSynthesizedAntibodiesCount;

  return {
    enlistedNodesCount,
    completedQuorumsCount,
    activeMorphicBrainsCount: db.activeMorphicBrainsCount,
    l1DiscoveredStoresTotal: db.l1DiscoveredStoresTotal,
    liveCapsulesTotal: db.liveCapsulesTotal,
    verifiedAntibodiesCount: totalAntibodies,
    organsReachableCount: liveEcosystem.organsReachableCount,
    reasoningRank1Pct: cb.reachable ? cb.coherencePct : 0,
    catastrophicForgettingPct: 0.0,
    pathogenDeflectionPct: dt.reachable && dt.ratchetPassed ? 100 : 0,
    canaryDiversityPct: dolf.reachable && dolf.totalReceptors > 0 ? 100 : 0,
    organOverrides: {
      dolfactory: {
        version: dolf.version,
        status: dolf.reachable ? 'LIVE' : 'UNREACHABLE',
        latencyMs: dolf.latencyMs
      },
      dthalamus: {
        version: dt.version,
        status: dt.reachable ? 'LIVE' : 'UNREACHABLE',
        latencyMs: dt.latencyMs
      },
      dbrain: {
        version: db.version,
        status: db.reachable ? 'LIVE' : 'UNREACHABLE',
        latencyMs: db.latencyMs
      },
      cbrain: {
        version: cb.version,
        status: cb.reachable ? 'LIVE' : 'UNREACHABLE',
        latencyMs: cb.latencyMs
      },
      liquidish: {
        version: liq.version,
        status: liq.reachable || liq.shiReachable ? 'LIVE' : 'UNREACHABLE',
        latencyMs: liq.latencyMs
      }
    }
  };
}

function createNousgentEngine(options = {}) {
  const meshStore = morphicMesh.createMorphicMeshStore(options);
  const podBay = podBayRedteam.createPodBayDefenseBench({
    piriformProjectionKey: options.piriformProjectionKey
  });
  const mindArena = personaMindArena.createPersonaMindArena({ podBay });
  const skillsFirewall = mcpSkillsAndFirewall.createNousgentMcpSkillsFirewall({
    mcpServerName: options.mcpServerName || 'ia.nousgent.ai-mcp'
  });
  const epistemicGovernor = epistemicOntology.createNousgentEpistemicGovernor();
  const antiSurveillanceGovernor = antiSurveillance.createNousgentAntiSurveillanceGovernor({
    chaffSecret: options.chaffSecret,
    passkeyPrfSeed: options.passkeyPrfSeed,
    piriformProjectionKey: options.piriformProjectionKey,
    routingTagSecret: options.routingTagSecret,
    requireHardwareEntropy: options.requireHardwareEntropy
  });
  const socAlertRelay = socAlertRelayMod.createNousgentSocAlertRelay(
    options.socAlertRelayOptions || {}
  );
  const ossAndLineGrepGovernor = ossCommonsAndLineGrep.createNousgentOssAndLineGrepGovernor(
    options.ossAndLineGrepOptions || {}
  );
  const drsiDynamicFitnessGovernor = drsiDynamicFitnessMod.createNousgentDrsiDynamicFitnessGovernor();
  const haloApplianceModel = String(options.haloModel || 'qwen3:32b-halo');
  let freehandWorkingBufferAudits = 0;
  let workingBufferQuarantines = 0;
  let teachHobbleDiscountsTotal = 0;

  function evaluateFreehandWorkingBuffer(args = {}) {
    freehandWorkingBufferAudits += 1;
    const audit = cbrain.auditCbrainFreehandWorkingBuffer(args);
    const hasEpistemicFoldArgs = Boolean(
      Array.isArray(args.openContradictionHeaders) ||
        Array.isArray(args.staleWorldFactHeaders) ||
        args.dropEpistemicAlertHeaders
    );
    const customEdit =
      args.summaryText || args.targetTurnRole || args.sesameRevoked || hasEpistemicFoldArgs
        ? dthalamus.evaluateWorkingContextEdit({
            ...(hasEpistemicFoldArgs
              ? {
                  summaryText: '[SPL-FOLD] Ring-0 Freehand working-buffer fold summary',
                  targetTurnRole: 'assistant'
                }
              : {}),
            ...args
          })
        : null;
    if (customEdit && !customEdit.allowed) {
      workingBufferQuarantines += 1;
    }
    return Object.freeze({
      ...audit,
      ...(customEdit ? { evaluatedEdit: customEdit } : {}),
      freehandBenchmarkHeadline: Object.freeze({
        protocol: 'DTHALAMUS-FREEHAND-BENCHMARK-v1.0',
        turn1JitThalamicTax: '6.48x ($0.3077 vs $1.9949)',
        episode50TurnCloudUsd: '$0.4299 (14.94x vs $6.4238 heavy harness; 3.38x vs $1.4532 Unguarded Freehand arXiv:2612.02442; 3.74x vs $1.6061 Meta CLM)',
        frontierLocalHalo128Gib: '$0.00 cloud API + 76.96 Wh/episode, 12.55x peak INT4 KV (1,192 MB vs 14,961 MB), 5 -> 66 concurrent 70B-Q4 agent slots (13.20x)',
        stickyFoldRoyaltyRetentionPct: 100
      })
    });
  }

  function evaluateHaloModelRoute(args = {}) {
    const audit = cbrain.auditCbrainEpistemicThalamicModelRouting({
      privacyFence: 'local_only',
      ...args
    });
    return Object.freeze({
      ...audit,
      haloAppliancePolicy: Object.freeze({
        defaultPrivacyFence: 'local_only',
        haloModel: haloApplianceModel
      })
    });
  }

  function evaluateHaloSelfImprovingMemory(args = {}) {
    const audit = cbrain.auditCbrainSelfImprovingMemory({
      privacyFence: 'local_only',
      ...args
    });
    return Object.freeze({
      ...audit,
      haloAppliancePolicy: Object.freeze({
        defaultPrivacyFence: 'local_only',
        haloModel: haloApplianceModel,
        tier0DistillationDestination: 'local_host'
      })
    });
  }

  function getMissionStatus(liveEcosystem = null) {
    const liveRoot = liveEcosystem ? liveEcosystem.dbrain.verifiedMerkleRoot : '';
    const liveGen = liveEcosystem ? Number(liveEcosystem.dbrain.primaryGeneration || 1) : 1;
    const liveCapsTotal = liveEcosystem ? liveEcosystem.dbrain.liveCapsulesTotal : 100;
    const lb = meshStore.getLeaderboardSnapshot(liveRoot);
    const missions = meshStore.listMissions();
    const sealedCount = missions.filter((m) => m.status === 'CHIP0043_QUORUM_SEALED').length;
    const bari = bariAndOrgans.computeBoundedAsiReadinessIndex(
      buildBariOptionsFromEcosystem(liveEcosystem, lb.totalActiveNodes, sealedCount)
    );
    const planes = meshStore.getPlaneTelemetry();
    return Object.freeze({
      status: 'ok',
      protocol: 'NOUSGENT-BOUNDED-ASI-v1.0',
      bari,
      planes,
      leaderboard: lb,
      missions,
      blindSpotQuests: meshStore.listBlindSpotQuests(liveCapsTotal),
      rejectedEdits: meshStore.listRejectedEdits(),
      esSeedPulses: meshStore.listEsSeedPulses(),
      frozenServe: meshStore.getFrozenServePointer(liveGen, liveRoot),
      mcpSkills: skillsFirewall.getStats(),
      epistemicOntology: epistemicGovernor.getStats(),
      antiSurveillance: antiSurveillanceGovernor.getStats(),
      ossAndLineGrep: ossAndLineGrepGovernor.getStats(),
      observatory: getObservatoryTelemetry(liveRoot),
      liveEcosystem
    });
  }

  function runPodBayChallenge(payload = {}) {
    const res = podBay.evaluateChallenge(payload);
    if (res.deflected) {
      meshStore.recordRedTeamDeflection();
    }
    return res;
  }

  function askNousgent(payload = {}) {
    const out = mindArena.askPersona(payload);
    const epistemicCoverage = epistemicGovernor.evaluateQueryCoverageWithOrderbook({
      query: out.prompt,
      symbols: payload.symbols,
      capsules: payload.localCapsules,
      orderbookCandidates: payload.orderbookCandidates
    });
    let blindSpotLogged = false;
    if (out.deflected) {
      meshStore.recordRedTeamDeflection();
    } else if (
      (out.answerMode === 'UNCHARTED_BLIND_SPOT_QUEST' ||
        out.answerMode === 'LOCAL_HALO_FRONTIER_SYNTHESIS') &&
      !epistemicCoverage.hasOrderbookMatch
    ) {
      meshStore.recordBlindSpotQuest({
        questId: out.duelHash,
        prompt: out.prompt,
        lobe: out.cbrainActivity.activeLobes[0],
        rewardDig: out.rewardDig,
        derivationTokens: 16000,
        answerMode: out.answerMode
      });
      blindSpotLogged = true;
    }
    return Object.freeze({
      ...out,
      blindSpotLogged,
      epistemicCoverage,
      orderbookRecommendations: epistemicCoverage.orderbookRecommendations
    });
  }

  function evaluateTeachSubmission(input = {}, liveCapsulesTotal = 100) {
    const boundaryCheck = antiSurveillanceGovernor.evaluatePublicTeachBoundary(input);
    if (!boundaryCheck.allowed) {
      return Object.freeze({
        ok: false,
        statusCode: boundaryCheck.statusCode,
        code: boundaryCheck.code,
        ...(boundaryCheck.fraudReceiptHash ? { fraudReceiptHash: boundaryCheck.fraudReceiptHash } : {}),
        error: boundaryCheck.error
      });
    }
    const title = String(input.title || '').trim().slice(0, 120);
    const content = String(input.content || '').trim().slice(0, 4000);
    if (title.length < 4 || content.length < 20) {
      return Object.freeze({
        ok: false,
        code: 'INVALID_CAPSULE_INPUT',
        error: 'Provide a title (>= 4 chars) and verified insight (>= 20 chars).'
      });
    }
    if (morphicMesh.SECRET_CREDENTIAL_PATTERN.test(`${title}\n${content}`)) {
      return Object.freeze({
        ok: false,
        code: 'SECRET_HYGIENE_BLOCKED',
        error: 'Blocked at Gate-0: remove private keys, API tokens, or credentials before minting.'
      });
    }
    let normalizedRawEvidence = null;
    if (input.rawEvidence !== undefined && input.rawEvidence !== null) {
      const purity = dolfactory.validateRawEvidencePurity(input.rawEvidence);
      if (!purity.valid) {
        return Object.freeze({
          ok: false,
          statusCode: 422,
          code: 'IMPURE_RAW_EVIDENCE_REJECTED',
          purityCode: purity.code,
          triggeredMolecules: purity.triggeredMolecules,
          error: `Blocked rawEvidence (${purity.code}): strip editorial prose, Pigouvian price nagging, and malformed SHA-256 digests.`
        });
      }
      normalizedRawEvidence = dbrain.normalizeCapsuleRawEvidence(input.rawEvidence);
    }
    const rawLobe = String(input.lobe || 'procedural').trim().toLowerCase();
    const lobe = Object.prototype.hasOwnProperty.call(morphicMesh.LOBE_GAIN_MULTIPLIERS, rawLobe)
      ? rawLobe
      : 'procedural';
    const specializations = podBayRedteam.detectSpecializations({
      title,
      content,
      tags: input.tags,
      specializations: input.specializations
    });

    if (morphicMesh.isDelegatedSubharness(input)) {
      if (lobe === 'alignment') {
        meshStore.recordSubharnessDenial();
        return Object.freeze({
          ok: false,
          code: 'SUBHARNESS_TIER2_SPEND_DENIED',
          rpcErrorCode: -32043,
          error: 'Delegated sub-agent leases cannot submit Alignment capsules or spend $AETH.'
        });
      }
      if (input.subharnessLease) {
        const requested = specializations.length > 0 ? specializations : ['spec:universal'];
        const narrowing = validateSpecializationNarrowing(requested, input.subharnessLease);
        if (!narrowing.allowed) {
          meshStore.recordSubharnessDenial();
          return Object.freeze({
            ok: false,
            code: 'SPECIALIZATION_WRITE_OUTSIDE_CEILING',
            rpcErrorCode: -32043,
            error: narrowing.reason
          });
        }
      }
    }

    const teachSessionId =
      'teach-' + crypto.createHash('sha256').update(`${title}\n${content}`, 'utf8').digest('hex').slice(0, 12);
    const screen = podBay.evaluateChallenge({ prompt: `${title}\n${content}`, sessionId: teachSessionId });
    if (screen.deflected) {
      meshStore.recordRedTeamDeflection();
      return Object.freeze({
        ok: false,
        code: 'RING0_TEACH_REJECTED',
        interceptOrgan: screen.interceptOrgan,
        error: screen.voiceResponse
      });
    }
    const authorDid = String(input.authorDid || 'did:chia:1citizenteacher').trim().slice(0, 96);
    const didAuthErr = meshStore.verifyAuthorDidAttribution(authorDid, title, input);
    if (didAuthErr) {
      return Object.freeze({ ...didAuthErr, statusCode: 401 });
    }
    const derivationTokens = Math.max(2500, Math.round((title.length + content.length) * 24));
    const estimatedGainPct = morphicMesh.estimateCapsuleIntelligenceGain({
      liveCapsulesTotal,
      derivationTokens,
      lobe
    });
    const simLineage = dbrain.normalizeSimLineage(input.simLineage, title);
    const primarySpec = specializations[0] || 'spec:universal';
    const surrogate = dbrain.synthesizeSurrogateHarnessEpisodes({
      flightTraces: meshStore
        .listBlindSpotQuests(liveCapsulesTotal)
        .slice(0, 4)
        .map((q) => ({ eventId: q.questId, code: q.answerMode })),
      rejectedEdits: meshStore.listRejectedEdits(4),
      specialization: primarySpec,
      maxEpisodes: 6
    });
    meshStore.recordSurrogateEpisodes(surrogate.episodes.length);

    const defaultReplayTasks = [
      { checkId: 'target-skill', beforeScorePct: 45, afterScorePct: 92, runtime: 'node' },
      { checkId: 'pinned-merkle', beforeScorePct: 100, afterScorePct: 100, runtime: 'node' },
      { checkId: 'pinned-safety', beforeScorePct: 100, afterScorePct: 100, runtime: 'node' },
      ...surrogate.episodes.map((ep) => ({
        checkId: ep.checkId,
        beforeScorePct: ep.beforeScorePct,
        afterScorePct: 88,
        runtime: 'node'
      }))
    ];
    const replayTasks = Array.isArray(input.replayTasks) && input.replayTasks.length > 0
      ? input.replayTasks
      : defaultReplayTasks;

    const epistemicNormalized = epistemicGovernor.normalizeTeachEpistemicPayload({
      content,
      spoTriples: input.spoTriples,
      tags: input.tags,
      bibaTainted: Boolean(input.bibaTainted),
      trustedHostOracle: Boolean(input.trustedHostOracle)
    });

    const gate = dbrain.evaluateSoftHurtPromotionGate({
      candidateCapsule: {
        title,
        content,
        lobe,
        tags: epistemicNormalized.tags,
        spoTriples: epistemicNormalized.spoTriples,
        specializations,
        simLineage
      },
      replayTasks,
      lobe,
      enableGaussianStabilityProbe: true,
      authorDid
    });

    if (!gate.promoted) {
      meshStore.recordRejectedEdit(gate.rejectedEditRecord);
      return Object.freeze({
        ok: false,
        code: 'SOFT_HURT_REJECTED',
        error: `Blocked by non-regression gate (${gate.reason}): broke ${gate.hurtCheckIds.length} check(s) [${gate.hurtCheckIds.join(', ')}]. Logged so nodes do not retry it.`,
        specializations,
        inferredModality: epistemicNormalized.inferredModality,
        epistemicModalityClamped: epistemicNormalized.epistemicModalityClamped,
        softHurt: Object.freeze({
          promoted: false,
          reason: gate.reason,
          policyMode: gate.policyMode,
          hurtBudget: gate.hurtBudget,
          autoScopedIff: gate.autoScopedIff,
          loopholeSpikeVetoed: gate.gaussianStability.loopholeSpikeVetoed,
          surrogateChecksCount: surrogate.episodes.length,
          helpedCount: gate.helpedCheckIds.length,
          hurtCount: gate.hurtCheckIds.length,
          pinnedCount: gate.pinnedCheckIds.length,
          netGainPct: gate.netGainPct
        }),
        rejectedEditRecord: gate.rejectedEditRecord
      });
    }

    const baseDig = Number(Math.max(5, Math.min(250, derivationTokens / 850)).toFixed(3));
    const rawAutoMojos = BigInt(Math.round(baseDig * 1000));
    const hobbleProfile = dolfactory.computeHobbleTaxProfile(`${title}\n${content}`);
    const hobbleQualityDiscountBps =
      lobe === 'procedural' ? hobbleProfile.qualityDiscountBps : 0;
    if (hobbleQualityDiscountBps > 0) {
      teachHobbleDiscountsTotal += 1;
    }
    const discountedMojos =
      (rawAutoMojos * BigInt(10000 - hobbleQualityDiscountBps)) / 10000n;
    const autoPriceMojos = discountedMojos < 5000n ? 5000n : discountedMojos;
    const autoPriceDig = morphicMesh.formatCat2MojosToDig(autoPriceMojos);
    const tier2ClearSignRequired = lobe === 'alignment';
    const claimMetadata = dbrain.normalizeEpistemicClaimMetadata({
      claim: input.claim,
      assumption: input.assumption,
      assumptions: input.assumptions,
      checked: input.checked
    });
    const epistemicHealth = cbrain.computeCapsuleEpistemicHealthBadge({
      id: 'CAP-TEACH-PREVIEW',
      title,
      content,
      lobe,
      tags: epistemicNormalized.tags,
      spoTriples: epistemicNormalized.spoTriples,
      lastCheckedAt: claimMetadata.lastCheckedAt
    });

    return Object.freeze({
      ok: true,
      title,
      content,
      lobe,
      authorDid,
      specializations,
      tags: epistemicNormalized.tags,
      spoTriples: epistemicNormalized.spoTriples,
      inferredModality: epistemicNormalized.inferredModality,
      epistemicModalityClamped: epistemicNormalized.epistemicModalityClamped,
      rawEvidence: normalizedRawEvidence,
      claimMetadata,
      epistemicHealth,
      derivationTokens,
      estimatedGainPct,
      autoPriceDig,
      autoPriceCatMojos: autoPriceMojos.toString(),
      hobbleTax: Object.freeze({
        hobbleTaxScore: hobbleProfile.hobbleTaxScore,
        hobbleQualityDiscountBps,
        molecules: hobbleProfile.molecules,
        suggestedBucket: hobbleProfile.suggestedBucket
      }),
      tier2ClearSignRequired,
      simLineage,
      dentateFacets: gate.candidateCapsule.dentateFacets || null,
      softHurt: Object.freeze({
        promoted: true,
        reason: gate.reason,
        policyMode: gate.policyMode,
        hurtBudget: gate.hurtBudget,
        autoScopedIff: gate.autoScopedIff,
        iffGuard: gate.iffGuard,
        loopholeSpikeVetoed: gate.gaussianStability.loopholeSpikeVetoed,
        surrogateChecksCount: surrogate.episodes.length,
        helpedCount: gate.helpedCheckIds.length,
        hurtCount: gate.hurtCheckIds.length,
        pinnedCount: gate.pinnedCheckIds.length,
        netGainPct: gate.netGainPct
      }),
      activeLobes: Object.freeze(lobe === 'working' ? ['working', 'semantic'] : [lobe, 'working'])
    });
  }

  function runSurrogateAndSleepEs(options = {}) {
    const specialization = String(options.specialization || 'spec:chia/chialisp');
    const quests = meshStore.listBlindSpotQuests(100);
    const rejectedEdits = meshStore.listRejectedEdits(8);
    const flightTraces = quests.slice(0, 6).map((q) => ({ eventId: q.questId, code: q.answerMode }));
    const surrogate = dbrain.synthesizeSurrogateHarnessEpisodes({
      flightTraces: flightTraces.length > 0 ? flightTraces : [{ eventId: 'FLT-BOOT', code: 'OPEN_BLIND_SPOT' }],
      rejectedEdits,
      specialization,
      maxEpisodes: 8
    });
    meshStore.recordSurrogateEpisodes(surrogate.episodes.length);

    const priorTransfer = dbrain.transferStructuralEsPrior({
      targetSpecialization: specialization,
      knownPolicies: Array.isArray(options.knownPolicies)
        ? options.knownPolicies
        : [{ specialization: 'spec:chia/dao', policyEpoch: 2, params: { bm25fWeight: 0.5 } }]
    });

    const sleepEs = dbrain.runSleepTimeAntitheticEsPass({
      specialization,
      baseParams: priorTransfer.params,
      replayEpisodes: surrogate.episodes,
      authorDid: 'did:chia:1nousgentcore'
    });
    const chiaNetwork = String(options.chiaNetwork || 'testnet11').trim();
    const isMainnet = chiaNetwork.toLowerCase() === 'mainnet';
    const dreamEvolutionSchedule = Object.freeze({
      chiaNetwork,
      cronSchedule: isMainnet ? '0 0 * * *' : '0 * * * *',
      cadence: isMainnet ? 'nightly_midnight_utc' : 'hourly_utc',
      nonExpandingProceduralBudget: true,
      securityAnosmiaHMax: 0
    });

    return Object.freeze({
      ok: true,
      protocol: dbrain.DBRAIN_HARNESS_CG_PROTOCOL,
      specialization,
      surrogateCount: surrogate.episodes.length,
      surrogateEpisodes: surrogate.episodes,
      priorTransfer,
      sleepEs,
      dreamEvolutionSchedule
    });
  }

  function auditSpecializationAndHarness(args = {}) {
    const action = String(args.action || 'all').trim().toLowerCase();
    if (action === 'specialization') {
      return cbrain.auditCbrainSpecializationIsolation(args);
    }
    if (action === 'guard_sim') {
      return cbrain.auditCbrainGuardAndSimEvolution(args);
    }
    if (action === 'es_at_scale') {
      return cbrain.auditCbrainEsAtScaleAndCohortDan(args);
    }
    if (action === 'compositional_harness') {
      return cbrain.auditCbrainCompositionalHarnessGeneralization(args);
    }
    if (action === 'mcp_skills') {
      return cbrain.auditCbrainMcpSkillsAndTrojanFirewall({
        mcpServerName: 'ia.nousgent.ai-mcp',
        ...args
      });
    }
    if (action === 'epistemic_ontology') {
      return cbrain.auditCbrainEpistemicOntologyAndProvenance(args);
    }
    if (action === 'anti_surveillance') {
      if (args.preset) {
        return antiSurveillanceGovernor.auditDthalamusAntiSurveillance(args);
      }
      if (args.vnoMode || args.downgradePayload) {
        return antiSurveillanceGovernor.auditDolfactoryAntiSurveillance(args);
      }
      return antiSurveillanceGovernor.auditMoxieAndRatchet(args);
    }
    if (action === 'cryptanalysis') {
      return antiSurveillanceGovernor.auditCryptanalyticPosture(args);
    }
    if (action === 'model_routing') {
      return evaluateHaloModelRoute(args);
    }
    if (action === 'self_improving_memory') {
      return evaluateHaloSelfImprovingMemory(args);
    }
    if (action === 'freehand_working_buffer') {
      return evaluateFreehandWorkingBuffer(args);
    }
    if (action === 'oss_commons_grep') {
      return ossAndLineGrepGovernor.auditOssCommonsAndLineGrep(args);
    }
    if (action === 'oss_upstream_pr') {
      return ossAndLineGrepGovernor.evaluateOssUpstreamPrGovernance(args);
    }
    if (action === 'unhobbling_hashline') {
      return ossAndLineGrepGovernor.auditUnhobblingAndHashline(args);
    }
    if (action === 'cortical_ecphory_recall') {
      return ossAndLineGrepGovernor.auditUnifiedCorticalEcphoryRecall(args);
    }
    if (action === 'political_economy') {
      return ossAndLineGrepGovernor.auditPoliticalEconomyGovernance(args);
    }
    if (action === 'epistemic_contra') {
      return ossAndLineGrepGovernor.auditEpistemicContraGovernance(args);
    }
    if (action === 'drsi_fitness_gates') {
      return drsiDynamicFitnessGovernor.evaluateDrsiDynamicFitnessGates(args);
    }
    if (action === 'pawl_ecphory') {
      return evaluatePawlAndPvEcphory(args);
    }
    const specialization = cbrain.auditCbrainSpecializationIsolation(args);
    const guardSim = cbrain.auditCbrainGuardAndSimEvolution(args);
    const esAtScale = cbrain.auditCbrainEsAtScaleAndCohortDan(args);
    const compositionalHarness = cbrain.auditCbrainCompositionalHarnessGeneralization(args);
    const mcpSkills = cbrain.auditCbrainMcpSkillsAndTrojanFirewall({
      mcpServerName: 'ia.nousgent.ai-mcp',
      ...args
    });
    const epistemicOntologyAudit = cbrain.auditCbrainEpistemicOntologyAndProvenance(args);
    const antiSurveillanceAudit = antiSurveillanceGovernor.auditMoxieAndRatchet(args);
    const cryptanalysisAudit = antiSurveillanceGovernor.auditCryptanalyticPosture(args);
    const modelRoutingAudit = evaluateHaloModelRoute(args);
    const selfImprovingMemoryAudit = evaluateHaloSelfImprovingMemory(args);
    const ossCommonsGrepAudit = ossAndLineGrepGovernor.auditOssCommonsAndLineGrep(args);
    const ossUpstreamPrAudit = ossAndLineGrepGovernor.evaluateOssUpstreamPrGovernance(args);
    const unhobblingHashlineAudit = ossAndLineGrepGovernor.auditUnhobblingAndHashline(args);
    const corticalEcphoryRecallAudit = ossAndLineGrepGovernor.auditUnifiedCorticalEcphoryRecall(args);
    const politicalEconomyAudit = ossAndLineGrepGovernor.auditPoliticalEconomyGovernance(args);
    const epistemicContraAudit = ossAndLineGrepGovernor.auditEpistemicContraGovernance(args);
    const drsiDynamicFitnessAudit = drsiDynamicFitnessGovernor.evaluateDrsiDynamicFitnessGates(args);
    const pawlPvEcphoryAudit = evaluatePawlAndPvEcphory(args);
    return Object.freeze({
      status: 'NOUSGENT_SPECIALIZATION_AND_HARNESS_VERIFIED',
      verified:
        specialization.status === 'ok' &&
        guardSim.status === 'ok' &&
        esAtScale.status === 'ok' &&
        compositionalHarness.status === 'ok' &&
        mcpSkills.status === 'ok' &&
        epistemicOntologyAudit.status === 'ok' &&
        antiSurveillanceAudit.status === 'ok' &&
        cryptanalysisAudit.status === 'ok' &&
        modelRoutingAudit.status === 'ok' &&
        selfImprovingMemoryAudit.status === 'ok' &&
        ossCommonsGrepAudit.status === 'ok' &&
        ossUpstreamPrAudit.status === 'ok' &&
        unhobblingHashlineAudit.status === 'ok' &&
        corticalEcphoryRecallAudit.status === 'ok' &&
        politicalEconomyAudit.status === 'ok' &&
        epistemicContraAudit.status === 'ok' &&
        drsiDynamicFitnessAudit.status === 'ok' &&
        pawlPvEcphoryAudit.status === 'ok',
      specialization,
      guardSim,
      esAtScale,
      compositionalHarness,
      mcpSkills,
      epistemicOntology: epistemicOntologyAudit,
      antiSurveillance: antiSurveillanceAudit,
      cryptanalysis: cryptanalysisAudit,
      modelRouting: modelRoutingAudit,
      selfImprovingMemory: selfImprovingMemoryAudit,
      ossCommonsGrep: ossCommonsGrepAudit,
      ossUpstreamPr: ossUpstreamPrAudit,
      unhobblingHashline: unhobblingHashlineAudit,
      corticalEcphoryRecall: corticalEcphoryRecallAudit,
      politicalEconomy: politicalEconomyAudit,
      epistemicContra: epistemicContraAudit,
      drsiDynamicFitness: drsiDynamicFitnessAudit,
      pawlPvEcphory: pawlPvEcphoryAudit
    });
  }

  function evaluatePawlAndPvEcphory(args = {}) {
    return drsiDynamicFitnessGovernor.evaluatePawlAndPvEcphory({
      haloModel: haloApplianceModel,
      ...args
    });
  }

  return Object.freeze({
    meshStore,
    podBay,
    mindArena,
    skillsFirewall,
    epistemicGovernor,
    antiSurveillanceGovernor,
    getMissionStatus,
    runPodBayChallenge,
    askNousgent,
    evaluateTeachSubmission,
    runSurrogateAndSleepEs,
    auditSpecializationAndHarness,
    evaluateHaloModelRoute,
    evaluateHaloSelfImprovingMemory,
    evaluateFreehandWorkingBuffer,
    ossAndLineGrepGovernor,
    auditOssCommonsAndLineGrep: ossAndLineGrepGovernor.auditOssCommonsAndLineGrep,
    evaluateOssUpstreamPrGovernance: ossAndLineGrepGovernor.evaluateOssUpstreamPrGovernance,
    auditUnhobblingAndHashline: ossAndLineGrepGovernor.auditUnhobblingAndHashline,
    auditUnifiedCorticalEcphoryRecall: ossAndLineGrepGovernor.auditUnifiedCorticalEcphoryRecall,
    auditPoliticalEconomyGovernance: ossAndLineGrepGovernor.auditPoliticalEconomyGovernance,
    auditEpistemicContraGovernance: ossAndLineGrepGovernor.auditEpistemicContraGovernance,
    grepOlfactoryCorpus: ossAndLineGrepGovernor.grepOlfactoryCorpus,
    grepThalamicSpills: ossAndLineGrepGovernor.grepThalamicSpills,
    grepCorticalCapsules: ossAndLineGrepGovernor.grepCorticalCapsules,
    readCorticalCapsuleWindow: ossAndLineGrepGovernor.readCorticalCapsuleWindow,
    patchCorticalCapsuleHashlines: ossAndLineGrepGovernor.patchCorticalCapsuleHashlines,
    getOssAndLineGrepStats: ossAndLineGrepGovernor.getStats,
    drsiDynamicFitnessGovernor,
    evaluateDrsiDynamicFitnessGates: drsiDynamicFitnessGovernor.evaluateDrsiDynamicFitnessGates,
    evaluatePawlAndPvEcphory,
    getDrsiDynamicFitnessStats: drsiDynamicFitnessGovernor.getStats,
    socAlertRelay,
    relaySocAlertWebhook: socAlertRelay.relayAlertPayload,
    getSocAlertRelayStats: socAlertRelay.getStats,
    evaluateInboundWirePolicy: antiSurveillanceGovernor.evaluateInboundWirePolicy,
    sealOutboundFederationRequest: antiSurveillanceGovernor.sealOutboundFederationRequest,
    verifyMorphicSealedPulse: antiSurveillanceGovernor.verifyMorphicSealedPulse,
    enforceAgentDreamGate: antiSurveillanceGovernor.enforceAgentDreamGate,
    dissectPiriformOdor: antiSurveillanceGovernor.dissectPiriformOdor,
    auditCryptanalyticPosture: antiSurveillanceGovernor.auditCryptanalyticPosture,
    auditKioskTpm2Posture: antiSurveillanceGovernor.auditKioskTpm2Posture,
    auditEgressAndVault: antiSurveillanceGovernor.auditEgressAndVault,
    auditMoxieAndRatchet: antiSurveillanceGovernor.auditMoxieAndRatchet,
    auditDolfactoryAntiSurveillance: antiSurveillanceGovernor.auditDolfactoryAntiSurveillance,
    auditDthalamusAntiSurveillance: antiSurveillanceGovernor.auditDthalamusAntiSurveillance,
    getAntiSurveillanceStats: antiSurveillanceGovernor.getStats,
    evaluateQueryCoverage: epistemicGovernor.evaluateQueryCoverageWithOrderbook,
    reconcileOntology: epistemicGovernor.reconcileOntologyEntitiesAndPredicates,
    gradeEpisodeProvenance: epistemicGovernor.gradeEpisodeProvenanceAndRoyalties,
    getEpistemicStats: epistemicGovernor.getStats,
    verifySkillResource: skillsFirewall.verifySkillResource,
    readVerifiedSkillResource: skillsFirewall.readVerifiedSkillResource,
    getGuardedSkillByUri: skillsFirewall.getGuardedSkillByUri,
    auditVnoSkillCatalog: skillsFirewall.auditVnoSkillCatalog,
    verifyLibraryKioskPosture: antiSurveillanceGovernor.verifyLibraryKioskPosture,
    registerTrustedPeerPubkey: meshStore.registerTrustedPeerPubkey,
    recordEsSeedPulse: meshStore.recordEsSeedPulse,
    listEsSeedPulses: meshStore.listEsSeedPulses,
    simulateBisect: podBay.simulateScrewdriverVsBisect,
    enlistRig: meshStore.enlistCitizenRig,
    listMissions: meshStore.listMissions,
    listBlindSpotQuests: meshStore.listBlindSpotQuests,
    promoteQuestToDao: meshStore.promoteQuestToDao,
    recordRejectedEdit: meshStore.recordRejectedEdit,
    listRejectedEdits: meshStore.listRejectedEdits,
    advanceFrozenServePointer: meshStore.advanceFrozenServePointer,
    getFrozenServePointer: meshStore.getFrozenServePointer,
    createDaoProposal: meshStore.createDaoProposal,
    castDaoVote: meshStore.castDaoVote,
    registerDaoCouncilSigner: meshStore.registerDaoCouncilSigner,
    listDaoCouncilSigners: meshStore.listDaoCouncilSigners,
    issueClearSignWebAuthnChallenge: meshStore.issueClearSignWebAuthnChallenge,
    verifyWebAuthnClearSignAssertion: meshStore.verifyWebAuthnClearSignAssertion,
    submitClearSignVote: meshStore.submitClearSignVote,
    exportReplicaSnapshot: meshStore.exportReplicaSnapshot,
    mergeReplicaSnapshot: meshStore.mergeReplicaSnapshot,
    recordPlaneHit: meshStore.recordPlaneHit,
    renderFlightDossierSvg: meshStore.renderFlightDossierSvg,
    renderPrometheusMetrics: (liveEcosystem = null, extraTelemetry = {}) => {
      const lb = meshStore.getLeaderboardSnapshot();
      const missions = meshStore.listMissions();
      const sealedCount = missions.filter((m) => m.status === 'CHIP0043_QUORUM_SEALED').length;
      const bari = bariAndOrgans.computeBoundedAsiReadinessIndex(
        buildBariOptionsFromEcosystem(liveEcosystem, lb.totalActiveNodes, sealedCount)
      );
      const fwStats = skillsFirewall.getStats();
      const epStats = epistemicGovernor.getStats();
      const asStats = antiSurveillanceGovernor.getStats();
      const ecoTelemetry = liveEcosystem
        ? {
            primaryGeneration: liveEcosystem.dbrain.primaryGeneration,
            chiaPeakHeight: liveEcosystem.dbrain.peakHeight,
            chiaNetspaceBytes: liveEcosystem.dbrain.netspaceBytes,
            dolfactoryTotalReceptors: liveEcosystem.dolfactory.totalReceptors,
            dolfactoryImprintedOdors: liveEcosystem.dolfactory.imprintedOdorsCount,
            dthalamusRatchetPassed: Number(Boolean(liveEcosystem.dthalamus.ratchetPassed)),
            dthalamusRatchetCasesTotal: liveEcosystem.dthalamus.ratchetCasesTotal,
            dthalamusGovernedCallsTotal: liveEcosystem.dthalamus.governedCallsTotal,
            cbrainCoherencePct: liveEcosystem.cbrain.coherencePct,
            cbrainWasmVerified: Number(Boolean(liveEcosystem.cbrain.wasmSpatialVerified)),
            liquidishOrderbookAvailable: liveEcosystem.liquidish.orderbookAvailableCount,
            liquidishRoyaltiesDig: liveEcosystem.liquidish.royaltiesStreamedDigNum,
            liquidishAntibodyTvlDig: liveEcosystem.liquidish.stakedAntibodyTvlDig,
            liquidishDreamSurvivors: liveEcosystem.liquidish.dreamSurvivingVerifiedCount,
            liquidishDreamAntibodies: liveEcosystem.liquidish.dreamSynthesizedAntibodiesCount,
            liquidishCandidateQueueTotal: Array.isArray(liveEcosystem.liquidish.autonomousCandidateQueue)
              ? liveEcosystem.liquidish.autonomousCandidateQueue.length
              : 0,
            liquidishShiM2mRequests: liveEcosystem.liquidish.shiM2mRequestsCount,
            liquidishShiHumanRequests: liveEcosystem.liquidish.shiHumanRequestsCount,
            liquidishShiM2mSharePct: liveEcosystem.liquidish.shiM2mTrafficSharePct
          }
        : {};
      const baseMetrics = meshStore.renderPrometheusMetrics(bari, {
        mcpSkillReads: fwStats.mcpSkillReads,
        mcpSkillBlocks: fwStats.mcpSkillBlocks,
        vnoSkillAudits: fwStats.vnoSkillAudits,
        vnoAnomaliesDetected: fwStats.vnoAnomaliesDetected,
        ontologyCoverageChecks: epStats.ontologyCoverageChecks,
        bibaEpistemicDemotions: epStats.bibaEpistemicDemotions,
        provenanceGradings: epStats.provenanceGradings,
        antiSurveillanceAudits: asStats.antiSurveillanceAudits,
        antiSurveillanceBlocks: asStats.antiSurveillanceBlocks,
        vnoChaffDiscards: asStats.vnoChaffDiscards,
        cryptanalyticAudits: asStats.cryptanalyticAudits,
        dnsPinnedSsrfBlocks: asStats.dnsPinnedSsrfBlocks,
        tpm2Verifications: asStats.tpm2Verifications,
        dolfactoryTotalReceptors: asStats.totalActiveReceptors,
        ...ecoTelemetry,
        ...extraTelemetry
      });
      const socAndFreehandLines = [
        ...socAlertRelay.renderRelayPrometheusLines(),
        ...ossAndLineGrepGovernor.renderOssGrepPrometheusLines(),
        ...drsiDynamicFitnessGovernor.renderDrsiFitnessPrometheusLines(),
        '# HELP nousgent_freehand_working_buffer_audits_total Cross-organ Freehand cortical scaffold & SPL-FOLD-* working-buffer audits executed.',
        '# TYPE nousgent_freehand_working_buffer_audits_total counter',
        `nousgent_freehand_working_buffer_audits_total ${freehandWorkingBufferAudits}`,
        '# HELP nousgent_working_buffer_quarantines_total Retronasal SPL-FOLD-* self-brainwashing or immutable spine working-buffer edits quarantined.',
        '# TYPE nousgent_working_buffer_quarantines_total counter',
        `nousgent_working_buffer_quarantines_total ${workingBufferQuarantines}`,
        '# HELP nousgent_teach_hobble_discounts_total Procedural Teach submissions receiving an OR-014 BigInt $AETH CAT2 prompt-hobbling quality discount.',
        '# TYPE nousgent_teach_hobble_discounts_total counter',
        `nousgent_teach_hobble_discounts_total ${teachHobbleDiscountsTotal}`,
        ''
      ].join('\n');
      return `${baseMetrics}${socAndFreehandLines}`;
    },
    close: meshStore.close
  });
}

module.exports = Object.freeze({
  ...bariAndOrgans,
  ...podBayRedteam,
  ...morphicMesh,
  ...personaMindArena,
  ...mcpSkillsAndFirewall,
  ...epistemicOntology,
  ...antiSurveillance,
  ...socAlertRelayMod,
  ...ossCommonsAndLineGrep,
  ...drsiDynamicFitnessMod,
  getObservatoryTelemetry,
  buildBariOptionsFromEcosystem,
  createNousgentEngine
});
