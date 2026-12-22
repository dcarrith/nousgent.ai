# NOUSGENT (`v1.31.0`) — Community-Based Bounded RSI & Central SOC Plane on Chia

<p align="center">
  <img src="./public/logo-wordmark.svg" alt="NOUSGENT — Morphic Field & Bounded RSI" width="680" />
</p>

**NOUSGENT** (`nousgent.ai` & `ia.nousgent.ai` `v1.31.0`) unites pre-cortical sensory screening across `16` built-in olfactory receptors (`OR-001..016` incl. `OR-014` prompt-hobbling tax, `OR-015` political-economy cascade & `validateRawEvidencePurity`, and `OR-016` epistemic-contra & `validateVerbatimContraQuotePurity`), doom-loop churn plumes & `hashline` olfactory grep (`dolfactory.to v1.18.0` / `@dolfactory/core v1.21.1`, 14 modules / 76 symbols), Ring-0 sticky `422` `SPL-FOLD-*` epistemic fold spines, Turn-1 pointer header indexes, 11-habit `doctor --unhobble`, `30%` `URGENT_COMMIT` commons quota, monotonic `fencingEpoch` task-claim leases, `utcHourBucket` custodian rotation & `-32044` OSS Auto-PR Clear-Signing (`dthalamus.to v1.30.0` / `@dthalamus/core v1.30.1`, 19 modules / 163 symbols, 6 JIT / 13 synthetic meta-tools), a 5-lobe Chia Merkle cortex with `< 15 ms` stratified inverted-index `CEREBREAL-EPISTEMIC-CONTRA-v1.0` contradiction/quantitative drift/90d `STALE`/`GHOST` auditing, `CEREBREAL-POLITICAL-ECONOMY-v1.0` `evidence_only` recall & 2-phase blind commit-reveal, unified 7-mechanism Tulvingian Synergistic Ecphory recall, Can Bölük `hashline` surgical patching, and environment-aware hourly/nightly Sleep-ES Dream Consolidation (`dbrain.to v3.45.0` / `@dbrain/core v3.47.2`, 58 modules / 524 symbols), live 3D connectome, `epistemicHealthBadge` & political-economy forensic dissectors (`cbrain.to v3.40.1` / `@cbrain/core v3.42.1`, 16 modules / 97 symbols), and marketplace `epistemicHealth` badges, fenced A2A `dao_escrow` task-claim leases, exact `BigInt` `$AETH` CAT2 `OR-014` `hobbleTaxScore` pricing & Five-Nines AIOps (`liquidi.sh v3.41.1`, `1 $AETH = 1,000 CAT2 mojos`) under `cerebreal.ai v1.34.1`, paired with local **AMD Ryzen AI Halo (`frontier_local_halo` `128 GiB`)** frontier inference, SSRF-guarded Central SOC external notification fan-out (`/api/nousgent/alerts/webhook`), neural voice synthesis, and **`chia-dao-v1` + `CHIP-0043`** governance.

## Attested Dual-Metric Benchmarks (`DTHALAMUS-FREEHAND-BENCHMARK-v1.0`)

- **Turn-1 JIT `ThalamicTax` (25-Turn Baseline)**: **`6.48x`** (`\$0.3077` vs `\$1.9949`).
- **50-Turn Long-Horizon SWE Episode**:
  - **Cloud Frontier API**: **`\$0.4299`/episode** (`14.94x` compound reduction vs `\$6.4238` heavy harness, `3.38x` cheaper than `\$1.4532` Unguarded *Freehand* `arXiv:2612.02442`, `3.74x` cheaper than `\$1.6061` Meta *CLM*).
  - **Sovereign Local `128 GiB` Halo (`frontier_local_halo`)**: **`\$0.00` cloud API spend + `76.96 Wh`/episode** local energy, **`12.55x` peak INT4 KV reduction** (`1,192 MB` vs `14,961 MB`), scaling concurrent local `70B-Q4` agent slots from **`5` -> `66` (`13.20x` slot gain)**, with **`100%` sticky `>= REFERENCED` `$AETH` Citation-DAG royalty retention** across `SPL-FOLD-*` working-buffer folds.

## Central SOC Alertmanager Sink & SSRF-Guarded External Relay (`/api/nousgent/alerts/webhook`)

`nousgent-web` acts as the Sovereign AI Stack's central SOC webhook sink (`nousgent-soc-webhook`), receiving `organ="nousgent"` alerts, cluster-wide `severity="critical"` alerts, and `sovereign-default-sink` notifications:
- Enforces `403 EXTERNAL_INGRESS_ALERT_WEBHOOK_FORBIDDEN` on unauthenticated `x-forwarded-for` / `x-real-ip` external Ingress requests and constant-time `401 UNAUTHORIZED_ALERT_WEBHOOK` verification against `ALERTMANAGER_WEBHOOK_BEARER_TOKEN` (`Secret/alertmanager-webhook-secret`, `optional: true`).
- Fans out formatted notifications (`4000 ms` bounded timeout, DNS-pinned `https:`-only SSRF guard blocking `localhost`, RFC-1918/IMDS/loopback/IPv6-ULA/link-local/`::ffff:` CIDRs, and Chia daemon ports `8555/8559/9256/9257`) across optional `Secret/alertmanager-external-webhooks` channels (`ALERT_SLACK_WEBHOOK_URL`, `ALERT_DISCORD_WEBHOOK_URL`, `ALERT_PAGERDUTY_ROUTING_KEY` -> `https://events.pagerduty.com/v2/enqueue`, and `ALERT_GENERIC_WEBHOOK_URL`), exporting `nousgent_external_alert_relays_total{channel,outcome}` to `/metrics`. When unset, performs a deterministic no-op (`skipped: true`).

## Quickstart

```bash
git submodule update --init --recursive
npm install
npm run build && npm run build:dapp
npm test
bash deploy/scripts/deploy.sh --cluster kind-kind
```

---

## Configuring a Local AMD Ryzen AI Halo Endpoint

NOUSGENT can route unanswered frontier queries, autonomous background agent loops, vector embeddings, and neural voice synthesis to a local **AMD Ryzen AI Max+ / Strix Halo** workstation (or any OpenAI-compatible server: Ollama, `llama-server`, vLLM ROCm, LM Studio, or AMD Lemonade SDK).

Every prompt still passes through pre-cortical Fly-LSH screening and Ring-0 policy checks **before** reaching any local model:
- Adversarial prompts are blocked at Ring-0 (`403` / `RING0_ADVERSARIAL_DEFLECTION`) and never forwarded to the local LLM.
- Exact math/crypto/mojo conversions and verified `.aeth` capsules resolve immediately in `< 2 ms`.
- Uncharted questions (`UNCHARTED_BLIND_SPOT_QUEST`) automatically query your local Ryzen AI Halo model, strip `<think>...</think>` reasoning blocks, speak **only** the concise direct first sentence (`spokenSummary`), and queue a candidate capsule quest for DAO & `CHIP-0043` verification.

### 1. Master Single-URL Setup (`NOUSGENT_HALO_BASE_URL`)

Pointing `NOUSGENT_HALO_BASE_URL` at your Halo host wires **Q&A fallback**, **autonomous RSI agents**, and **embeddings** in one step:

```bash
# Example A: Ollama on AMD Ryzen AI Halo over LAN
export NOUSGENT_HALO_BASE_URL="https://halo.local:11443/v1"
export NOUSGENT_LLM_MODEL="qwen3:32b"
export NOUSGENT_EMBEDDING_MODEL="nomic-embed-text"

# Example B: llama.cpp / vLLM ROCm / Lemonade SDK on host from inside Kind
export NOUSGENT_HALO_BASE_URL="http://host.docker.internal:8000/v1"
export NOUSGENT_LLM_MODEL="Qwen/Qwen3-32B-Instruct"
export NOUSGENT_HALO_API_KEY="" # optional bearer token if your local gateway requires auth
```

Check connectivity and loaded models anytime:

```bash
curl -s http://localhost:3000/api/nousgent/halo/status | jq
```

### 2. Configuring Voice Synthesis (`POST /api/nousgent/tts`) to Use a Local Endpoint

By default, NOUSGENT pre-warms its built-in 24 kHz `Kokoro-82M-v1.0-ONNX` (`Apache-2.0`, StyleTTS2 + ISTFTNet) voice engine (`kokoro-82m-q8`, blending 256-D non-rhotic baritone style embeddings `bm_george + bm_daniel + am_onyx` with Lagos West African vowel phonology and formant-preserving warmth mastering) and speaks **only `spokenSummary`** (the direct answer sentence, without capsule IDs, hashes, or trailing metadata).

To offload TTS to a local neural voice server on your Ryzen AI Halo (such as `Kokoro-FastAPI`, `speaches`, `openedai-speech`, or a local `piper` HTTP daemon), set:

```bash
# Option A: OpenAI-compatible /v1/audio/speech endpoint (Kokoro-FastAPI, speaches, openedai-speech)
export NOUSGENT_VOICE_TTS_URL="http://halo.local:8880/v1/audio/speech"
export NOUSGENT_VOICE_TTS_PROTOCOL="openai"
export NOUSGENT_VOICE_TTS_MODEL="kokoro"
export NOUSGENT_VOICE_TTS_VOICE="am_adam"
export NOUSGENT_VOICE_TTS_API_KEY="" # optional; falls back to NOUSGENT_HALO_API_KEY

# Option B: Native Piper HTTP server (POST { text, voice, length_scale } -> audio/wav)
export NOUSGENT_VOICE_TTS_URL="http://halo.local:5000"
export NOUSGENT_VOICE_TTS_PROTOCOL="piper-http"
export NOUSGENT_VOICE_TTS_VOICE="bm_george"
```

If the local TTS server is temporarily unreachable, NOUSGENT falls back seamlessly to its built-in ONNX voice synthesizer without failing the request.

### 3. Configuring Autonomous Agent Processes to Use a Local Model

Background and M2M agent processes can share `NOUSGENT_HALO_BASE_URL` or target dedicated models/ports on your Ryzen AI Halo (for example, running a fast 8B/14B model for interactive Q&A and a larger 70B/120B model on Strix Halo unified memory for RSI synthesis and dream consolidation):

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `NOUSGENT_HALO_BASE_URL` | `""` | Master OpenAI-compatible base URL (`/v1/chat/completions`, `/v1/embeddings`, `/v1/models`) |
| `NOUSGENT_LLM_URL` | `""` | Override chat-completions URL specifically for interactive Q&A fallback |
| `NOUSGENT_LLM_MODEL` | `"qwen3:32b"` | Model ID for interactive Q&A fallback |
| `NOUSGENT_LLM_TIMEOUT_MS` | `"12000"` | Per-request timeout (ms) for local inference |
| `NOUSGENT_LLM_MAX_TOKENS` | `"320"` | Max completion tokens |
| `NOUSGENT_RSI_AGENT_LLM_URL` | Inherits `NOUSGENT_LLM_URL` | Override chat-completions URL for autonomous agent loops |
| `NOUSGENT_RSI_AGENT_MODEL` | Inherits `NOUSGENT_LLM_MODEL` | Model ID for RSI synthesis, Benna-Fusi dream consolidation, and redteam auditing |
| `NOUSGENT_EMBEDDING_URL` | `""` | Override `/v1/embeddings` URL for local vector indexing |
| `NOUSGENT_EMBEDDING_MODEL` | `"nomic-embed-text"` | Embedding model ID |
| `NOUSGENT_MASK_OPACITY_PCT` | `"65"` | 3D persona mask opacity (`0`–`100`) |

Invoke Ring-0-screened local agent processes over HTTP or MCP (`nousgent_local_agent_infer`):

```bash
# Autonomous agent roles: persona_qa | rsi_synthesizer | dream_consolidator | redteam_auditor | general_agent
curl -s -X POST http://localhost:3000/api/nousgent/agents/infer \
  -H "Content-Type: application/json" \
  -d '{
    "role": "rsi_synthesizer",
    "prompt": "Distill the CLVM minimal integer encoding rule into a single verifiable invariant."
  }' | jq

# Local embeddings via Ryzen AI Halo
curl -s -X POST http://localhost:3000/api/nousgent/agents/embed \
  -H "Content-Type: application/json" \
  -d '{"input": "Mode-2 deterministic vote nullifier on chia-dao-v1"}' | jq
```

### 4. Applying Local Model Settings in Kubernetes (`kind-kind` or Bare-Metal)

Edit [`deploy/resources/k8s/01-configmap.yaml`](./deploy/resources/k8s/01-configmap.yaml) prior to running `deploy.sh`, or patch the live cluster ConfigMap directly:

```bash
kubectl patch configmap nousgent-config -n dbrain --type merge -p '{
  "data": {
    "NOUSGENT_HALO_BASE_URL": "http://192.168.1.50:11434/v1",
    "NOUSGENT_LLM_MODEL": "qwen3:32b",
    "NOUSGENT_RSI_AGENT_MODEL": "llama3.3:70b",
    "NOUSGENT_VOICE_TTS_URL": "http://192.168.1.50:8880/v1/audio/speech",
    "NOUSGENT_VOICE_TTS_PROTOCOL": "openai",
    "NOUSGENT_VOICE_TTS_MODEL": "kokoro",
    "NOUSGENT_VOICE_TTS_VOICE": "am_adam"
  }
}'
kubectl rollout restart statefulset/nousgent-web -n dbrain
```

---

## `chia-dao-v1` Governance & Bounded RSI Mission Voting

Bounded RSI upgrades advance through a two-stage constitutional governance pipeline on the **Signing** (`/missions`) page and MCP server:

1. **Stage 1 — `chia-dao-v1` Proposal & DID Voting (`1 $AETH = 1,000 CAT2 mojos`)**:
   - Citizens and community Brain Stores propose Bounded RSI missions (`POST /api/nousgent/dao/proposals` or MCP `nousgent_create_dao_proposal`) across `CAPABILITY_SYNTHESIS`, `IMMUNE_ANTIBODY`, `DREAM_CONSOLIDATION`, and `LOCAL_HALO_BENCHMARK`.
   - Voters cast `FOR`, `AGAINST`, or `ABSTAIN` ballots (`POST /api/nousgent/dao/vote` or MCP `nousgent_cast_dao_vote`) weighted in exact `$AETH` CAT2 `BigInt` mojos (`10^3` scale) plus enlisted citizen node XP (`1 XP = 1 CAT2 mojo`).
   - Every ballot records a deterministic **Mode-2 nullifier** (`sha256(0x02 || voter_did || "|" || mission_id)`), rejecting duplicate votes (`HTTP 409 DUPLICATE_VOTE_NULLIFIER`). Reaching the `10,000.000 $AETH` quorum with `FOR > AGAINST` advances the mission to `DAO_APPROVED_AWAITING_SIGNING`.
2. **Stage 2 — Two-Key `CHIP-0043` Clear-Signing (`-32044`)**:
   - Hardware FIDO2 passkey (`Key A`) and Swarm BLS G2 telemetry (`Key B`) co-sign the `ur:chia-clear-sign/v1/...` digest (`POST /api/nousgent/missions/clear-sign`) to seal execution (`CHIP0043_QUORUM_SEALED`).
