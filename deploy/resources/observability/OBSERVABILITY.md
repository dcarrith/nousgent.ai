# `nousgent.ai` — Consolidated Grafana & Prometheus Observability Guide

This directory contains the Grafana dashboard provisioning JSON(s) and Prometheus alert rules for **`nousgent.ai`**, deployed into the **single consolidated `monitoring` stack** (`https://grafana.cerebreal.ai` / `https://grafana.higgs.global`) whose core Kubernetes manifests live in `/Users/dcarrith/Repositories/cerebrealai/deploy/resources/monitoring/` (`iscerebrealai-deployer`).

---

## 1. Provisioned Artifacts

### Grafana Dashboards (`ConfigMap/grafana-dashboard-nousgent`, folder `08 - nousgent.ai (Orbital Cleanroom ASI)`)
- `grafana-nousgent-soc-dashboard.json`

### Prometheus Alert Rules
- `prometheus-nousgent-alerts.yaml` — Provisioned as `ConfigMap/prometheus-rules-nousgent` (`prometheus_rule="1"`) and hot-reloaded by Prometheus `rules-sidecar`.

---

## 2. Automatic Deployment via `nousgent-deployer`

Running the project's standard deployment script automatically executes `provision-dashboards.sh`, publishing labeled `ConfigMap`s (`grafana_dashboard="1"` and `prometheus_rule="1"`) to namespace `monitoring` where `k8s-sidecar` hot-loads them within `<= 10s` with **zero pod restarts**:

```bash
bash /Users/dcarrith/Repositories/nousgent.ai/deploy/scripts/deploy.sh --cluster kind-kind
```

---

## 3. Standalone Dashboard / Alert Update (For Humans & AI Agents)

To validate or push dashboard/alert changes without rebuilding `nousgent.ai` containers:

```bash
# 1. Dry-run YAML preview:
bash /Users/dcarrith/Repositories/nousgent.ai/deploy/resources/observability/provision-dashboards.sh --dry-run

# 2. Apply to the live consolidated monitoring stack:
bash /Users/dcarrith/Repositories/nousgent.ai/deploy/resources/observability/provision-dashboards.sh
```

---

## 4. Accessing the Consolidated Grafana UI

- **Primary URL**: `https://grafana.cerebreal.ai` → **Dashboards** → **`08 - nousgent.ai (Orbital Cleanroom ASI)`**
- **Secondary URL**: `https://grafana.higgs.global`
- **Local Port-Forward**:
  ```bash
  kubectl port-forward -n monitoring svc/grafana-service 3700:3000
  # Open http://localhost:3700
  ```
