'use strict';

const dbrain = require('../../packages/dbrain/lib/dbrain-core.js');
const dthalamus = require('../../packages/dthalamus/lib/dthalamus-core.js');
const dolfactory = require('../../packages/dolfactory/lib/dolfactory-core.js');
const cbrain = require('../../packages/cbrain/lib/cbrain-core.js');

const NOUSGENT_OSS_GREP_PROTOCOL = 'NOUSGENT-OSS-GREP-AND-AUTOPR-v1.29.0';
const NOUSGENT_UNHOBBLE_HASHLINE_PROTOCOL = 'NOUSGENT-UNHOBBLE-HASHLINE-v1.30.0';
const NOUSGENT_POLITICAL_EPISTEMIC_PROTOCOL = 'NOUSGENT-POLITICAL-EPISTEMIC-v1.31.0';

const DEFAULT_THALAMIC_SPILL_FIXTURES = Object.freeze([
  Object.freeze({
    id: 'SPL-NOUSGENT-001',
    kind: 'spill',
    text: [
      'step 1: verify Chia CAT2 10^3 mojos invariant',
      'step 2: curry dao_escrow Claimable Maintainer Vault puzzle hash',
      'step 3: confirm 100% sticky Citation-DAG royalty manifest'
    ].join('\n')
  }),
  Object.freeze({
    id: 'SPL-FOLD-NOUSGENT-002',
    kind: 'folded_turn',
    text: [
      '[SPL-FOLD] Ring-0 Freehand working-buffer fold summary',
      'retained capsule citation: CAP-OSS-OBRA-F827CE1CE2CC (REFERENCED)',
      'outbound PR policy: STAGED_CLEAR_SIGN (-32044 ur:chia-clear-sign/v1)'
    ].join('\n'),
    bibaTainted: false,
    citedCapsuleIds: Object.freeze(['CAP-OSS-OBRA-F827CE1CE2CC'])
  })
]);

function buildDefaultCorticalSeedCapsules() {
  const mitImport = dbrain.compileOssSkillRepositoryImport({
    repo: 'obra/superpowers',
    commitSha: '9c9560a870fd490b0e1a847f2c8401a50e2d931d',
    spdxLicense: 'MIT',
    files: [
      {
        filePath: 'skills/systematic-debugging/SKILL.md',
        content: [
          '---',
          'name: systematic-debugging',
          'description: Root-cause debugging workflow',
          '---',
          '# Systematic Debugging',
          'Reproduce the failure deterministically before editing production code.',
          'Verify dao_escrow CAT2 1000-mojo scaling with unit assertions.'
        ].join('\n'),
        lobe: 'procedural'
      }
    ]
  });
  const shareAlikeImport = dbrain.compileOssSkillRepositoryImport({
    repo: 'creativecommons/cc-skills-reference',
    commitSha: '11223344556677889900aabbccddeeff00112233',
    spdxLicense: 'CC-BY-SA-4.0',
    files: [
      {
        filePath: 'skills/sharealike-attribution/SKILL.md',
        content: [
          '---',
          'name: sharealike-attribution',
          'description: ShareAlike attribution and reciprocity guide',
          '---',
          '# ShareAlike Commons',
          'Preserve CC-BY-SA-4.0 attribution and reciprocity under OPEN_SHAREALIKE_COMMONS.'
        ].join('\n'),
        lobe: 'semantic'
      }
    ]
  });
  return Object.freeze([...mitImport.mintedCapsules, ...shareAlikeImport.mintedCapsules]);
}

function createNousgentOssAndLineGrepGovernor(options = {}) {
  const olfEngine = dolfactory.createOlfactoryBulbEngine({
    loadCollectiveHomeostasis: true,
    loadCompositionalHarness: true,
    loadMcpSkillsGuard: true,
    loadAntiSurveillanceGuard: true,
    loadUnhobblingGuard: true,
    loadPoliticalEconomyGuard: true,
    loadEpistemicContraGuard: true
  });
  const approvalQueue = dthalamus.createClearSignApprovalQueue(
    Array.isArray(options.trustedApproverPubkeys)
      ? { trustedApproverPubkeys: options.trustedApproverPubkeys }
      : {}
  );
  const seedCapsules = buildDefaultCorticalSeedCapsules();

  let ossGrepAuditsTotal = 0;
  let ossUpstreamPrEvaluationsTotal = 0;
  let ossUpstreamPrHoldsTotal = 0;
  let ossUpstreamPrBlocksTotal = 0;
  let unhobblingAuditsTotal = 0;
  let corticalEcphoryAuditsTotal = 0;
  let politicalEconomyAuditsTotal = 0;
  let epistemicContraAuditsTotal = 0;
  let olfactoryGrepsTotal = 0;
  let thalamicGrepsTotal = 0;
  let corticalGrepsTotal = 0;
  let corticalReadsTotal = 0;
  let hashlinePatchesAppliedTotal = 0;
  let hashlinePatchesConflictTotal = 0;

  function grepOlfactoryCorpus(queryOpts = {}) {
    olfactoryGrepsTotal += 1;
    const pattern = queryOpts.pattern !== undefined ? queryOpts.pattern : 'spec:mcp';
    return olfEngine.grep({
      ...queryOpts,
      pattern
    });
  }

  function grepThalamicSpills(spillsInput, queryOpts = {}) {
    thalamicGrepsTotal += 1;
    const docs =
      Array.isArray(spillsInput) && spillsInput.length > 0
        ? spillsInput
        : DEFAULT_THALAMIC_SPILL_FIXTURES;
    const pattern = queryOpts.pattern !== undefined ? queryOpts.pattern : 'dao_escrow';
    return dthalamus.grepObservationSpills(docs, {
      ...queryOpts,
      pattern
    });
  }

  function grepCorticalCapsules(capsulesInput, queryOpts = {}) {
    corticalGrepsTotal += 1;
    const pool =
      Array.isArray(capsulesInput) && capsulesInput.length > 0 ? capsulesInput : seedCapsules;
    const pattern = queryOpts.pattern !== undefined ? queryOpts.pattern : 'dao_escrow';
    return dbrain.grepBrainCapsules(pool, {
      ...queryOpts,
      pattern
    });
  }

  function readCorticalCapsuleWindow(capsulesInput, readOpts = {}) {
    corticalReadsTotal += 1;
    const pool =
      Array.isArray(capsulesInput) && capsulesInput.length > 0 ? capsulesInput : seedCapsules;
    const defaultTarget = `${pool[0].id}:1-7`;
    const hasExplicitTarget = Boolean(
      String(readOpts.target || readOpts.capsuleId || '').trim() || readOpts.requireExplicitTarget
    );
    return dbrain.readBrainCapsuleLines(pool, {
      ...readOpts,
      ...(hasExplicitTarget ? {} : { target: defaultTarget })
    });
  }

  function patchCorticalCapsuleHashlines(capsuleOrPool, edits = [], patchOpts = {}) {
    let targetCapsule = null;
    if (capsuleOrPool && typeof capsuleOrPool === 'object' && !Array.isArray(capsuleOrPool)) {
      targetCapsule = capsuleOrPool;
    } else {
      const pool =
        Array.isArray(capsuleOrPool) && capsuleOrPool.length > 0 ? capsuleOrPool : seedCapsules;
      const requestedId = String(patchOpts.capsuleId || '').trim();
      targetCapsule = requestedId
        ? pool.find((c) => c && c.id === requestedId) || null
        : pool[0];
    }

    if (!targetCapsule) {
      return Object.freeze({
        ok: false,
        code: 'CAPSULE_NOT_FOUND',
        error: `Capsule "${patchOpts.capsuleId || ''}" not found.`
      });
    }

    const patchRes = dbrain.patchBrainCapsuleHashlines(targetCapsule, edits, {
      tier: patchOpts.tier || 'auto'
    });
    if (patchRes.ok) {
      hashlinePatchesAppliedTotal += 1;
    } else if (patchRes.code === 'HASHLINE_CONFLICT') {
      hashlinePatchesConflictTotal += 1;
    }
    return patchRes;
  }

  function auditUnhobblingAndHashline(args = {}) {
    unhobblingAuditsTotal += 1;
    const cbrainAudit = cbrain.auditCbrainUnhobblingAndHashlinePosture(args);
    const selfRemediatingHint = dthalamus.buildSelfRemediatingErrorHint(
      String(args.errorCode || 'CHECKLIST_LOCK_REQUIRED_BEFORE_WRITE')
    );
    const baseMojos = 25000n;
    const discountBps = cbrainAudit.olfactoryHobbleAndChurn.qualityDiscountBps;
    const discountedMojos = (baseMojos * BigInt(10000 - discountBps)) / 10000n;

    return Object.freeze({
      ...cbrainAudit,
      nousgentProtocol: NOUSGENT_UNHOBBLE_HASHLINE_PROTOCOL,
      selfRemediatingHint,
      liquidishCat2HobblePricing: Object.freeze({
        baseCat2Mojos: baseMojos.toString(),
        hobbleQualityDiscountBps: discountBps,
        discountedCat2Mojos: discountedMojos.toString(),
        semanticLobeDiscountBps: 0
      })
    });
  }

  function auditUnifiedCorticalEcphoryRecall(args = {}) {
    corticalEcphoryAuditsTotal += 1;
    const projection = String(args.projection || 'compact').trim().toLowerCase();
    const corticalAudit = cbrain.auditCbrainCorticalRecall(args);
    const rankedMemories = corticalAudit.corticalRecall.rankedMemories;
    const topRanked = rankedMemories[0];
    const evidenceOnlyMemories =
      projection === 'evidence_only'
        ? Object.freeze(rankedMemories.map((m) => dbrain.projectCapsuleEvidenceOnly(m)))
        : null;
    const epistemicHealthBadge = cbrain.computeCapsuleEpistemicHealthBadge(topRanked);

    return Object.freeze({
      status: 'ok',
      nousgentProtocol: NOUSGENT_POLITICAL_EPISTEMIC_PROTOCOL,
      projection,
      cbrainStatus: corticalAudit.status,
      cbrainAuditStatus: corticalAudit.cbrainAuditStatus,
      ecphoryProtocol: dbrain.DBRAIN_ECPHORIC_PROTOCOL,
      neurocallRetired: true,
      ecphoricTopMemory: topRanked.ecphoricInfo,
      epistemicHealthBadge,
      evidenceOnlyMemories,
      gabaSuppressedCount: corticalAudit.corticalRecall.gabaSuppressedCount,
      inheritedAlignmentIds: corticalAudit.corticalRecall.inheritedAlignmentIds,
      corticalAudit
    });
  }

  function auditPoliticalEconomyGovernance(args = {}) {
    politicalEconomyAuditsTotal += 1;
    const cbrainAudit = cbrain.auditObservatoryPoliticalEconomy(args);
    const rawEvidenceCheck = args.rawEvidence
      ? dolfactory.validateRawEvidencePurity(args.rawEvidence)
      : null;
    const sampleEvidenceOnlyCapsule = dbrain.projectCapsuleEvidenceOnly(seedCapsules[0]);

    return Object.freeze({
      ...cbrainAudit,
      nousgentProtocol: NOUSGENT_POLITICAL_EPISTEMIC_PROTOCOL,
      rawEvidenceCheck,
      sampleEvidenceOnlyCapsule
    });
  }

  function auditEpistemicContraGovernance(args = {}) {
    epistemicContraAuditsTotal += 1;
    const cbrainAudit = cbrain.auditObservatoryEpistemicContra(args);
    const verbatimQuoteCheck = args.verbatimQuote
      ? dolfactory.validateVerbatimContraQuotePurity(args.verbatimQuote)
      : null;
    const targetCapsule = args.capsule || seedCapsules[0];
    const sampleCapsuleBadge = cbrain.computeCapsuleEpistemicHealthBadge(targetCapsule);

    return Object.freeze({
      ...cbrainAudit,
      nousgentProtocol: NOUSGENT_POLITICAL_EPISTEMIC_PROTOCOL,
      verbatimQuoteCheck,
      sampleCapsuleBadge
    });
  }

  function auditOssCommonsAndLineGrep(args = {}) {
    ossGrepAuditsTotal += 1;
    const cbrainAudit = cbrain.auditCbrainOssCommonsAndLineAddressedGrep(args);
    const olfactoryPattern = String(args.olfactoryPattern || 'spec:mcp');
    const fixedStrings = args.fixedStrings !== false;
    const k = Number(args.k || 5);
    const olfactoryGrep = olfEngine.grep({
      pattern: olfactoryPattern,
      fixedStrings,
      hashline: Boolean(args.hashline)
    });
    const trials = Array.isArray(args.trials) ? args.trials : [true, true, true, true, true];
    const thymicPassHatK = dolfactory.evaluateOlfactoryPromotionPassHatK({
      trials,
      k
    });

    const shareAlikeCapsule = seedCapsules[1];
    const grepWithShareAlike = dbrain.grepBrainCapsules(seedCapsules, {
      pattern: 'OPEN_SHAREALIKE_COMMONS',
      fixedStrings: true,
      excludeShareAlike: false
    });
    const grepExcludingShareAlike = dbrain.grepBrainCapsules(seedCapsules, {
      pattern: 'OPEN_SHAREALIKE_COMMONS',
      fixedStrings: true,
      excludeShareAlike: true
    });

    return Object.freeze({
      ...cbrainAudit,
      nousgentProtocol: NOUSGENT_OSS_GREP_PROTOCOL,
      olfactoryLineGrepAndPassHatK: Object.freeze({
        protocol: dolfactory.DOLFACTORY_GREP_PROTOCOL,
        passHatKProtocol: dolfactory.DOLFACTORY_PASS_HAT_K_PROTOCOL,
        domainOdorRulesCount: dolfactory.DOMAIN_ODOR_RULES.length,
        totalReceptorsLoaded: olfEngine.registry.getStats().totalReceptors,
        grepOk: olfactoryGrep.ok,
        matchedIds: olfactoryGrep.matchedIds,
        totalMatches: olfactoryGrep.totalMatches,
        passAtK: thymicPassHatK.passAtK,
        passHatK: thymicPassHatK.passHatK,
        safeToPromote: thymicPassHatK.safeToPromote,
        gateVerdict: thymicPassHatK.gateVerdict
      }),
      shareAlikeCommonsIsolation: Object.freeze({
        shareAlikeSpdxLicenses: dbrain.SHAREALIKE_SPDX_LICENSES,
        capsuleIsShareAlike: dbrain.isShareAlikeCommonsCapsule(shareAlikeCapsule),
        licenseTier: shareAlikeCapsule.licenseTier,
        includedMatches: grepWithShareAlike.totalMatches,
        excludedMatches: grepExcludingShareAlike.totalMatches
      })
    });
  }

  function evaluateOssUpstreamPrGovernance(args = {}) {
    ossUpstreamPrEvaluationsTotal += 1;
    const preset = String(args.preset || 'staged_clear_sign').trim().toLowerCase();
    const repo = String(args.repo || 'obra/superpowers');
    const spdxLicense = String(args.spdxLicense || 'MIT');
    const baseCapsule = seedCapsules[0];

    const shareAlikeFloor = dbrain.resolveEffectiveRepoPrGovernance({
      repo: 'creativecommons/cc-skills-reference',
      spdxLicense: 'CC-BY-SA-4.0',
      policy: { globalDefaultMode: 'LOCAL_ONLY_DISABLED' }
    });

    const baseRaw = baseCapsule.upstreamProvenance.rawMarkdown;
    const cleanImprovedMarkdown = `${baseRaw}\nConfirm Ring-0 sensorVerified === true and exitCode === 0 before closing.`;
    const leakyImprovedMarkdown = `${baseRaw}\nDebug host /Users/alice/.ssh/id_ed25519 against 192.168.1.42.`;

    const policyOverrides = args.policy || {};
    const policy =
      preset === 'autonomous_threshold'
        ? {
            globalDefaultMode: 'AUTONOMOUS_THRESHOLD',
            minDanZScore: 1.5,
            minEpisodeCount: 5,
            maxChangedLines: 80,
            ...policyOverrides
          }
        : {
            globalDefaultMode: 'STAGED_CLEAR_SIGN',
            ...policyOverrides
          };

    const danEvidence = args.danEvidence || {
      zScore: preset === 'autonomous_threshold' ? 2.4 : 1.9,
      episodeCount: preset === 'autonomous_threshold' ? 8 : 6,
      trustedHostOracle: true,
      bibaTainted: false
    };

    const targetCapsule =
      repo === 'obra/superpowers' && spdxLicense === 'MIT'
        ? baseCapsule
        : dbrain.compileOssSkillRepositoryImport({
            repo,
            commitSha: '9c9560a870fd490b0e1a847f2c8401a50e2d931d',
            spdxLicense,
            files: [
              {
                filePath: 'skills/systematic-debugging/SKILL.md',
                content: baseRaw,
                lobe: 'procedural'
              }
            ]
          }).mintedCapsules[0];

    const synthesis = dbrain.synthesizeOssUpstreamPrCandidate({
      baseCapsule: targetCapsule,
      improvedMarkdown:
        preset === 'outbound_dlp_block'
          ? leakyImprovedMarkdown
          : String(args.improvedMarkdown || cleanImprovedMarkdown),
      improvementSummary: String(
        args.improvementSummary ||
          'Add deterministic Ring-0 exit-code verification step to systematic-debugging.'
      ),
      failureSymptomFixed: 'Prevented premature fix claims without verified exitCode === 0.',
      danEvidence,
      policy,
      retronasalSniffer: (rawText) => {
        const res = olfEngine.sniff(rawText, {
          plane: 'retronasal_egress',
          sessionId: 'nousgent-oss-pr-dlp'
        });
        return { allowed: res.allowed, triggeredRules: res.molecules };
      }
    });

    let clearSignReceipt = args.clearSignReceipt || null;
    let trustedApproverPubkeys = Array.isArray(args.trustedApproverPubkeys)
      ? args.trustedApproverPubkeys
      : [];

    if (preset === 'clear_signed_approved' && synthesis.candidate) {
      const signed = dthalamus.signTier2ApprovalDecision({
        requestId: synthesis.candidate.candidateId,
        decision: 'APPROVE',
        actionDigest: synthesis.candidate.actionDigest,
        approverDid: 'did:chia:1nousgentguardian',
        signerSeed: 'nousgent-oss-pr-approver-seed-v129'
      });
      clearSignReceipt = signed;
      trustedApproverPubkeys = [signed.ed25519PublicKeyHex];
    }

    const gateCandidate =
      synthesis.candidate ||
      Object.freeze({
        candidateId: 'OSS-PR-DLP-BLOCKED',
        repoSlug: targetCapsule.upstreamProvenance.repo,
        actionDigest: '0x00',
        dlpVerdict: Object.freeze({
          clean: false,
          findings: synthesis.findings || []
        })
      });

    const ring0Gate = dthalamus.evaluateOssUpstreamPrGate({
      candidate: gateCandidate,
      policy,
      clearSignReceipt,
      trustedApproverPubkeys,
      approvalQueue
    });

    if (ring0Gate.code === -32044) {
      ossUpstreamPrHoldsTotal += 1;
    } else if (ring0Gate.code === -32043) {
      ossUpstreamPrBlocksTotal += 1;
    }

    return Object.freeze({
      status: 'ok',
      protocol: dbrain.OSS_UPSTREAM_PR_PROTOCOL,
      nousgentProtocol: NOUSGENT_OSS_GREP_PROTOCOL,
      preset,
      synthesisStatus: synthesis.status,
      requiresClearSign: ring0Gate.code === -32044,
      ring0Gate,
      candidate: synthesis.candidate
        ? Object.freeze({
            candidateId: synthesis.candidate.candidateId,
            canonicalRepo: synthesis.candidate.canonicalRepo,
            filePath: synthesis.candidate.filePath,
            spdxLicense: synthesis.candidate.spdxLicense,
            shareAlikeFloorApplied: synthesis.candidate.shareAlikeFloorApplied,
            changedLines: synthesis.candidate.changedLines,
            governanceMode: synthesis.candidate.governanceMode,
            governanceSource: synthesis.candidate.governanceSource,
            dispatchState: synthesis.candidate.dispatchState,
            actionDigest: synthesis.candidate.actionDigest,
            clearSignUr: ring0Gate.clearSignUr || synthesis.candidate.clearSignUr
          })
        : null,
      dlpFindings: synthesis.findings || [],
      shareAlikeReciprocityFloor: Object.freeze({
        canonicalRepo: shareAlikeFloor.canonicalRepo,
        effectiveMode: shareAlikeFloor.effectiveMode,
        source: shareAlikeFloor.source,
        shareAlikeFloorApplied: shareAlikeFloor.shareAlikeFloorApplied
      })
    });
  }

  function getStats() {
    return Object.freeze({
      protocol: NOUSGENT_POLITICAL_EPISTEMIC_PROTOCOL,
      unhobbleProtocol: NOUSGENT_UNHOBBLE_HASHLINE_PROTOCOL,
      ossGrepProtocol: NOUSGENT_OSS_GREP_PROTOCOL,
      totalActiveReceptors: olfEngine.registry.getStats().totalReceptors,
      domainOdorRulesCount: dolfactory.DOMAIN_ODOR_RULES.length,
      shareAlikeLicensesCount: dbrain.SHAREALIKE_SPDX_LICENSES.length,
      ossGrepAuditsTotal,
      ossUpstreamPrEvaluationsTotal,
      ossUpstreamPrHoldsTotal,
      ossUpstreamPrBlocksTotal,
      unhobblingAuditsTotal,
      corticalEcphoryAuditsTotal,
      politicalEconomyAuditsTotal,
      epistemicContraAuditsTotal,
      olfactoryGrepsTotal,
      thalamicGrepsTotal,
      corticalGrepsTotal,
      corticalReadsTotal,
      hashlinePatchesAppliedTotal,
      hashlinePatchesConflictTotal
    });
  }

  function renderOssGrepPrometheusLines() {
    return [
      '# HELP nousgent_oss_grep_audits_total 4-organ OSS Skills Commons, ShareAlike & line-addressed grep audits executed.',
      '# TYPE nousgent_oss_grep_audits_total counter',
      `nousgent_oss_grep_audits_total ${ossGrepAuditsTotal}`,
      '# HELP nousgent_oss_upstream_pr_evaluations_total Ring-0 bi-directional OSS upstream PR governance evaluations executed.',
      '# TYPE nousgent_oss_upstream_pr_evaluations_total counter',
      `nousgent_oss_upstream_pr_evaluations_total ${ossUpstreamPrEvaluationsTotal}`,
      '# HELP nousgent_oss_upstream_pr_holds_total Outbound OSS skill PRs held at Ring-0 (-32044) awaiting human Clear-Signing.',
      '# TYPE nousgent_oss_upstream_pr_holds_total counter',
      `nousgent_oss_upstream_pr_holds_total ${ossUpstreamPrHoldsTotal}`,
      '# HELP nousgent_oss_upstream_pr_blocks_total Outbound OSS skill PRs blocked fail-closed (-32043) by retronasal DLP or policy.',
      '# TYPE nousgent_oss_upstream_pr_blocks_total counter',
      `nousgent_oss_upstream_pr_blocks_total ${ossUpstreamPrBlocksTotal}`,
      '# HELP nousgent_unhobbling_hashline_audits_total 3-organ harness unhobbling (OR-014 + doctor --unhobble), hashline & Prose-to-Gate audits executed.',
      '# TYPE nousgent_unhobbling_hashline_audits_total counter',
      `nousgent_unhobbling_hashline_audits_total ${unhobblingAuditsTotal}`,
      '# HELP nousgent_cortical_ecphory_audits_total Unified 7-mechanism cortical & Tulvingian synergistic ecphory recall audits executed.',
      '# TYPE nousgent_cortical_ecphory_audits_total counter',
      `nousgent_cortical_ecphory_audits_total ${corticalEcphoryAuditsTotal}`,
      '# HELP nousgent_political_economy_audits_total 5-organ CEREBREAL-POLITICAL-ECONOMY-v1.0 collective-action governance audits executed.',
      '# TYPE nousgent_political_economy_audits_total counter',
      `nousgent_political_economy_audits_total ${politicalEconomyAuditsTotal}`,
      '# HELP nousgent_epistemic_contra_audits_total 5-organ CEREBREAL-EPISTEMIC-CONTRA-v1.0 contradiction, STALE, OR-016 & sticky fold spine audits executed.',
      '# TYPE nousgent_epistemic_contra_audits_total counter',
      `nousgent_epistemic_contra_audits_total ${epistemicContraAuditsTotal}`,
      '# HELP nousgent_hashline_patches_total Can Boluk 3-hex SHA-256 hashline surgical capsule patches partitioned by outcome.',
      '# TYPE nousgent_hashline_patches_total counter',
      `nousgent_hashline_patches_total{outcome="applied"} ${hashlinePatchesAppliedTotal}`,
      `nousgent_hashline_patches_total{outcome="conflict"} ${hashlinePatchesConflictTotal}`,
      '# HELP nousgent_line_addressed_greps_total ReDoS-safe line-addressed grep/read operations partitioned by organ.',
      '# TYPE nousgent_line_addressed_greps_total counter',
      `nousgent_line_addressed_greps_total{organ="dolfactory"} ${olfactoryGrepsTotal}`,
      `nousgent_line_addressed_greps_total{organ="dthalamus"} ${thalamicGrepsTotal}`,
      `nousgent_line_addressed_greps_total{organ="dbrain_grep"} ${corticalGrepsTotal}`,
      `nousgent_line_addressed_greps_total{organ="dbrain_read"} ${corticalReadsTotal}`
    ];
  }

  return Object.freeze({
    auditOssCommonsAndLineGrep,
    evaluateOssUpstreamPrGovernance,
    auditUnhobblingAndHashline,
    auditUnifiedCorticalEcphoryRecall,
    auditPoliticalEconomyGovernance,
    auditEpistemicContraGovernance,
    grepOlfactoryCorpus,
    grepThalamicSpills,
    grepCorticalCapsules,
    readCorticalCapsuleWindow,
    patchCorticalCapsuleHashlines,
    getStats,
    renderOssGrepPrometheusLines
  });
}

module.exports = Object.freeze({
  NOUSGENT_OSS_GREP_PROTOCOL,
  NOUSGENT_UNHOBBLE_HASHLINE_PROTOCOL,
  NOUSGENT_POLITICAL_EPISTEMIC_PROTOCOL,
  DEFAULT_THALAMIC_SPILL_FIXTURES,
  createNousgentOssAndLineGrepGovernor
});
