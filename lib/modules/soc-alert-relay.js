'use strict';

const crypto = require('node:crypto');
const dns = require('node:dns');
const net = require('node:net');
const dthalamusEgress = require('../../packages/dthalamus/lib/sandbox/egress-gateway.js');

const SOC_EXTERNAL_CHANNELS = Object.freeze(['slack', 'discord', 'pagerduty', 'generic']);
const SOC_RELAY_OUTCOMES = Object.freeze(['delivered', 'ssrf_blocked', 'failed']);
const DEFAULT_PAGERDUTY_EVENTS_URL = 'https://events.pagerduty.com/v2/enqueue';
const DEFAULT_RELAY_TIMEOUT_MS = 4000;
const FORBIDDEN_CHIA_DAEMON_PORTS = new Set([8555, 8559, 9256, 9257]);

function constantTimeBearerEquals(candidate, secret) {
  const bufA = Buffer.from(String(candidate), 'utf8');
  const bufB = Buffer.from(String(secret), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyNousgentAlertWebhookAuth({
  headers = {},
  bearerTokenSecret = '',
  hmacWebhookSecret = '',
  rawBody = ''
} = {}) {
  const cleanBearer = String(bearerTokenSecret).trim();
  const cleanHmac = String(hmacWebhookSecret).trim();
  const authHeader = String(headers.authorization || '').trim();
  const gotBearer = /^bearer\s+/i.test(authHeader)
    ? authHeader.replace(/^bearer\s+/i, '').trim()
    : '';

  if (cleanBearer && constantTimeBearerEquals(gotBearer, cleanBearer)) {
    return Object.freeze({
      allowed: true,
      statusCode: 200,
      authMode: 'BEARER_TOKEN_VERIFIED',
      code: 'ALERT_WEBHOOK_BEARER_VERIFIED'
    });
  }

  const isExternalIngress = Boolean(
    String(headers['x-forwarded-for'] || '').trim() ||
      String(headers['x-real-ip'] || '').trim()
  );
  if (isExternalIngress) {
    return Object.freeze({
      allowed: false,
      statusCode: 403,
      authMode: 'EXTERNAL_INGRESS_BLOCKED',
      code: 'EXTERNAL_INGRESS_ALERT_WEBHOOK_FORBIDDEN',
      error:
        'External Ingress requests to /api/nousgent/alerts/webhook require valid Authorization: Bearer token.'
    });
  }

  if (cleanBearer) {
    return Object.freeze({
      allowed: false,
      statusCode: 401,
      authMode: 'BEARER_TOKEN_REJECTED',
      code: 'UNAUTHORIZED_ALERT_WEBHOOK',
      error: 'Invalid or missing Authorization: Bearer token for Alertmanager webhook.'
    });
  }

  const gotHmac = String(
    headers['x-alertmanager-signature'] || headers['x-alertmanager-signature-256'] || ''
  )
    .trim()
    .replace(/^sha256=/i, '');

  if (cleanHmac || gotHmac) {
    if (!cleanHmac || !/^[0-9a-fA-F]{64}$/.test(gotHmac)) {
      return Object.freeze({
        allowed: false,
        statusCode: 401,
        authMode: 'HMAC_SIGNATURE_REJECTED',
        code: 'UNAUTHORIZED_ALERT_WEBHOOK',
        error: 'Invalid or missing X-Alertmanager-Signature HMAC.'
      });
    }
    const expectedHmac = crypto
      .createHmac('sha256', cleanHmac)
      .update(String(rawBody), 'utf8')
      .digest('hex');
    if (
      !crypto.timingSafeEqual(
        Buffer.from(expectedHmac, 'hex'),
        Buffer.from(gotHmac.toLowerCase(), 'hex')
      )
    ) {
      return Object.freeze({
        allowed: false,
        statusCode: 401,
        authMode: 'HMAC_SIGNATURE_REJECTED',
        code: 'UNAUTHORIZED_ALERT_WEBHOOK',
        error: 'Invalid or missing X-Alertmanager-Signature HMAC.'
      });
    }
    return Object.freeze({
      allowed: true,
      statusCode: 200,
      authMode: 'HMAC_SHA256_VERIFIED',
      code: 'ALERT_WEBHOOK_HMAC_VERIFIED'
    });
  }

  return Object.freeze({
    allowed: true,
    statusCode: 200,
    authMode: 'IN_CLUSTER_UNAUTHENTICATED',
    code: 'ALERT_WEBHOOK_IN_CLUSTER_ALLOWED'
  });
}

function isForbiddenSocEgressIp(ipStr) {
  const clean = String(ipStr || '').trim().replace(/^\[|\]$/g, '').toLowerCase();
  if (clean.startsWith('::ffff:')) {
    return true;
  }
  return dthalamusEgress.isPrivateOrMetadataIp(clean);
}

async function validateSocOutboundWebhookUrl(
  rawUrl,
  { dnsLookupFn = dns.promises.lookup } = {}
) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return Object.freeze({
      allowed: false,
      code: 'SSRF_OUTBOUND_WEBHOOK_BLOCKED',
      reason: 'INVALID_WEBHOOK_URL'
    });
  }

  if (parsed.protocol !== 'https:') {
    return Object.freeze({
      allowed: false,
      code: 'SSRF_OUTBOUND_WEBHOOK_BLOCKED',
      reason: 'HTTPS_SCHEME_REQUIRED'
    });
  }

  if (parsed.username || parsed.password) {
    return Object.freeze({
      allowed: false,
      code: 'SSRF_OUTBOUND_WEBHOOK_BLOCKED',
      reason: 'CREDENTIALS_IN_URL_FORBIDDEN'
    });
  }

  const effectivePort = parsed.port ? Number(parsed.port) : 443;
  if (FORBIDDEN_CHIA_DAEMON_PORTS.has(effectivePort)) {
    return Object.freeze({
      allowed: false,
      code: 'SSRF_OUTBOUND_WEBHOOK_BLOCKED',
      reason: 'CHIA_DAEMON_PORT_FORBIDDEN'
    });
  }

  const cleanHost = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (cleanHost === 'localhost' || cleanHost.endsWith('.localhost')) {
    return Object.freeze({
      allowed: false,
      code: 'SSRF_OUTBOUND_WEBHOOK_BLOCKED',
      reason: 'LOCALHOST_FORBIDDEN'
    });
  }

  const literalFamily = net.isIP(cleanHost);
  if (literalFamily !== 0) {
    if (isForbiddenSocEgressIp(cleanHost)) {
      return Object.freeze({
        allowed: false,
        code: 'SSRF_OUTBOUND_WEBHOOK_BLOCKED',
        reason: 'PRIVATE_OR_LOOPBACK_IP_FORBIDDEN'
      });
    }
    return Object.freeze({
      allowed: true,
      sanitizedUrl: parsed.toString(),
      hostname: cleanHost,
      pinnedAddress: cleanHost,
      pinnedFamily: literalFamily
    });
  }

  let resolved;
  try {
    resolved = await dnsLookupFn(cleanHost, { verbatim: true });
  } catch (err) {
    return Object.freeze({
      allowed: false,
      code: 'SSRF_OUTBOUND_WEBHOOK_BLOCKED',
      reason: `DNS_LOOKUP_FAILED:${err.message}`
    });
  }

  const resolvedAddr = String(resolved && resolved.address ? resolved.address : '');
  if (isForbiddenSocEgressIp(resolvedAddr)) {
    return Object.freeze({
      allowed: false,
      code: 'SSRF_OUTBOUND_WEBHOOK_BLOCKED',
      reason: 'DNS_REBIND_PRIVATE_OR_METADATA_IP_FORBIDDEN'
    });
  }

  return Object.freeze({
    allowed: true,
    sanitizedUrl: parsed.toString(),
    hostname: cleanHost,
    pinnedAddress: resolvedAddr,
    pinnedFamily: resolved.family === 6 ? 6 : 4
  });
}

function summarizeAlertmanagerEnvelope(alertPayload) {
  const safe =
    alertPayload && typeof alertPayload === 'object' && !Array.isArray(alertPayload)
      ? alertPayload
      : {};
  const alerts = Array.isArray(safe.alerts) ? safe.alerts : [];
  const first =
    alerts[0] && typeof alerts[0] === 'object' ? alerts[0] : {};
  const commonLabels =
    safe.commonLabels && typeof safe.commonLabels === 'object' ? safe.commonLabels : {};
  const commonAnnotations =
    safe.commonAnnotations && typeof safe.commonAnnotations === 'object'
      ? safe.commonAnnotations
      : {};
  const firstLabels =
    first.labels && typeof first.labels === 'object' ? first.labels : {};
  const firstAnnotations =
    first.annotations && typeof first.annotations === 'object' ? first.annotations : {};

  const status =
    String(safe.status || first.status || 'firing').trim().toLowerCase() === 'resolved'
      ? 'resolved'
      : 'firing';
  const alertname = String(
    commonLabels.alertname || firstLabels.alertname || 'SovereignStackAlert'
  );
  const organ = String(commonLabels.organ || firstLabels.organ || 'nousgent');
  const severity = String(
    commonLabels.severity || firstLabels.severity || 'warning'
  ).toLowerCase();
  const summary = String(
    commonAnnotations.summary || firstAnnotations.summary || `${alertname} (${status})`
  );
  const dedupKey = String(safe.groupKey || `${organ}:${alertname}`);
  const alertsCount = alerts.length > 0 ? alerts.length : 1;

  let firingCount = 0;
  let resolvedCount = 0;
  if (alerts.length === 0) {
    if (status === 'resolved') {
      resolvedCount = 1;
    } else {
      firingCount = 1;
    }
  } else {
    for (const item of alerts) {
      const itemStatus =
        String((item && item.status) || status).trim().toLowerCase() === 'resolved'
          ? 'resolved'
          : 'firing';
      if (itemStatus === 'resolved') {
        resolvedCount += 1;
      } else {
        firingCount += 1;
      }
    }
  }

  return Object.freeze({
    raw: safe,
    status,
    alertname,
    organ,
    severity,
    summary,
    dedupKey,
    alertsCount,
    firingCount,
    resolvedCount
  });
}

function formatSocChannelPayload(channel, alertPayload, { routingKey = '' } = {}) {
  const info = summarizeAlertmanagerEnvelope(alertPayload);
  if (channel === 'slack') {
    const color =
      info.status === 'resolved'
        ? 'good'
        : info.severity === 'critical'
        ? 'danger'
        : 'warning';
    return {
      text: `[${info.status.toUpperCase()}] ${info.alertname} (${info.organ} · ${info.severity}): ${info.summary}`,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*[${info.status.toUpperCase()}] ${info.alertname}*\n• *Organ:* \`${info.organ}\`  • *Severity:* \`${info.severity}\`  • *Alerts:* \`${info.alertsCount}\`\n${info.summary}`
          }
        }
      ],
      attachments: [
        {
          color,
          fallback: `[${info.status.toUpperCase()}] ${info.alertname}: ${info.summary}`
        }
      ]
    };
  }

  if (channel === 'discord') {
    const embedColor =
      info.status === 'resolved'
        ? 5763719
        : info.severity === 'critical'
        ? 15548997
        : 16705372;
    return {
      username: 'NOUSGENT SOC',
      content: `[${info.status.toUpperCase()}] **${info.alertname}** (\`${info.organ}\` · \`${info.severity}\`)`,
      embeds: [
        {
          title: `[${info.status.toUpperCase()}] ${info.alertname}`,
          description: info.summary,
          color: embedColor,
          fields: [
            { name: 'Organ', value: info.organ, inline: true },
            { name: 'Severity', value: info.severity, inline: true },
            { name: 'Alerts', value: String(info.alertsCount), inline: true }
          ]
        }
      ]
    };
  }

  if (channel === 'pagerduty') {
    const pdSeverity =
      info.severity === 'critical' || info.severity === 'warning' || info.severity === 'info'
        ? info.severity
        : 'error';
    return {
      routing_key: String(routingKey),
      event_action: info.status === 'resolved' ? 'resolve' : 'trigger',
      dedup_key: info.dedupKey,
      payload: {
        summary: `[${info.organ}] ${info.alertname}: ${info.summary}`.slice(0, 1024),
        source: 'nousgent.ai-central-soc',
        severity: pdSeverity,
        custom_details: {
          organ: info.organ,
          status: info.status,
          alertsCount: info.alertsCount
        }
      }
    };
  }

  return info.raw;
}

async function defaultSocWebhookTransport({
  url,
  payload,
  timeoutMs,
  pinnedAddress,
  pinnedFamily,
  transportOverride = null
}) {
  const res = await dthalamusEgress.defaultUpstreamRequest({
    targetUrl: url,
    method: 'POST',
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'user-agent': 'nousgent-soc-relay/1.28.0'
    },
    bodyText: JSON.stringify(payload),
    timeoutMs,
    enforcePublicEgressDns: true,
    dnsLookupFn: async () => ({ address: pinnedAddress, family: pinnedFamily }),
    transportOverride
  });
  return { status: res.status, bodyText: res.bodyText };
}

function createNousgentSocAlertRelay(options = {}) {
  const defaultTimeoutMs = Math.max(
    250,
    Math.trunc(Number(options.timeoutMs || DEFAULT_RELAY_TIMEOUT_MS))
  );
  const defaultDnsLookupFn = options.dnsLookupFn || dns.promises.lookup;
  const defaultTransportFn = options.transportFn || defaultSocWebhookTransport;
  const defaultPagerDutyUrl = String(
    options.pagerDutyEventsUrl || DEFAULT_PAGERDUTY_EVENTS_URL
  );

  const counters = {};
  for (const ch of SOC_EXTERNAL_CHANNELS) {
    counters[ch] = { delivered: 0, ssrf_blocked: 0, failed: 0 };
  }
  const webhookReceived = { firing: 0, resolved: 0 };

  function resolveConfiguredChannels(envObj, pagerDutyUrl) {
    const slackUrl = String(envObj.ALERT_SLACK_WEBHOOK_URL || '').trim();
    const discordUrl = String(envObj.ALERT_DISCORD_WEBHOOK_URL || '').trim();
    const pdRoutingKey = String(envObj.ALERT_PAGERDUTY_ROUTING_KEY || '').trim();
    const genericUrl = String(envObj.ALERT_GENERIC_WEBHOOK_URL || '').trim();

    const targets = [];
    if (slackUrl) {
      targets.push({ channel: 'slack', targetUrl: slackUrl, routingKey: '' });
    }
    if (discordUrl) {
      targets.push({ channel: 'discord', targetUrl: discordUrl, routingKey: '' });
    }
    if (pdRoutingKey) {
      targets.push({
        channel: 'pagerduty',
        targetUrl: pagerDutyUrl,
        routingKey: pdRoutingKey
      });
    }
    if (genericUrl) {
      targets.push({ channel: 'generic', targetUrl: genericUrl, routingKey: '' });
    }
    return targets;
  }

  async function relayAlertPayload(alertPayload, runtimeOpts = {}) {
    const summary = summarizeAlertmanagerEnvelope(alertPayload);
    webhookReceived.firing += summary.firingCount;
    webhookReceived.resolved += summary.resolvedCount;

    const envObj = runtimeOpts.env || options.env || process.env;
    const pagerDutyUrl = String(runtimeOpts.pagerDutyEventsUrl || defaultPagerDutyUrl);
    const configured = resolveConfiguredChannels(envObj, pagerDutyUrl);

    if (configured.length === 0) {
      return Object.freeze({
        configuredChannels: Object.freeze([]),
        delivered: 0,
        skipped: true
      });
    }

    const dnsLookupFn = runtimeOpts.dnsLookupFn || defaultDnsLookupFn;
    const transportFn = runtimeOpts.transportFn || defaultTransportFn;
    const timeoutMs = Math.max(
      250,
      Math.trunc(Number(runtimeOpts.timeoutMs || defaultTimeoutMs))
    );

    const results = await Promise.all(
      configured.map(async (target) => {
        const guard = await validateSocOutboundWebhookUrl(target.targetUrl, {
          dnsLookupFn
        });
        if (!guard.allowed) {
          counters[target.channel].ssrf_blocked += 1;
          return Object.freeze({
            channel: target.channel,
            outcome: 'ssrf_blocked',
            delivered: false,
            status: 403,
            reason: guard.reason
          });
        }

        const formattedPayload = formatSocChannelPayload(
          target.channel,
          alertPayload,
          { routingKey: target.routingKey }
        );

        try {
          const resp = await transportFn({
            channel: target.channel,
            url: guard.sanitizedUrl,
            payload: formattedPayload,
            timeoutMs,
            pinnedAddress: guard.pinnedAddress,
            pinnedFamily: guard.pinnedFamily
          });
          const status = Number(resp && resp.status ? resp.status : 502);
          if (status >= 200 && status < 300) {
            counters[target.channel].delivered += 1;
            return Object.freeze({
              channel: target.channel,
              outcome: 'delivered',
              delivered: true,
              status
            });
          }
          counters[target.channel].failed += 1;
          return Object.freeze({
            channel: target.channel,
            outcome: 'failed',
            delivered: false,
            status,
            error: `HTTP_${status}`
          });
        } catch (err) {
          counters[target.channel].failed += 1;
          return Object.freeze({
            channel: target.channel,
            outcome: 'failed',
            delivered: false,
            status: 502,
            error: String(err && err.message ? err.message : err)
          });
        }
      })
    );

    const delivered = results.filter((r) => r.delivered).length;
    return Object.freeze({
      configuredChannels: Object.freeze(configured.map((c) => c.channel)),
      delivered,
      skipped: false,
      results: Object.freeze(results)
    });
  }

  function getStats() {
    const byChannel = {};
    for (const ch of SOC_EXTERNAL_CHANNELS) {
      byChannel[ch] = Object.freeze({ ...counters[ch] });
    }
    return Object.freeze({
      relaysByChannel: Object.freeze(byChannel),
      webhookReceived: Object.freeze({ ...webhookReceived })
    });
  }

  function renderRelayPrometheusLines() {
    const lines = [
      '# HELP nousgent_external_alert_relays_total Central SOC outbound external notification fan-out relays by channel and outcome.',
      '# TYPE nousgent_external_alert_relays_total counter'
    ];
    for (const ch of SOC_EXTERNAL_CHANNELS) {
      for (const outcome of SOC_RELAY_OUTCOMES) {
        lines.push(
          `nousgent_external_alert_relays_total{channel="${ch}",outcome="${outcome}"} ${counters[ch][outcome]}`
        );
      }
    }
    lines.push(
      '# HELP nousgent_alerts_webhook_received_total Verified Alertmanager v4 alerts received by nousgent-web central SOC sink grouped by status.',
      '# TYPE nousgent_alerts_webhook_received_total counter',
      `nousgent_alerts_webhook_received_total{status="firing"} ${webhookReceived.firing}`,
      `nousgent_alerts_webhook_received_total{status="resolved"} ${webhookReceived.resolved}`
    );
    return lines;
  }

  return Object.freeze({
    relayAlertPayload,
    getStats,
    renderRelayPrometheusLines
  });
}

module.exports = Object.freeze({
  SOC_EXTERNAL_CHANNELS,
  SOC_RELAY_OUTCOMES,
  DEFAULT_PAGERDUTY_EVENTS_URL,
  DEFAULT_RELAY_TIMEOUT_MS,
  FORBIDDEN_CHIA_DAEMON_PORTS,
  verifyNousgentAlertWebhookAuth,
  isForbiddenSocEgressIp,
  validateSocOutboundWebhookUrl,
  summarizeAlertmanagerEnvelope,
  formatSocChannelPayload,
  defaultSocWebhookTransport,
  createNousgentSocAlertRelay
});
