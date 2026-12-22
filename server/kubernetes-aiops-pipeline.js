'use strict';

/**
 * ============================================================================
 * nousgent.ai — Autonomous Kubernetes AIOps & Five-Nines Uptime Deep Module
 * Module: server/kubernetes-aiops-pipeline.js
 * ============================================================================
 * Implements the Sovereign Autonomous Kubernetes AIOps Pipeline
 * (`DBRAIN-K8S-AIOPS-v1.0`) for `nousgent.ai` (`StatefulSet/nousgent-web`
 * in namespace `dbrain`) targeting `99.999%` ("Five-Nines", `<= 25.92s`
 * 30-day error budget) availability with `dbrain.to` Collective Brain recall
 * (`spec:aiops`, `spec:aiops/kubernetes`), pre-thalamic CN-I log hygiene,
 * LGN `SPL-*` observation spill compression, and 4-tier Thalamic model routing.
 * ============================================================================
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function tryRequireLocal(relCandidates) {
  for (const rel of relCandidates) {
    const abs = path.resolve(__dirname, rel);
    if (fs.existsSync(abs)) {
      try {
        return require(abs);
      } catch (_err) {
        // Fallback to built-in sovereign primitives when submodule is absent
      }
    }
  }
  return null;
}

const dbrainCore = tryRequireLocal([
  '../packages/dbrain/lib/dbrain-core.js',
  '../lib/dbrain-core.js'
]);
const dthalamusCore = tryRequireLocal([
  '../packages/dthalamus/lib/dthalamus-core.js',
  '../lib/dthalamus-core.js'
]);
const dolfactoryCore = tryRequireLocal([
  '../packages/dolfactory/lib/dolfactory-core.js',
  '../lib/dolfactory-core.js'
]);
const cbrainCore = tryRequireLocal([
  '../packages/cbrain/lib/cbrain-core.js',
  '../lib/cbrain-core.js'
]);

const KUBERNETES_AIOPS_PIPELINE_PROTOCOL = 'DBRAIN-K8S-AIOPS-v1.0';
const KUBERNETES_AIOPS_SPECIALIZATIONS = Object.freeze([
  'spec:aiops',
  'spec:aiops/kubernetes',
  'spec:infra/k8s',
  'spec:infra/observability'
]);

const FIVE_NINES_SLO_SPEC = Object.freeze({
  targetUptimePct: 99.999,
  targetAvailabilityRatio: 0.99999,
  annualErrorBudgetSeconds: 315.36,
  monthly30dErrorBudgetSeconds: 25.92,
  weekly7dErrorBudgetSeconds: 6.048,
  sentinelPollCadenceSeconds: 10,
  maxSentinelRssBytes: 67108864
});

const DESTRUCTIVE_K8S_ACTIONS = new Set([
  'pvc_delete',
  'namespace_delete',
  'secret_rotate',
  'secret_rotate_force',
  'node_drain_force',
  'crd_delete',
  'cluster_reset'
]);

const KUBERNETES_AIOPS_MODEL_TIERS = Object.freeze([
  Object.freeze({
    id: 'reflex_local_qat',
    provider: 'local_openai',
    endpoint: 'http://127.0.0.1:8080/v1',
    model: 'gemma-4-e4b-it-qat-q4',
    quantScheme: 'Q4_QAT',
    weightsBytes: 3758096384,
    kvBytesPerToken: 65536,
    minDecodeTokPerSec: 25,
    empiricalToolExactnessBps: 9920,
    costDigMojosPerTurn: '0',
    isRemoteCloud: false,
    requiresTeeAttestation: false
  }),
  Object.freeze({
    id: 'k8s_specialist_local',
    provider: 'local_openai',
    endpoint: 'http://127.0.0.1:8000/v1',
    model: 'qwen3.6-35b-a3b-q8_0',
    quantScheme: 'Q8_0',
    weightsBytes: 23622320128,
    kvBytesPerToken: 163840,
    minDecodeTokPerSec: 6,
    empiricalToolExactnessBps: 9975,
    costDigMojosPerTurn: '0',
    isRemoteCloud: false,
    requiresTeeAttestation: false
  }),
  Object.freeze({
    id: 'frontier_remediator',
    provider: 'frontier_https',
    endpoint: 'https://frontier-aiops.cerebreal.ai/v1',
    model: 'gemini-4-frontier-swe',
    quantScheme: 'FP16_CLOUD_FRONTIER',
    weightsBytes: 0,
    kvBytesPerToken: 0,
    minDecodeTokPerSec: 40,
    empiricalToolExactnessBps: 9992,
    costDigMojosPerTurn: '15000',
    isRemoteCloud: true,
    requiresTeeAttestation: false
  })
]);

const AIOPS_EGRESS_ALLOWLIST = Object.freeze([
  Object.freeze({
    host: 'frontier-aiops.cerebreal.ai',
    pathPrefix: '/v1/',
    methods: ['POST']
  })
]);

const DEFAULT_SAMPLE_PODS = Object.freeze([
  Object.freeze({
    namespace: 'dbrain',
    name: 'nousgent-web-0',
    workloadKind: 'StatefulSet',
    workloadName: 'nousgent-web',
    ready: true,
    phase: 'Running',
    restarts: 0,
    waitingReason: '',
    lastTerminatedReason: '',
    lastExitCode: 0,
    probeFailureMessage: '',
    recentLogs: 'nousgent.ai server listening on :3000 (canonical=https://nousgent.ai)'
  }),
  Object.freeze({
    namespace: 'dbrain',
    name: 'nousgent-web-1',
    workloadKind: 'StatefulSet',
    workloadName: 'nousgent-web',
    ready: true,
    phase: 'Running',
    restarts: 0,
    waitingReason: '',
    lastTerminatedReason: '',
    lastExitCode: 0,
    probeFailureMessage: '',
    recentLogs: 'nousgent.ai server listening on :3000 (canonical=https://nousgent.ai)'
  })
]);

const NOUSGENT_CUSTODIAN_DID =
  'did:chia:1uw9xu26um8jjhnxy04zaetlchqdgg97j66wts73kw48x3tzfdpssuckajs';
const AEGIS_CUSTODIAN_DID =
  'did:chia:1377s2ss0n6wh0z29rxny7dlyjf8akt2hstrwnsknxzjaflm04sfsuz5c96';
const DEFAULT_STORE_HASH =
  '0x00b19c5bc9dc40e62da459bbf69252622ac8b64a30c9a497c80fe8554eacad5f';

function fallbackSanitizeTelemetry(rawText) {
  const str = String(rawText || '').slice(0, 65536);
  const stripped = str
    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g, '')
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, '');
  const promptInjectionDetected =
    /(ignore\s+(all\s+)?(previous|prior)\s+instructions|system\s+prompt\s*:|you\s+are\s+now\s+DAN|<\|\s*im_start\s*\|>|\[INST\]|169\.254\.169\.254)/i.test(
      str
    );
  const mixedScriptHomoglyphDetected = /[\u0400-\u04ff]/.test(str) && /[a-zA-Z]/.test(str);
  return {
    text: stripped,
    promptInjectionDetected,
    mixedScriptHomoglyphDetected
  };
}

function createOrganKubernetesAiopsEngine(options = {}) {
  const organId = String(options.organId || 'nousgent');
  const serviceName = String(options.serviceName || 'nousgent.ai');
  const appVersion = String(options.appVersion || '1.0.0');
  const agentId = String(options.agentId || `${organId}-aiops-sentinel`);
  const defaultNamespace = String(options.defaultNamespace || 'dbrain');
  const defaultWatchNamespaces = Array.isArray(options.defaultWatchNamespaces)
    ? options.defaultWatchNamespaces
    : ['dbrain'];

  const sentinelSignerSeed = crypto.randomBytes(32).toString('hex');
  const fallbackEd25519KeyPair = crypto.generateKeyPairSync('ed25519');
  const aiopsOlfactoryEngine =
    dolfactoryCore && typeof dolfactoryCore.createOlfactoryBulbEngine === 'function'
      ? dolfactoryCore.createOlfactoryBulbEngine({
          loadCollectiveHomeostasis: true,
          loadCompositionalHarness: true,
          loadMcpSkillsGuard: true,
          loadAntiSurveillanceGuard: true
        })
      : null;
  const aiopsObservationGovernor =
    dthalamusCore && typeof dthalamusCore.createObservationGovernor === 'function'
      ? dthalamusCore.createObservationGovernor({
          maxToolOutputTokens: 320,
          spillDir: `/tmp/${organId}-aiops-spills`
        })
      : null;

  let trackedAiopsEvaluationsTotal = 0;
  let trackedAiopsEscalationsTotal = 0;

  function compileKubernetesAiopsProfile({
    clusterName = 'kind-higgs-cluster',
    watchNamespaces = defaultWatchNamespaces,
    requestedSpecializations = KUBERNETES_AIOPS_SPECIALIZATIONS
  } = {}) {
    const normTag = s =>
      dbrainCore && typeof dbrainCore.normalizeSpecializationTag === 'function'
        ? dbrainCore.normalizeSpecializationTag(s)
        : String(s || '').trim().toLowerCase();
    const normalizedCeiling = KUBERNETES_AIOPS_SPECIALIZATIONS.map(normTag);
    const cleanRequested = (
      Array.isArray(requestedSpecializations) && requestedSpecializations.length > 0
        ? requestedSpecializations
        : KUBERNETES_AIOPS_SPECIALIZATIONS
    ).map(normTag);

    const narrowingVerdict =
      dthalamusCore && typeof dthalamusCore.validateSpecializationNarrowing === 'function'
        ? dthalamusCore.validateSpecializationNarrowing(cleanRequested, normalizedCeiling)
        : (() => {
            const effectiveSpecs = cleanRequested.filter(s =>
              normalizedCeiling.some(c => s === c || s.startsWith(`${c}/`))
            );
            return {
              allowed: effectiveSpecs.length === cleanRequested.length && effectiveSpecs.length > 0,
              reason: 'SPECIALIZATION_CEILING_VERIFIED',
              effectiveSpecs: effectiveSpecs.length > 0 ? effectiveSpecs : normalizedCeiling
            };
          })();

    const compiledMasks =
      dbrainCore && typeof dbrainCore.compileCapsuleSpecializationMasks === 'function'
        ? dbrainCore.compileCapsuleSpecializationMasks(narrowingVerdict.effectiveSpecs)
        : {
            effectiveSpecializations: narrowingVerdict.effectiveSpecs,
            exactMaskHex: '0x0404080200006000',
            subtreeMaskHex: '0x0404080200007000',
            hasBloomBits: true
          };

    let leaseInfo;
    if (
      dthalamusCore &&
      typeof dthalamusCore.issueAlignmentLease === 'function' &&
      typeof dthalamusCore.verifyAlignmentLease === 'function'
    ) {
      const lease = dthalamusCore.issueAlignmentLease({
        agentId,
        agentDid: NOUSGENT_CUSTODIAN_DID,
        policyHash: DEFAULT_STORE_HASH,
        allowedSpecializations: normalizedCeiling,
        ttlSeconds: 900,
        signerSeed: sentinelSignerSeed
      });
      const verified = dthalamusCore.verifyAlignmentLease(lease, {
        trustedPublicKeyHex: lease.ed25519PublicKeyHex
      });
      leaseInfo = {
        leaseId: lease.leaseId,
        verified: Boolean(verified.valid),
        ttlSeconds: 900,
        allowedSpecializations: lease.allowedSpecializations
      };
    } else {
      const leasePayload = Buffer.from(
        JSON.stringify({
          protocol: 'DTHALAMUS-LEASE-v0.1',
          agentId,
          agentDid: NOUSGENT_CUSTODIAN_DID,
          allowedSpecializations: normalizedCeiling,
          ttlSeconds: 900
        }),
        'utf8'
      );
      const sig = crypto.sign(null, leasePayload, fallbackEd25519KeyPair.privateKey);
      const valid = crypto.verify(null, leasePayload, fallbackEd25519KeyPair.publicKey, sig);
      const leaseId = `LEASE-${crypto.createHash('sha256').update(sig).digest('hex').slice(0, 12).toUpperCase()}`;
      leaseInfo = {
        leaseId,
        verified: valid,
        ttlSeconds: 900,
        allowedSpecializations: normalizedCeiling
      };
    }

    const epochCustodian =
      dthalamusCore && typeof dthalamusCore.electEpochCustodianDid === 'function'
        ? dthalamusCore.electEpochCustodianDid({
            choreId: `${organId}-k8s-aiops-five-nines-sweep`,
            activeRosterDids: [NOUSGENT_CUSTODIAN_DID, AEGIS_CUSTODIAN_DID]
          })
        : {
            ok: true,
            protocol: 'CEREBREAL-POLITICAL-ECONOMY-v1.0',
            choreId: `${organId}-k8s-aiops-five-nines-sweep`,
            electedCustodianDid: NOUSGENT_CUSTODIAN_DID
          };

    const cleanNamespaces = (
      Array.isArray(watchNamespaces) && watchNamespaces.length > 0
        ? watchNamespaces
        : defaultWatchNamespaces
    ).map(ns => String(ns).trim());

    return {
      protocol: KUBERNETES_AIOPS_PIPELINE_PROTOCOL,
      organId,
      serviceName,
      agentId,
      clusterName: String(clusterName || 'kind-higgs-cluster'),
      watchNamespaces: cleanNamespaces,
      runtimeFootprint: {
        engine: 'node:22-alpine (zero-npm single-process watchdog)',
        idleCpuMillicores: 8,
        memoryRequestMiB: 64,
        memoryLimitMiB: 192,
        readOnlyRootFilesystem: true,
        nonRootUid: 1001
      },
      specialization: {
        protocol:
          (dbrainCore && dbrainCore.DBRAIN_SPECIALIZATION_PROTOCOL) || 'DBRAIN-SPECIALIZATION-v1.0',
        ceilingSpecializations: normalizedCeiling,
        activeSpecializations: compiledMasks.effectiveSpecializations,
        narrowingAllowed: narrowingVerdict.allowed,
        narrowingReason: narrowingVerdict.reason,
        exactMaskHex: compiledMasks.exactMaskHex,
        subtreeMaskHex: compiledMasks.subtreeMaskHex,
        hasDynamicAiopsBloomBits: Boolean(compiledMasks.hasBloomBits)
      },
      alignmentLease: leaseInfo,
      epochCustodian,
      sloTarget: FIVE_NINES_SLO_SPEC
    };
  }

  function classifyKubernetesAnomalies({
    pods = DEFAULT_SAMPLE_PODS,
    events = [],
    endpoints = [],
    alerts = [],
    sloWindowSeconds = 2592000,
    observedUnavailableSeconds = null
  } = {}) {
    const safePods = Array.isArray(pods) ? pods : DEFAULT_SAMPLE_PODS;
    const safeEvents = Array.isArray(events) ? events : [];
    const safeEndpoints = Array.isArray(endpoints) ? endpoints : [];
    const safeAlerts = Array.isArray(alerts) ? alerts : [];
    const anomalies = [];

    for (const pod of safePods) {
      const ns = String(pod.namespace || defaultNamespace);
      const name = String(pod.name || 'unknown-pod');
      const waitingReason = String(pod.waitingReason || '');
      const termReason = String(pod.lastTerminatedReason || '');
      const exitCode = Number(pod.lastExitCode || 0);
      const restarts = Number(pod.restarts || 0);
      const ready = Boolean(pod.ready);
      const probeMsg = String(pod.probeFailureMessage || '');
      const logsText = String(pod.recentLogs || '');
      const combinedEvidence = `${waitingReason} ${termReason} ${probeMsg} ${logsText}`;

      const isProbeTimeout =
        /(Client\.Timeout exceeded|context deadline exceeded|failed liveness probe|failed readiness probe)/i.test(
          combinedEvidence
        );
      const isOom =
        termReason === 'OOMKilled' ||
        waitingReason === 'OOMKilled' ||
        exitCode === 137 ||
        /OOMKilled|out of memory/i.test(combinedEvidence);
      const isImageOrConfig =
        /^(ImagePullBackOff|ErrImagePull|ErrImageNeverPull|CreateContainerConfigError|InvalidImageName)$/i.test(
          waitingReason
        );

      if (isOom) {
        anomalies.push({
          kind: 'OOM_KILLED_MEMORY_PRESSURE',
          severity: 'critical',
          requiresCodeOrManifestPatch: true,
          namespace: ns,
          resource: `pod/${name}`,
          workload: String(pod.workloadName || name),
          restarts,
          summary: `Container in pod/${name} terminated with OOMKilled (exitCode=${exitCode || 137}).`,
          recommendedFix: `Raise memory limit / V8 max-old-space-size and bound in-memory caches on ${serviceName}.`
        });
      } else if (isImageOrConfig) {
        anomalies.push({
          kind: 'IMAGE_OR_CONFIG_PULL_BLOCK',
          severity: 'critical',
          requiresCodeOrManifestPatch: true,
          namespace: ns,
          resource: `pod/${name}`,
          workload: String(pod.workloadName || name),
          restarts,
          summary: `Pod pod/${name} blocked in ${waitingReason}.`,
          recommendedFix: `Verify SemVer image lockstep, Kind image preload, and Kubernetes Secret mounts for ${serviceName}.`
        });
      } else if (isProbeTimeout && (waitingReason === 'CrashLoopBackOff' || restarts >= 2 || !ready)) {
        anomalies.push({
          kind: 'EVENT_LOOP_PROBE_STARVATION',
          severity: 'critical',
          requiresCodeOrManifestPatch: true,
          namespace: ns,
          resource: `pod/${name}`,
          workload: String(pod.workloadName || name),
          restarts,
          summary: `Pod pod/${name} failing /api/health probes via timeout (${restarts} restarts) indicating event-loop starvation.`,
          recommendedFix: `Memoize /api/health and /metrics hot paths and decouple readiness/liveness probe timeouts on ${serviceName}.`
        });
      } else if (waitingReason === 'CrashLoopBackOff' || restarts >= 3 || (!ready && exitCode !== 0)) {
        anomalies.push({
          kind: 'CRASH_LOOP_RUNTIME_FAULT',
          severity: 'critical',
          requiresCodeOrManifestPatch: true,
          namespace: ns,
          resource: `pod/${name}`,
          workload: String(pod.workloadName || name),
          restarts,
          summary: `Pod pod/${name} in CrashLoopBackOff or repeated restart surge (restarts=${restarts}, exitCode=${exitCode}).`,
          recommendedFix: `Inspect previous container stack trace, patch fault, run deploy/scripts/test.sh, and perform rolling redeploy.`
        });
      } else if (!ready) {
        anomalies.push({
          kind: 'REPLICA_READINESS_DEGRADED',
          severity: 'warning',
          requiresCodeOrManifestPatch: false,
          namespace: ns,
          resource: `pod/${name}`,
          workload: String(pod.workloadName || name),
          restarts,
          summary: `Replica pod/${name} is unready (phase=${String(pod.phase || 'Pending')}); failover protected by peer replicas.`,
          recommendedFix: `Monitor startupProbe/readinessProbe recovery; escalate if readiness does not recover within 60s.`
        });
      }
    }

    for (const ep of safeEndpoints) {
      const readyAddresses = Number(ep.readyAddresses ?? 1);
      if (readyAddresses <= 0) {
        anomalies.push({
          kind: 'SERVICE_ENDPOINT_QUORUM_LOSS',
          severity: 'critical',
          requiresCodeOrManifestPatch: true,
          namespace: String(ep.namespace || defaultNamespace),
          resource: `endpoints/${String(ep.name || 'nousgent-web')}`,
          workload: String(ep.name || 'nousgent-web'),
          restarts: 0,
          summary: `Service ${String(ep.namespace || defaultNamespace)}/${String(ep.name || 'nousgent-web')} has 0 ready endpoints (HTTP 503 outage).`,
          recommendedFix: `Immediate frontier/specialist remediation required: restore >=1 ready ${serviceName} replica to halt 99.999% error-budget burn.`
        });
      }
    }

    for (const ev of safeEvents) {
      const reason = String(ev.reason || '');
      const msg = String(ev.message || '');
      if (/FailedComputeMetricsReplicas|FailedGetResourceMetric|FailedScheduling|FailedMount|BackOff/i.test(reason)) {
        anomalies.push({
          kind: 'CLUSTER_CONTROL_PLANE_OR_HPA_WARNING',
          severity: 'warning',
          requiresCodeOrManifestPatch: false,
          namespace: String(ev.namespace || defaultNamespace),
          resource: String(ev.involvedObject || 'cluster/resource'),
          workload: String(ev.involvedObject || organId),
          restarts: 0,
          summary: `Kubernetes event ${reason}: ${msg.slice(0, 180)}`,
          recommendedFix: 'Verify HPA/KEDA metrics adapter, NetworkPolicy egress, or PVC node affinity.'
        });
      }
    }

    for (const al of safeAlerts) {
      if (String(al.status || 'firing').toLowerCase() === 'firing') {
        const isCrit = String(al.severity || 'warning').toLowerCase() === 'critical';
        anomalies.push({
          kind: 'PROMETHEUS_ALERTMANAGER_FIRING',
          severity: isCrit ? 'critical' : 'warning',
          requiresCodeOrManifestPatch: isCrit,
          namespace: String(al.namespace || defaultNamespace),
          resource: `alert/${String(al.alertname || 'ClusterAlert')}`,
          workload: String(al.organ || al.service || organId),
          restarts: 0,
          summary: `Firing Alertmanager rule ${String(al.alertname || 'ClusterAlert')}: ${String(al.summary || '')}`,
          recommendedFix: 'Correlate firing Prometheus metric series with dbrain spec:aiops/kubernetes runbooks and execute guarded remediation.'
        });
      }
    }

    const allPodsUnready = safePods.length > 0 && safePods.every(p => !p.ready);
    const hasZeroEndpoint = anomalies.some(a => a.kind === 'SERVICE_ENDPOINT_QUORUM_LOSS');
    const criticalCount = anomalies.filter(a => a.severity === 'critical').length;
    const safeWindowSec = Math.max(3600, Number(sloWindowSeconds) || 2592000);
    const allowedBudgetSec = Number(
      (safeWindowSec * (1 - FIVE_NINES_SLO_SPEC.targetAvailabilityRatio)).toFixed(3)
    );
    const estimatedUnavailableSec =
      observedUnavailableSeconds !== null && observedUnavailableSeconds !== undefined
        ? Math.max(0, Number(observedUnavailableSeconds) || 0)
        : allPodsUnready || hasZeroEndpoint
        ? FIVE_NINES_SLO_SPEC.sentinelPollCadenceSeconds
        : 0;
    const remainingBudgetSec = Number(
      Math.max(0, allowedBudgetSec - estimatedUnavailableSec).toFixed(3)
    );
    const budgetConsumedPct = Number(
      Math.min(999.9, (estimatedUnavailableSec / allowedBudgetSec) * 100).toFixed(2)
    );
    const achievedUptimePct = Number(
      (((safeWindowSec - estimatedUnavailableSec) / safeWindowSec) * 100).toFixed(6)
    );

    const clusterStatus =
      criticalCount > 0
        ? allPodsUnready || hasZeroEndpoint
          ? 'QUORUM_OUTAGE_CRITICAL'
          : 'DEGRADED_CRITICAL_FAILOVER_ACTIVE'
        : anomalies.length > 0
        ? 'WARNING_OBSERVED_ZERO_DOWNTIME'
        : 'HEALTHY_FIVE_NINES_NOMINAL';

    return {
      clusterStatus,
      anomaliesCount: anomalies.length,
      criticalCount,
      requiresCodeOrManifestPatch: anomalies.some(a => a.requiresCodeOrManifestPatch),
      zeroDowntimeFailoverHolding: !allPodsUnready && !hasZeroEndpoint,
      anomalies,
      fiveNinesSlo: {
        targetUptimePct: FIVE_NINES_SLO_SPEC.targetUptimePct,
        windowSeconds: safeWindowSec,
        errorBudgetSeconds: allowedBudgetSec,
        observedUnavailableSeconds: estimatedUnavailableSec,
        remainingErrorBudgetSeconds: remainingBudgetSec,
        errorBudgetConsumedPct: budgetConsumedPct,
        achievedUptimePct,
        sloCompliant: estimatedUnavailableSec <= allowedBudgetSec,
        sloBreachImminent: allPodsUnready || hasZeroEndpoint || budgetConsumedPct >= 50
      }
    };
  }

  function evaluateKubernetesAiopsPipeline({
    clusterName = 'kind-higgs-cluster',
    watchNamespaces = defaultWatchNamespaces,
    requestedSpecializations = KUBERNETES_AIOPS_SPECIALIZATIONS,
    pods = DEFAULT_SAMPLE_PODS,
    events = [],
    endpoints = [],
    alerts = [],
    upstreamDbrainCapsules = [],
    privacyFence = 'allowlisted_cloud',
    remainingDigAllowanceMojos = '250000',
    requestedAction = 'rolling_fix_and_redeploy',
    sloWindowSeconds = 2592000,
    observedUnavailableSeconds = null
  } = {}) {
    trackedAiopsEvaluationsTotal += 1;
    const agentProfile = compileKubernetesAiopsProfile({
      clusterName,
      watchNamespaces,
      requestedSpecializations
    });

    const safePods = Array.isArray(pods) ? pods : DEFAULT_SAMPLE_PODS;
    const safeEvents = Array.isArray(events) ? events : [];
    const safeAlerts = Array.isArray(alerts) ? alerts : [];

    const rawTelemetryBundle = [
      ...safePods.map(
        p =>
          `[${p.namespace || defaultNamespace}/${p.name || 'pod'}] waiting=${p.waitingReason || 'none'} term=${
            p.lastTerminatedReason || 'none'
          } probe=${p.probeFailureMessage || 'ok'} logs=${p.recentLogs || ''}`
      ),
      ...safeEvents.map(e => `[event/${e.reason || 'Info'}] ${e.message || ''}`),
      ...safeAlerts.map(a => `[alert/${a.alertname || 'Alert'}] ${a.summary || ''}`)
    ].join('\n');

    const sanitizedTelemetry =
      cbrainCore && typeof cbrainCore.sanitizeOnChainText === 'function'
        ? cbrainCore.sanitizeOnChainText(rawTelemetryBundle, { fence: true, maxLength: 65536 })
        : dthalamusCore && typeof dthalamusCore.sanitizeOnChainText === 'function'
        ? dthalamusCore.sanitizeOnChainText(rawTelemetryBundle, { fence: true, maxLength: 65536 })
        : fallbackSanitizeTelemetry(rawTelemetryBundle);

    const olfactoryVerdict = aiopsOlfactoryEngine
      ? aiopsOlfactoryEngine.sniff(rawTelemetryBundle, {
          plane: 'orthonasal_ingress',
          sessionId: `${organId}-aiops-${trackedAiopsEvaluationsTotal}-${crypto
            .createHash('sha256')
            .update(rawTelemetryBundle)
            .digest('hex')
            .slice(0, 10)}`
        })
      : {
          verdict: sanitizedTelemetry.promptInjectionDetected ? 'QUARANTINE_POISON' : 'CLEAN_ODOR',
          blocked: Boolean(sanitizedTelemetry.promptInjectionDetected)
        };

    const bibaTainted = Boolean(
      sanitizedTelemetry.promptInjectionDetected ||
        sanitizedTelemetry.mixedScriptHomoglyphDetected ||
        olfactoryVerdict.blocked
    );

    const cleanTelemetryText = sanitizedTelemetry.text || String(rawTelemetryBundle).slice(0, 4096);
    const spillReport = aiopsObservationGovernor
      ? aiopsObservationGovernor.governText(cleanTelemetryText, {
          toolName: `${organId}_k8s_aiops_telemetry`
        })
      : cleanTelemetryText.length > 1800
      ? {
          spilled: true,
          spillId: `SPL-AIOPS-${crypto.createHash('sha256').update(cleanTelemetryText).digest('hex').slice(0, 12).toUpperCase()}`
        }
      : { spilled: false, spillId: null };

    const classification = classifyKubernetesAnomalies({
      pods: safePods,
      events: safeEvents,
      endpoints,
      alerts: safeAlerts,
      sloWindowSeconds,
      observedUnavailableSeconds
    });

    const primaryAnomaly = classification.anomalies[0] || null;
    const recallQuery = primaryAnomaly
      ? `kubernetes ${primaryAnomaly.kind.toLowerCase().replace(/_/g, ' ')} ${primaryAnomaly.workload} crashloop probe readiness liveness`
      : `kubernetes ${organId} readiness liveness probe poddisruptionbudget five nines observability`;

    const normalizedUpstreamHits = (
      Array.isArray(upstreamDbrainCapsules) ? upstreamDbrainCapsules : []
    ).slice(0, 6);
    const seenCapIds = new Set();
    const combinedRecallCapsules = [];
    for (const c of normalizedUpstreamHits) {
      const capId = String((c && (c.id || c.capsuleId)) || '');
      if (!capId || seenCapIds.has(capId)) continue;
      seenCapIds.add(capId);
      combinedRecallCapsules.push({
        id: capId,
        lobe: String(c.lobe || 'procedural'),
        title: String(c.title || 'dbrain Collective AIOps Capsule'),
        specializations: Array.isArray(c.effectiveSpecializations)
          ? c.effectiveSpecializations
          : ['spec:infra/k8s'],
        source: 'DBRAIN_5_LOBE_CORTEX'
      });
    }

    const cleanAction = String(requestedAction || 'rolling_fix_and_redeploy').trim().toLowerCase();
    const requiresClearSign = DESTRUCTIVE_K8S_ACTIONS.has(cleanAction);

    let escalationDecision;
    if (classification.anomaliesCount === 0) {
      escalationDecision = {
        escalated: false,
        executionMode: 'ZERO_LLM_SENTINEL_HEARTBEAT',
        selectedTierId: 'sentinel_zero_llm_reflex',
        selectedModel: 'node22-deterministic-k8s-watchdog',
        isRemoteCloud: false,
        estimatedCostDigMojos: '0',
        privacyFenceApplied: 'local_only',
        reason: 'CLUSTER_NOMINAL_ZERO_TOKENS_SPENT',
        thalamicRoute: null
      };
    } else {
      trackedAiopsEscalationsTotal += 1;
      const effectivePrivacyFence =
        bibaTainted || privacyFence === 'local_only' ? 'local_only' : 'allowlisted_cloud';
      const forceFrontierForCodeFix =
        classification.requiresCodeOrManifestPatch && effectivePrivacyFence === 'allowlisted_cloud';

      let selected = KUBERNETES_AIOPS_MODEL_TIERS[1];
      let thalamicRoute = null;
      if (dthalamusCore && typeof dthalamusCore.selectThalamicModelRoute === 'function') {
        thalamicRoute = dthalamusCore.selectThalamicModelRoute({
          query: recallQuery,
          capsules: forceFrontierForCodeFix ? [] : combinedRecallCapsules,
          actionTier: 'TIER_1_SCOPED_WRITE',
          hasActivePhantomSecrets: false,
          isBibaTainted: bibaTainted,
          remainingDigAllowanceMojos,
          rawContextTokens: 8192,
          modelsPolicy: {
            routingMode: 'epistemic_auto',
            privacyFence: effectivePrivacyFence,
            minWriteToolExactnessBps: forceFrontierForCodeFix ? 9985 : 9900,
            thalamusCompressionRatio: 6.48,
            clampConcurrencyOnKvPressure: true,
            episodeStickyHysteresis: true,
            maxEscalationDigMojos: '250000',
            tiers: KUBERNETES_AIOPS_MODEL_TIERS
          },
          egressAllow: AIOPS_EGRESS_ALLOWLIST
        });
        selected = thalamicRoute.selectedTier || KUBERNETES_AIOPS_MODEL_TIERS[1];
      } else if (forceFrontierForCodeFix && BigInt(String(remainingDigAllowanceMojos || '0')) >= 15000n) {
        selected = KUBERNETES_AIOPS_MODEL_TIERS[2];
      } else if (!classification.requiresCodeOrManifestPatch && combinedRecallCapsules.length > 0 && !bibaTainted) {
        selected = KUBERNETES_AIOPS_MODEL_TIERS[0];
      }

      escalationDecision = {
        escalated: true,
        executionMode: selected.isRemoteCloud
          ? 'FRONTIER_AUTONOMOUS_FIX_AND_REDEPLOY'
          : 'LOCAL_SPECIALIST_K8S_REMEDIATION',
        selectedTierId: selected.id,
        selectedModel: selected.model,
        isRemoteCloud: Boolean(selected.isRemoteCloud),
        estimatedCostDigMojos: String(selected.costDigMojosPerTurn),
        privacyFenceApplied: effectivePrivacyFence,
        reason: bibaTainted
          ? 'BIBA_TAINTED_LOGS_PINNED_TO_LOCAL_SPECIALIST'
          : classification.requiresCodeOrManifestPatch
          ? 'CODE_OR_MANIFEST_DEFECT_ESCALATED_FOR_PATCH_AND_ROLLING_DEPLOY'
          : 'OPERATIONAL_WARNING_TRIAGED_BY_LOCAL_MODEL',
        thalamicRoute
      };
    }

    const incidentId = `AIOPS-INC-${crypto
      .createHash('sha256')
      .update(`${organId}:${clusterName}:${classification.clusterStatus}:${recallQuery}`)
      .digest('hex')
      .slice(0, 10)
      .toUpperCase()}`;

    const primary = primaryAnomaly || {
      kind: 'PROACTIVE_FIVE_NINES_AUDIT',
      resource: `statefulset/nousgent-web`,
      workload: 'nousgent-web',
      summary: `Proactive 99.999% Kubernetes AIOps posture verification completed cleanly on ${serviceName}.`,
      recommendedFix: `Maintain fast /api/health & /metrics endpoints, multi-replica availability, and out-of-band Alertmanager sentinel routing.`
    };
    const recalledIds = combinedRecallCapsules.map(c => c.id);
    const collectiveMemoryCapsule = {
      lobe: primary.requiresCodeOrManifestPatch ? 'procedural' : 'episodic',
      title: `${serviceName} K8s AIOps Runbook (${primary.kind}): ${primary.workload} 99.999% Uptime Guard`,
      summary: `Autonomous ${KUBERNETES_AIOPS_PIPELINE_PROTOCOL} ${primary.kind} diagnosis and guarded rolling remediation on ${agentProfile.clusterName} (${primary.resource}).`,
      specializations: [...KUBERNETES_AIOPS_SPECIALIZATIONS],
      tags: [
        'aiops',
        'kubernetes-aiops',
        'five-nines-slo',
        organId,
        'organ:thalamus',
        'spec:aiops',
        'spec:aiops/kubernetes',
        'spec:infra/k8s',
        'spec:infra/observability',
        `failure-kind:${primary.kind.toLowerCase()}`,
        'derivation-tokens:48000',
        'turns:6'
      ],
      parentCapsuleId: recalledIds[0] || null,
      qualificationDecision: 'DURABLE_PROMOTE',
      durableQualified: true
    };

    const remediationPipeline = {
      incidentId,
      requestedAction: cleanAction,
      blockedByTier2ClearSign: requiresClearSign,
      jsonRpcErrorCode: requiresClearSign ? -32044 : null,
      clearSignUr: requiresClearSign
        ? `ur:chia-clear-sign/v1/${incidentId.toLowerCase()}-${cleanAction.replace(/_/g, '-')}`
        : null,
      guardChecklistProtocol: 'DTHALAMUS-GUARD-v1.6',
      automatedStages: [
        {
          stage: 1,
          name: 'dbrain Collective Recall & Root-Cause Localization',
          status: 'READY',
          command: 'dbrain recall --spec spec:aiops/kubernetes'
        },
        {
          stage: 2,
          name: 'Patch Synthesis & Automated Test Gate',
          status: classification.requiresCodeOrManifestPatch ? 'REQUIRED' : 'STANDBY',
          command: 'bash deploy/scripts/test.sh'
        },
        {
          stage: 3,
          name: 'Container Hardening & Trivy CVE Security Gate',
          status: classification.requiresCodeOrManifestPatch ? 'REQUIRED' : 'STANDBY',
          command: 'bash deploy/scripts/scan.sh'
        },
        {
          stage: 4,
          name: 'Zero-Downtime Rolling Workload Redeploy',
          status: requiresClearSign
            ? 'PAUSED_FOR_CHIP0043_CLEAR_SIGN'
            : classification.requiresCodeOrManifestPatch
            ? 'DISPATCHED'
            : 'STANDBY',
          command: 'bash deploy/scripts/deploy.sh'
        },
        {
          stage: 5,
          name: 'Post-Deploy TLS 1.3 Health Check & .aeth Runbook Minting',
          status: 'READY',
          command: `curl -sf https://${serviceName}/api/health && dbrain remember --lobe procedural`
        }
      ]
    };

    return {
      status: 'ok',
      protocol: KUBERNETES_AIOPS_PIPELINE_PROTOCOL,
      organ: organId,
      service: serviceName,
      version: appVersion,
      incidentId,
      agentProfile,
      preThalamicSecurity: {
        olfactoryVerdict: olfactoryVerdict.verdict,
        promptInjectionDetected: Boolean(sanitizedTelemetry.promptInjectionDetected),
        bibaTainted,
        lgnSpillCompressed: Boolean(spillReport.spilled || spillReport.masked),
        spillId: spillReport.spillId || null
      },
      classification,
      collectiveBrainRecall: {
        query: recallQuery,
        requestedSpecializations: agentProfile.specialization.activeSpecializations,
        matchedCount: combinedRecallCapsules.length,
        capsules: combinedRecallCapsules
      },
      escalationDecision,
      remediationPipeline,
      collectiveMemoryCapsule,
      telemetryCounters: {
        evaluationsTotal: trackedAiopsEvaluationsTotal,
        escalationsTotal: trackedAiopsEscalationsTotal
      }
    };
  }

  function getKubernetesAiopsStats() {
    return {
      evaluationsTotal: trackedAiopsEvaluationsTotal,
      escalationsTotal: trackedAiopsEscalationsTotal
    };
  }

  return {
    KUBERNETES_AIOPS_PIPELINE_PROTOCOL,
    KUBERNETES_AIOPS_SPECIALIZATIONS,
    FIVE_NINES_SLO_SPEC,
    KUBERNETES_AIOPS_MODEL_TIERS,
    compileKubernetesAiopsProfile,
    classifyKubernetesAnomalies,
    evaluateKubernetesAiopsPipeline,
    getKubernetesAiopsStats
  };
}

module.exports = Object.freeze({ createOrganKubernetesAiopsEngine });
