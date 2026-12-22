#!/usr/bin/env node
/**
 * ============================================================================
 * scripts/nousgent-aiops-sentinel.mjs — Ultra-Lightweight nousgent.ai AIOps Agent
 * ============================================================================
 * Sovereign `DBRAIN-K8S-AIOPS-v1.0` in-cluster watchdog agent for `nousgent.ai`
 * targeting `99.999%` ("Five-Nines", `<= 25.92s` 30-day error budget) availability.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { createRequire } from 'node:module';
import { performance } from 'node:perf_hooks';
import { URL } from 'node:url';

const require = createRequire(import.meta.url);
const pkg = require('../package.json');
const { createOrganKubernetesAiopsEngine } = require('../server/kubernetes-aiops-pipeline.js');

const ORGAN_ID = process.env.AIOPS_ORGAN_ID || 'nousgent';
const SERVICE_NAME = process.env.AIOPS_SERVICE_NAME || 'nousgent.ai';
const WORKLOAD_PREFIXES = String(process.env.AIOPS_WORKLOAD_PREFIX || 'nousgent')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);
const PORT = Number(process.env.AIOPS_PORT || 3090);
const POLL_INTERVAL_MS = Math.max(5000, Number(process.env.AIOPS_POLL_SECONDS || 10) * 1000);
const CLUSTER_NAME = process.env.AIOPS_CLUSTER_NAME || 'kind-higgs-cluster';
const WATCH_NAMESPACES = String(process.env.AIOPS_WATCH_NAMESPACES || 'dbrain')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);
const PRIVACY_FENCE =
  process.env.AIOPS_PRIVACY_FENCE === 'local_only' ? 'local_only' : 'allowlisted_cloud';
const DBRAIN_UPSTREAM_URL = String(
  process.env.DBRAIN_UPSTREAM_URL || 'http://dbrain-web.dbrain.svc.cluster.local:80'
).replace(/\/+$/, '');
const ESCALATION_WEBHOOK_URL = String(process.env.AIOPS_ESCALATION_WEBHOOK_URL || '').trim();

const aiopsEngine = createOrganKubernetesAiopsEngine({
  organId: ORGAN_ID,
  serviceName: SERVICE_NAME,
  appVersion: pkg.version,
  agentId: `${ORGAN_ID}-aiops-sentinel`,
  defaultNamespace: 'dbrain',
  defaultWatchNamespaces: WATCH_NAMESPACES
});

const SA_TOKEN_PATH = '/var/run/secrets/kubernetes.io/serviceaccount/token';
const SA_CA_PATH = '/var/run/secrets/kubernetes.io/serviceaccount/ca.crt';
const K8S_API_HOST = process.env.KUBERNETES_SERVICE_HOST || '';
const K8S_API_PORT = process.env.KUBERNETES_SERVICE_PORT || '443';

const ipBuckets = new Map();
function checkRateLimit(ip, isMutation) {
  const now = Date.now();
  const maxReqs = isMutation ? 60 : 240;
  const key = `${ip}:${isMutation ? 'w' : 'r'}`;
  let entry = ipBuckets.get(key);
  if (!entry || now - entry.windowStart > 60000) {
    entry = { windowStart: now, count: 0 };
    ipBuckets.set(key, entry);
  }
  entry.count += 1;
  if (ipBuckets.size > 2048) {
    ipBuckets.delete(ipBuckets.keys().next().value);
  }
  return entry.count <= maxReqs;
}

function constantTimeEquals(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isAllowedUpstreamUrl(fullUrl) {
  try {
    const parsed = new URL(fullUrl);
    if (parsed.hostname.endsWith('.svc.cluster.local') && (parsed.protocol === 'http:' || parsed.protocol === 'https:')) {
      return true;
    }
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.')
    ) {
      return false;
    }
    return true;
  } catch (_err) {
    return false;
  }
}

function matchesWorkloadScope(name, labels = {}) {
  const cleanName = String(name || '');
  if (!cleanName || cleanName.includes('aiops-sentinel')) return false;
  if (WORKLOAD_PREFIXES.length === 0 || WORKLOAD_PREFIXES.includes('*')) return true;
  const appName = String(labels['app.kubernetes.io/name'] || labels.app || '');
  if (appName === ORGAN_ID) return true;
  return WORKLOAD_PREFIXES.some(
    prefix => cleanName === prefix || cleanName.startsWith(`${prefix}-`) || appName === prefix
  );
}

const dispatchedIncidentCooldowns = new Map();
const recentWebhookAlerts = [];
let latestEvaluation = aiopsEngine.evaluateKubernetesAiopsPipeline({
  clusterName: CLUSTER_NAME,
  watchNamespaces: WATCH_NAMESPACES,
  privacyFence: PRIVACY_FENCE
});
let lastScanTimestamp = new Date().toISOString();
let k8sApiReachable = false;
let scanInFlight = null;

function readInClusterCredentials() {
  if (!K8S_API_HOST) return null;
  try {
    if (!fs.existsSync(SA_TOKEN_PATH) || !fs.existsSync(SA_CA_PATH)) return null;
    return {
      token: fs.readFileSync(SA_TOKEN_PATH, 'utf8').trim(),
      ca: fs.readFileSync(SA_CA_PATH)
    };
  } catch (err) {
    console.warn(`[${ORGAN_ID}-aiops-sentinel] ServiceAccount credential notice:`, err.message);
    return null;
  }
}

function k8sGetRequest(apiPath, creds, { expectJson = true, timeoutMs = 2500 } = {}) {
  return new Promise(resolve => {
    const req = https.request(
      {
        hostname: K8S_API_HOST,
        port: Number(K8S_API_PORT),
        path: apiPath,
        method: 'GET',
        ca: creds.ca,
        headers: {
          Authorization: `Bearer ${creds.token}`,
          Accept: expectJson ? 'application/json' : 'text/plain'
        },
        timeout: timeoutMs
      },
      res => {
        const chunks = [];
        let bytes = 0;
        res.on('data', chunk => {
          if (bytes < 524288) {
            chunks.push(chunk);
            bytes += chunk.length;
          }
        });
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            resolve(null);
            return;
          }
          const text = Buffer.concat(chunks).toString('utf8');
          if (!expectJson) {
            resolve(text);
            return;
          }
          try {
            resolve(JSON.parse(text));
          } catch (_err) {
            resolve(null);
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

async function postClusterJsonSafe(fullUrl, payload, extraHeaders = {}, timeoutMs = 1800) {
  try {
    if (!isAllowedUpstreamUrl(fullUrl)) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(fullUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-dbrain-sealed-sender': '1',
        ...extraHeaders
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.warn(`[${ORGAN_ID}-aiops-sentinel] Upstream JSON dispatch notice:`, err.message);
    return null;
  }
}

async function collectKubernetesSnapshot() {
  const creds = readInClusterCredentials();
  if (!creds) {
    k8sApiReachable = false;
    return null;
  }

  const pods = [];
  const events = [];
  const endpoints = [];
  let anySucceeded = false;

  for (const ns of WATCH_NAMESPACES) {
    const [podList, eventList, endpointList] = await Promise.all([
      k8sGetRequest(`/api/v1/namespaces/${encodeURIComponent(ns)}/pods`, creds),
      k8sGetRequest(
        `/api/v1/namespaces/${encodeURIComponent(ns)}/events?fieldSelector=type=Warning`,
        creds
      ),
      k8sGetRequest(`/api/v1/namespaces/${encodeURIComponent(ns)}/endpoints`, creds)
    ]);

    if (podList && Array.isArray(podList.items)) {
      anySucceeded = true;
      for (const item of podList.items) {
        const meta = item.metadata || {};
        const status = item.status || {};
        if (status.phase === 'Succeeded' || status.phase === 'Failed') continue;
        if (!matchesWorkloadScope(meta.name, meta.labels || {})) continue;
        const owner =
          Array.isArray(meta.ownerReferences) && meta.ownerReferences[0]
            ? meta.ownerReferences[0]
            : {};
        const csList = Array.isArray(status.containerStatuses) ? status.containerStatuses : [];
        const readyCondition = Array.isArray(status.conditions)
          ? status.conditions.find(c => c.type === 'Ready')
          : null;
        const ready = Boolean(readyCondition && readyCondition.status === 'True');
        const nowMs = Date.now();
        const ACTIVE_RESTART_WINDOW_MS = 600000;
        let restarts = 0;
        let waitingReason = '';
        let lastTerminatedReason = '';
        let lastExitCode = 0;
        for (const cs of csList) {
          const rawRestarts = Number(cs.restartCount || 0);
          if (cs.state && cs.state.waiting && cs.state.waiting.reason) {
            waitingReason = cs.state.waiting.reason;
          }
          let isRecentTermination = !ready || Boolean(waitingReason);
          if (cs.lastState && cs.lastState.terminated) {
            const finishedAtMs = Date.parse(cs.lastState.terminated.finishedAt || '');
            if (Number.isFinite(finishedAtMs) && nowMs - finishedAtMs <= ACTIVE_RESTART_WINDOW_MS) {
              isRecentTermination = true;
            }
            if (isRecentTermination) {
              lastTerminatedReason = cs.lastState.terminated.reason || '';
              lastExitCode = Number(cs.lastState.terminated.exitCode || 0);
            }
          }
          if (isRecentTermination) {
            restarts += rawRestarts;
          }
        }

        let recentLogs = '';
        if (!ready || waitingReason || restarts > 0) {
          const prevLog = await k8sGetRequest(
            `/api/v1/namespaces/${encodeURIComponent(ns)}/pods/${encodeURIComponent(
              meta.name
            )}/log?previous=true&tailLines=30`,
            creds,
            { expectJson: false, timeoutMs: 1500 }
          );
          recentLogs = prevLog || '';
        }

        pods.push({
          namespace: ns,
          name: meta.name || 'pod',
          workloadKind: owner.kind || 'Pod',
          workloadName: owner.name || meta.name || 'pod',
          ready,
          phase: status.phase || 'Unknown',
          restarts,
          waitingReason,
          lastTerminatedReason,
          lastExitCode,
          probeFailureMessage: '',
          recentLogs
        });
      }
    }

    if (eventList && Array.isArray(eventList.items)) {
      const podByName = new Map(pods.filter(p => p.namespace === ns).map(p => [p.name, p]));
      for (const ev of eventList.items.slice(-40)) {
        const evTimeMs = Date.parse(ev.lastTimestamp || ev.eventTime || '');
        if (Number.isFinite(evTimeMs) && Date.now() - evTimeMs > 600000) continue;
        const obj = ev.involvedObject || {};
        if (!matchesWorkloadScope(obj.name || '', {})) continue;
        const msg = String(ev.message || '');
        const targetPod = obj.kind === 'Pod' ? podByName.get(obj.name) : null;
        if (targetPod && (!targetPod.ready || targetPod.restarts > 0) && /probe failed/i.test(msg)) {
          targetPod.probeFailureMessage = msg;
        }
        events.push({
          namespace: ns,
          reason: ev.reason || 'Warning',
          involvedObject: `${String(obj.kind || 'Object').toLowerCase()}/${obj.name || 'unknown'}`,
          message: msg
        });
      }
    }

    if (endpointList && Array.isArray(endpointList.items)) {
      for (const ep of endpointList.items) {
        const epName = (ep.metadata && ep.metadata.name) || '';
        if (!epName || epName.endsWith('-headless') || epName === 'kubernetes') continue;
        if (!matchesWorkloadScope(epName, (ep.metadata && ep.metadata.labels) || {})) continue;
        let readyAddresses = 0;
        let notReadyAddresses = 0;
        for (const sub of Array.isArray(ep.subsets) ? ep.subsets : []) {
          readyAddresses += Array.isArray(sub.addresses) ? sub.addresses.length : 0;
          notReadyAddresses += Array.isArray(sub.notReadyAddresses) ? sub.notReadyAddresses.length : 0;
        }
        if (readyAddresses === 0 && notReadyAddresses > 0) {
          endpoints.push({
            namespace: ns,
            name: epName,
            readyAddresses
          });
        }
      }
    }
  }

  k8sApiReachable = anySucceeded;
  return anySucceeded ? { pods, events, endpoints } : null;
}

const CANONICAL_ANOMALY_KINDS = Object.freeze([
  'EVENT_LOOP_PROBE_STARVATION',
  'CRASH_LOOP_RUNTIME_FAULT',
  'OOM_KILLED_MEMORY_PRESSURE',
  'IMAGE_OR_CONFIG_PULL_BLOCK',
  'REPLICA_READINESS_DEGRADED',
  'SERVICE_ENDPOINT_QUORUM_LOSS',
  'CLUSTER_CONTROL_PLANE_OR_HPA_WARNING',
  'PROMETHEUS_ALERTMANAGER_FIRING'
]);

const CANONICAL_MODEL_TIERS = Object.freeze([
  'sentinel_zero_llm_reflex',
  'reflex_local_qat',
  'k8s_specialist_local',
  'frontier_remediator'
]);

const ESCALATION_MODEL_TIERS = Object.freeze([
  'reflex_local_qat',
  'k8s_specialist_local',
  'frontier_remediator'
]);

const escalationsByTier = {
  reflex_local_qat: 0,
  k8s_specialist_local: 0,
  frontier_remediator: 0
};
let dbrainRecallsTotal = 0;
let bibaTaintsTotal = 0;
let lgnSpillCompressionsTotal = 0;
let webhookAlertsFiringTotal = 0;
let webhookAlertsResolvedTotal = 0;
let monitoredReadyPods = 2;
let monitoredUnreadyPods = 0;
let lastScanDurationMs = 0;

async function runAiopsSentinelCycle() {
  if (scanInFlight) return scanInFlight;
  scanInFlight = (async () => {
    const cycleStartMs = performance.now();
    const k8sSnap = await collectKubernetesSnapshot();
    if (k8sSnap) {
      monitoredReadyPods = k8sSnap.pods.filter(p => p.ready).length;
      monitoredUnreadyPods = k8sSnap.pods.filter(p => !p.ready).length;
    }
    const activeFiringAlerts = recentWebhookAlerts.filter(a => a.status === 'firing');

    let upstreamDbrainCapsules = [];
    const hasPotentialAnomaly =
      activeFiringAlerts.length > 0 ||
      (k8sSnap &&
        (k8sSnap.endpoints.length > 0 ||
          k8sSnap.pods.some(p => !p.ready || p.waitingReason || p.restarts >= 2)));

    if (hasPotentialAnomaly) {
      dbrainRecallsTotal += 1;
      const recallPayload = await postClusterJsonSafe(
        `${DBRAIN_UPSTREAM_URL}/api/dbrain/recall`,
        {
          query: `kubernetes ${ORGAN_ID} crashloopbackoff liveness readiness probe event loop starvation oomkilled`,
          specializations: [...aiopsEngine.KUBERNETES_AIOPS_SPECIALIZATIONS],
          fallbackOnZeroHits: true,
          topK: 6
        },
        {},
        1800
      );
      if (recallPayload && Array.isArray(recallPayload.capsules)) {
        upstreamDbrainCapsules = recallPayload.capsules;
      }
    }

    const evaluation = aiopsEngine.evaluateKubernetesAiopsPipeline({
      clusterName: CLUSTER_NAME,
      watchNamespaces: WATCH_NAMESPACES,
      privacyFence: PRIVACY_FENCE,
      pods: k8sSnap ? k8sSnap.pods : undefined,
      events: k8sSnap ? k8sSnap.events : [],
      endpoints: k8sSnap ? k8sSnap.endpoints : [],
      alerts: activeFiringAlerts,
      upstreamDbrainCapsules
    });

    if (evaluation.preThalamicSecurity.bibaTainted) bibaTaintsTotal += 1;
    if (evaluation.preThalamicSecurity.lgnSpillCompressed) lgnSpillCompressionsTotal += 1;
    const chosenTier = evaluation.escalationDecision.selectedTierId;
    if (
      evaluation.escalationDecision.escalated &&
      Object.prototype.hasOwnProperty.call(escalationsByTier, chosenTier)
    ) {
      escalationsByTier[chosenTier] += 1;
    }

    latestEvaluation = evaluation;
    lastScanTimestamp = new Date().toISOString();
    lastScanDurationMs = Number((performance.now() - cycleStartMs).toFixed(2));

    if (evaluation.escalationDecision.escalated) {
      const nowMs = Date.now();
      const prevSentMs = dispatchedIncidentCooldowns.get(evaluation.incidentId) || 0;
      if (nowMs - prevSentMs > 300000) {
        dispatchedIncidentCooldowns.set(evaluation.incidentId, nowMs);
        if (dispatchedIncidentCooldowns.size > 128) {
          dispatchedIncidentCooldowns.delete(dispatchedIncidentCooldowns.keys().next().value);
        }
        console.log(
          `[${ORGAN_ID}-aiops-sentinel] ESCALATION ${evaluation.incidentId}: status=${evaluation.classification.clusterStatus} tier=${evaluation.escalationDecision.selectedTierId} (${evaluation.escalationDecision.selectedModel}) anomalies=${evaluation.classification.anomaliesCount}`
        );
        if (ESCALATION_WEBHOOK_URL) {
          const bearer = String(process.env.ALERTMANAGER_WEBHOOK_BEARER_TOKEN || '').trim();
          await postClusterJsonSafe(
            ESCALATION_WEBHOOK_URL,
            {
              status: 'firing',
              commonLabels: {
                alertname: 'KubernetesAiopsAutonomousEscalation',
                severity: evaluation.classification.criticalCount > 0 ? 'critical' : 'warning',
                organ: ORGAN_ID,
                incident_id: evaluation.incidentId,
                model_tier: evaluation.escalationDecision.selectedTierId
              },
              commonAnnotations: {
                summary:
                  (evaluation.classification.anomalies[0] &&
                    evaluation.classification.anomalies[0].summary) ||
                  `${SERVICE_NAME} Kubernetes AIOps escalation triggered`
              },
              aiopsEnvelope: evaluation
            },
            bearer ? { Authorization: `Bearer ${bearer}` } : {},
            2000
          );
        }
      }
    }

    return evaluation;
  })().finally(() => {
    scanInFlight = null;
  });
  return scanInFlight;
}

function renderSentinelPrometheusMetrics() {
  const stats = aiopsEngine.getKubernetesAiopsStats();
  const cls = latestEvaluation.classification;
  const slo = cls.fiveNinesSlo;
  const rssBytes = process.memoryUsage().rss;
  const activeTier = latestEvaluation.escalationDecision.selectedTierId;
  const baseLabels = `cluster="${CLUSTER_NAME}",organ="${ORGAN_ID}",service="${SERVICE_NAME}"`;

  const countsByKind = new Map(CANONICAL_ANOMALY_KINDS.map(k => [k, 0]));
  for (const item of cls.anomalies) {
    if (countsByKind.has(item.kind)) {
      countsByKind.set(item.kind, countsByKind.get(item.kind) + 1);
    }
  }

  const anomalyKindLines = CANONICAL_ANOMALY_KINDS.map(
    kind => `aiops_anomalies_by_kind{${baseLabels},kind="${kind}"} ${countsByKind.get(kind)}`
  );
  const activeTierLines = CANONICAL_MODEL_TIERS.map(
    tier => `aiops_model_tier_active{${baseLabels},tier="${tier}"} ${activeTier === tier ? 1 : 0}`
  );
  const escalationTierLines = ESCALATION_MODEL_TIERS.map(
    tier => `aiops_escalations_by_tier_total{${baseLabels},tier="${tier}"} ${escalationsByTier[tier]}`
  );

  return [
    '# HELP aiops_sentinel_up Whether the DBRAIN-K8S-AIOPS-v1.0 Kubernetes sentinel is running (1=up).',
    '# TYPE aiops_sentinel_up gauge',
    `aiops_sentinel_up{${baseLabels},k8s_api_reachable="${k8sApiReachable ? 1 : 0}"} 1`,
    '# HELP aiops_cluster_availability_pct Achieved rolling 30-day availability percentage toward 99.999% target.',
    '# TYPE aiops_cluster_availability_pct gauge',
    `aiops_cluster_availability_pct{${baseLabels}} ${slo.achievedUptimePct}`,
    '# HELP aiops_five_nines_budget_remaining_seconds Remaining 30-day 99.999% error budget in seconds (25.92s full budget).',
    '# TYPE aiops_five_nines_budget_remaining_seconds gauge',
    `aiops_five_nines_budget_remaining_seconds{${baseLabels}} ${slo.remainingErrorBudgetSeconds}`,
    '# HELP aiops_five_nines_budget_consumed_pct Percentage of the 30-day 99.999% error budget consumed.',
    '# TYPE aiops_five_nines_budget_consumed_pct gauge',
    `aiops_five_nines_budget_consumed_pct{${baseLabels}} ${slo.errorBudgetConsumedPct}`,
    '# HELP aiops_zero_downtime_failover_active Whether multi-replica zero-downtime failover is holding (1=holding, 0=quorum outage).',
    '# TYPE aiops_zero_downtime_failover_active gauge',
    `aiops_zero_downtime_failover_active{${baseLabels}} ${cls.zeroDowntimeFailoverHolding ? 1 : 0}`,
    '# HELP aiops_monitored_pods_total Total Kubernetes pods inspected grouped by readiness state.',
    '# TYPE aiops_monitored_pods_total gauge',
    `aiops_monitored_pods_total{${baseLabels},state="ready"} ${monitoredReadyPods}`,
    `aiops_monitored_pods_total{${baseLabels},state="unready"} ${monitoredUnreadyPods}`,
    '# HELP aiops_active_anomalies Total active Kubernetes anomalies detected across watched namespaces.',
    '# TYPE aiops_active_anomalies gauge',
    `aiops_active_anomalies{${baseLabels}} ${cls.anomaliesCount}`,
    '# HELP aiops_critical_anomalies Total critical Kubernetes anomalies requiring specialist/frontier remediation.',
    '# TYPE aiops_critical_anomalies gauge',
    `aiops_critical_anomalies{${baseLabels}} ${cls.criticalCount}`,
    '# HELP aiops_anomalies_by_kind Active Kubernetes anomalies partitioned by DBRAIN-K8S-AIOPS-v1.0 failure class.',
    '# TYPE aiops_anomalies_by_kind gauge',
    ...anomalyKindLines,
    '# HELP aiops_model_tier_active Currently active Thalamic model routing tier (1=active, 0=standby).',
    '# TYPE aiops_model_tier_active gauge',
    ...activeTierLines,
    '# HELP aiops_escalations_by_tier_total Cumulative AIOps escalations grouped by selected Thalamic model tier.',
    '# TYPE aiops_escalations_by_tier_total counter',
    ...escalationTierLines,
    '# HELP aiops_evaluations_total Total Kubernetes AIOps pipeline evaluations executed.',
    '# TYPE aiops_evaluations_total counter',
    `aiops_evaluations_total{${baseLabels}} ${stats.evaluationsTotal}`,
    '# HELP aiops_escalations_total Total Thalamic escalations dispatched to specialized or frontier models.',
    '# TYPE aiops_escalations_total counter',
    `aiops_escalations_total{${baseLabels}} ${stats.escalationsTotal}`,
    '# HELP aiops_dbrain_collective_recalls_total Total live dbrain.to Collective Brain recall queries executed under spec:aiops/kubernetes.',
    '# TYPE aiops_dbrain_collective_recalls_total counter',
    `aiops_dbrain_collective_recalls_total{${baseLabels}} ${dbrainRecallsTotal}`,
    '# HELP aiops_dbrain_recalled_capsules_last Number of matching spec:aiops/kubernetes .aeth capsules recalled on the latest scan.',
    '# TYPE aiops_dbrain_recalled_capsules_last gauge',
    `aiops_dbrain_recalled_capsules_last{${baseLabels}} ${latestEvaluation.collectiveBrainRecall.matchedCount}`,
    '# HELP aiops_pre_thalamic_biba_taints_total Total untrusted pod log / event bundles flagged as Biba-tainted.',
    '# TYPE aiops_pre_thalamic_biba_taints_total counter',
    `aiops_pre_thalamic_biba_taints_total{${baseLabels}} ${bibaTaintsTotal}`,
    '# HELP aiops_lgn_spill_compressions_total Total verbose Kubernetes log bundles compressed into SPL-* observation spills.',
    '# TYPE aiops_lgn_spill_compressions_total counter',
    `aiops_lgn_spill_compressions_total{${baseLabels}} ${lgnSpillCompressionsTotal}`,
    '# HELP aiops_webhook_alerts_received_total Total out-of-band Alertmanager v4 alert items received.',
    '# TYPE aiops_webhook_alerts_received_total counter',
    `aiops_webhook_alerts_received_total{${baseLabels},status="firing"} ${webhookAlertsFiringTotal}`,
    `aiops_webhook_alerts_received_total{${baseLabels},status="resolved"} ${webhookAlertsResolvedTotal}`,
    '# HELP aiops_scan_duration_milliseconds Wall-clock duration in milliseconds of the latest Kubernetes AIOps scan cycle.',
    '# TYPE aiops_scan_duration_milliseconds gauge',
    `aiops_scan_duration_milliseconds{${baseLabels}} ${lastScanDurationMs}`,
    '# HELP aiops_sentinel_rss_bytes Resident memory footprint of the AIOps sentinel in bytes.',
    '# TYPE aiops_sentinel_rss_bytes gauge',
    `aiops_sentinel_rss_bytes{${baseLabels}} ${rssBytes}`,
    ''
  ].join('\n');
}

function readJsonBodyBounded(req, maxBytes = 65536) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        const err = new Error('Payload Too Large');
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (_err) {
        const err = new Error('Invalid JSON payload');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

if (process.argv.includes('--once')) {
  const evaluation = await runAiopsSentinelCycle();
  const report = {
    ok: true,
    mode: 'once',
    organ: ORGAN_ID,
    service: `${ORGAN_ID}-aiops-sentinel`,
    monitoredService: SERVICE_NAME,
    version: pkg.version,
    k8sApiReachable,
    lastScanTimestamp,
    clusterStatus: evaluation.classification.clusterStatus,
    selectedTierId: evaluation.escalationDecision.selectedTierId,
    fiveNinesSlo: evaluation.classification.fiveNinesSlo,
    specialization: evaluation.agentProfile.specialization,
    leaseId: evaluation.agentProfile.alignmentLease.leaseId
  };
  await new Promise(resolve =>
    process.stdout.write(JSON.stringify(report, null, 2) + '\n', resolve)
  );
  process.exit(0);
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store'
};

const server = http.createServer(async (req, res) => {
  const pathname = String(req.url || '/').split('?')[0];
  const sendJson = (code, obj) => {
    const buf = Buffer.from(JSON.stringify(obj), 'utf8');
    res.writeHead(code, {
      ...SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': String(buf.length)
    });
    res.end(buf);
  };

  if (pathname === '/api/health' || pathname === '/healthz') {
    sendJson(200, {
      status: 'ok',
      service: `${ORGAN_ID}-aiops-sentinel`,
      organ: ORGAN_ID,
      monitoredService: SERVICE_NAME,
      protocol: aiopsEngine.KUBERNETES_AIOPS_PIPELINE_PROTOCOL,
      version: pkg.version,
      clusterName: CLUSTER_NAME,
      watchNamespaces: WATCH_NAMESPACES,
      k8sApiReachable,
      lastScanTimestamp,
      clusterStatus: latestEvaluation.classification.clusterStatus,
      rssMiB: Number((process.memoryUsage().rss / 1048576).toFixed(2))
    });
    return;
  }

  if (pathname === '/metrics') {
    const text = renderSentinelPrometheusMetrics();
    const buf = Buffer.from(text, 'utf8');
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
      'Content-Length': String(buf.length)
    });
    res.end(buf);
    return;
  }

  const clientIp = String((req.socket && req.socket.remoteAddress) || '127.0.0.1');
  if (!checkRateLimit(clientIp, req.method === 'POST')) {
    sendJson(429, { error: 'Rate limit exceeded', retryAfterSec: 60 });
    return;
  }

  if (pathname === '/api/aiops/status' && req.method === 'GET') {
    sendJson(200, {
      ok: true,
      organ: ORGAN_ID,
      service: `${ORGAN_ID}-aiops-sentinel`,
      k8sApiReachable,
      lastScanTimestamp,
      evaluation: latestEvaluation
    });
    return;
  }

  if (pathname === '/api/aiops/scan' && req.method === 'POST') {
    const evaluation = await runAiopsSentinelCycle();
    sendJson(200, {
      ok: true,
      organ: ORGAN_ID,
      k8sApiReachable,
      lastScanTimestamp,
      evaluation
    });
    return;
  }

  if (pathname === '/api/aiops/alerts/webhook' && req.method === 'POST') {
    try {
      const configuredBearer = String(process.env.ALERTMANAGER_WEBHOOK_BEARER_TOKEN || '').trim();
      if (configuredBearer) {
        const authHdr = String(req.headers.authorization || '').trim();
        const token = authHdr.toLowerCase().startsWith('bearer ') ? authHdr.slice(7).trim() : '';
        if (!constantTimeEquals(token, configuredBearer)) {
          sendJson(401, { ok: false, error: 'ALERT_WEBHOOK_UNAUTHORIZED' });
          return;
        }
      }
      const body = await readJsonBodyBounded(req);
      const items = Array.isArray(body.alerts) ? body.alerts.slice(0, 32) : [];
      for (const item of items) {
        const alertStatus =
          String(item?.status || body.status || 'firing').toLowerCase() === 'resolved'
            ? 'resolved'
            : 'firing';
        if (alertStatus === 'resolved') webhookAlertsResolvedTotal += 1;
        else webhookAlertsFiringTotal += 1;
        recentWebhookAlerts.unshift({
          status: alertStatus,
          alertname: String(item?.labels?.alertname || body?.commonLabels?.alertname || 'Alert'),
          severity: String(item?.labels?.severity || body?.commonLabels?.severity || 'warning'),
          organ: String(item?.labels?.organ || body?.commonLabels?.organ || ORGAN_ID),
          namespace: String(item?.labels?.namespace || 'dbrain'),
          summary: String(item?.annotations?.summary || body?.commonAnnotations?.summary || '')
        });
      }
      while (recentWebhookAlerts.length > 32) recentWebhookAlerts.pop();
      const evaluation = await runAiopsSentinelCycle();
      sendJson(200, {
        ok: true,
        status: 'AIOPS_ALERT_TRIAGED',
        organ: ORGAN_ID,
        incidentId: evaluation.incidentId,
        clusterStatus: evaluation.classification.clusterStatus,
        selectedTierId: evaluation.escalationDecision.selectedTierId
      });
    } catch (err) {
      sendJson(err.statusCode || 400, { ok: false, error: err.message });
    }
    return;
  }

  sendJson(404, { error: 'Not Found' });
});

server.headersTimeout = 10000;
server.requestTimeout = 15000;
server.keepAliveTimeout = 5000;

await runAiopsSentinelCycle();

server.listen(PORT, () => {
  console.log(
    `[${ORGAN_ID}-aiops-sentinel v${pkg.version}] Watching ${SERVICE_NAME} in [${WATCH_NAMESPACES.join(
      ', '
    )}] on ${CLUSTER_NAME} (http://0.0.0.0:${PORT}, spec:aiops/kubernetes, target=99.999% uptime)`
  );
  setInterval(() => {
    void runAiopsSentinelCycle().catch(err => {
      console.warn(`[${ORGAN_ID}-aiops-sentinel] Watch cycle warning:`, err.message);
    });
  }, POLL_INTERVAL_MS).unref();
});

const shutdown = sig => {
  console.log(`[${ORGAN_ID}-aiops-sentinel] Received ${sig} — shutting down cleanly...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 4000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
