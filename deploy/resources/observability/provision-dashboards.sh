#!/usr/bin/env bash
# ==============================================================================
# nousgent.ai — Grafana Dashboard & Alert Rule Provisioner -> Central 'monitoring'
# ==============================================================================
set -euo pipefail

OBS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DRY_RUN=false
if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN=true
fi

DASH_CM_YAML="$(
  kubectl create configmap grafana-dashboard-nousgent \
    -n monitoring \
    --from-file=grafana-nousgent-soc-dashboard.json="${OBS_DIR}/grafana-nousgent-soc-dashboard.json" \
    --from-file=grafana-nousgent-k8s-aiops-dashboard.json="${OBS_DIR}/grafana-nousgent-k8s-aiops-dashboard.json" \
    --dry-run=client -o yaml \
  | kubectl label --local -f - grafana_dashboard="1" app.kubernetes.io/part-of="nousgent" -o yaml \
  | kubectl annotate --local -f - grafana_folder="08 - nousgent.ai (Orbital Cleanroom ASI)" -o yaml
)"

RULE_CM_YAML="$(
  kubectl create configmap prometheus-rules-nousgent \
    -n monitoring \
    --from-file=prometheus-nousgent-alerts.yaml="${OBS_DIR}/prometheus-nousgent-alerts.yaml" \
    --from-file=prometheus-nousgent-aiops-alerts.yaml="${OBS_DIR}/prometheus-nousgent-aiops-alerts.yaml" \
    --dry-run=client -o yaml \
  | kubectl label --local -f - prometheus_rule="1" app.kubernetes.io/part-of="nousgent" -o yaml
)"

if [[ "$DRY_RUN" == "true" ]]; then
  echo "$DASH_CM_YAML"
  echo "---"
  echo "$RULE_CM_YAML"
  exit 0
fi

# Clean up any standalone per-organ Grafana/Prometheus/Alertmanager pods in 'dbrain'
kubectl delete deployment nousgent-grafana nousgent-prometheus nousgent-alertmanager -n dbrain --ignore-not-found=true >/dev/null 2>&1 || true
kubectl delete service nousgent-grafana nousgent-prometheus nousgent-alertmanager -n dbrain --ignore-not-found=true >/dev/null 2>&1 || true

echo "$DASH_CM_YAML" | kubectl apply -f -
echo "$RULE_CM_YAML" | kubectl apply -f -
echo "✓ Provisioned nousgent.ai Grafana dashboard(s) into central 'monitoring' stack (08 - nousgent.ai (Orbital Cleanroom ASI))"
