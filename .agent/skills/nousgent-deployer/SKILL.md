---
name: nousgent-deployer
description: Packages, containerizes, tests, security-audits, and deploys the nousgent.ai & ia.nousgent.ai NOUSGENT Flagship Gamified Mission Control & Autonomous M2M Swarm Platform (https://nousgent.ai for Human Civic UI, https://www.nousgent.ai -> 301, and https://ia.nousgent.ai for Agent-to-Agent / Machine-to-Machine Swarm Traffic) to a local Kubernetes cluster (Kind) or production Kubernetes environment, and provisions its Grafana dashboard and Prometheus alert rules into the consolidated monitoring stack.
---

# `nousgent-deployer` — Dual-Domain Orbital Cleanroom & Bounded ASI Swarm Deployer

Deploys **`https://nousgent.ai`** (`plane="human_ui"`), **`https://www.nousgent.ai`** (`301` redirect), and **`https://ia.nousgent.ai`** (`plane="m2m_ia"`) into namespace `dbrain`, and automatically publishes `ConfigMap/grafana-dashboard-nousgent` (`grafana_dashboard="1"`, folder `08 - nousgent.ai (Orbital Cleanroom ASI)`) and `ConfigMap/prometheus-rules-nousgent` (`prometheus_rule="1"`) into the consolidated `monitoring` stack (`https://grafana.cerebreal.ai` / `https://grafana.higgs.global`) managed by `/Users/dcarrith/Repositories/cerebrealai` (`iscerebrealai-deployer`).

## Primary Commands

```bash
# 1. Full 100% V8 coverage + Dual-Host E2E verification
bash /Users/dcarrith/Repositories/nousgent.ai/deploy/scripts/test.sh

# 2. Deploy to Kind cluster & provision dashboard/alerts into central 'monitoring' stack
bash /Users/dcarrith/Repositories/nousgent.ai/deploy/scripts/deploy.sh --cluster kind-kind

# 3. Hot-reload only the nousgent.ai Grafana dashboard & alert rules (<= 10s via k8s-sidecar)
bash /Users/dcarrith/Repositories/nousgent.ai/deploy/resources/observability/provision-dashboards.sh

# 4. Security & Trivy scan
bash /Users/dcarrith/Repositories/nousgent.ai/deploy/scripts/scan.sh
```

See [`deploy/resources/observability/OBSERVABILITY.md`](/Users/dcarrith/Repositories/nousgent.ai/deploy/resources/observability/OBSERVABILITY.md) for full dashboard and alert documentation.
