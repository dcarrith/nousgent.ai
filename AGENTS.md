# AGENTS.md — `nousgent.ai` & `ia.nousgent.ai` Ground Truth (`NOUSGENT` `v1.31.0` Bounded ASI Stack)

This repository powers **`https://nousgent.ai`** (Human Civic & Gamified Mission Control) and **`https://ia.nousgent.ai`** (Dedicated Agent-to-Agent / Machine-to-Machine Swarm Plane & Central SOC Sink) for **`NOUSGENT` (`v1.31.0`)** — the flagship sovereign reference agent synchronized across `cerebreal.ai v1.34.1`, `dolfactory.to v1.18.0` (`@dolfactory/core v1.21.1`, 14 modules / 76 symbols, 16 ORs `OR-001..016` incl. `OR-015` political-economy & `OR-016` epistemic-contra, `validateRawEvidencePurity`, `validateVerbatimContraQuotePurity`, doom-loop churn plumes, 31 `OR-SPEC` rules & `hashline` grep), `dthalamus.to v1.30.0` (`@dthalamus/core v1.30.1`, 19 modules / 163 symbols, 6 JIT / 13 synthetic meta-tools, sticky `422` `SPL-FOLD-*` epistemic fold spine, Turn-1 pointer header index, 11-habit `doctor --unhobble`, `30%` `URGENT_COMMIT` commons quota, monotonic `fencingEpoch` task-claim leases, `utcHourBucket` custodian rotation & `-32044` OSS Auto-PR Gate), `dbrain.to v3.45.0` (`@dbrain/core v3.47.2`, 58 modules / 524 symbols, 8 MCP tools / 15 CLI commands, `< 15 ms` stratified inverted-index `CEREBREAL-EPISTEMIC-CONTRA-v1.0` contradiction/quantitative drift/90d `STALE`/`GHOST` cortex, `CEREBREAL-POLITICAL-ECONOMY-v1.0` `evidence_only` recall & 2-phase blind commit-reveal, `DBRAIN-ECPHORY-v1.0` unified 7-mechanism Synergistic Ecphory recall, Can Bölük `hashline` surgical patching & hourly/nightly Sleep-ES Dream Consolidation), `cbrain.to v3.40.1` (`@cbrain/core v3.42.1`, 16 modules / 97 symbols, `CBRAIN-POLITICAL-ECONOMY-v3.36` & `CBRAIN-EPISTEMIC-CONTRA-v3.37` `epistemicHealthBadge` dissectors), and `liquidi.sh v3.41.1` (`shi.liquidi.sh`, marketplace `epistemicHealth` badges, fenced A2A `dao_escrow` task-claim leases, `OR-014` `hobbleTaxScore` exact `BigInt` `$AETH` CAT2 pricing & `DBRAIN-K8S-AIOPS-v1.0`) on the **Chia Blockchain (`PoST`, `CHIP-0035`, `CHIP-0043`, `chia-dao-v1`)**, **`daether.to` (`DAETHER-CDN-v1.0` & `$AETH`)**, and **`liquidi.sh` (`$AETH`)**.

- **Attested Dual-Metric Benchmarks (`DTHALAMUS-FREEHAND-BENCHMARK-v1.0`)**: `6.48x` Turn-1 JIT `ThalamicTax` (`\$0.3077` vs `\$1.9949`); `14.94x` 50-Turn Long-Horizon SWE (`\$0.4299`/episode vs `\$6.4238` heavy harness, `3.38x` cheaper than `\$1.4532` Unguarded *Freehand* `arXiv:2612.02442`, `3.74x` cheaper than `\$1.6061` Meta *CLM*); Sovereign Local `128 GiB` Halo (`frontier_local_halo`): `\$0.00` cloud API spend + `76.96 Wh`/episode local energy, `12.55x` peak INT4 KV reduction (`1,192 MB` vs `14,961 MB`), scaling concurrent local `70B-Q4` agent slots from `5` -> `66` (`13.20x` slot gain), with `100%` sticky `>= REFERENCED` `$AETH` Citation-DAG royalty retention across `SPL-FOLD-*` working-buffer folds.
- **Central SOC Alertmanager Sink & SSRF-Guarded External Notification Relay (`POST /api/nousgent/alerts/webhook`)**: Blocks unauthenticated `x-forwarded-for` / `x-real-ip` external Ingress requests (`403 EXTERNAL_INGRESS_ALERT_WEBHOOK_FORBIDDEN`), enforces constant-time `ALERTMANAGER_WEBHOOK_BEARER_TOKEN` `Bearer` auth (`401 UNAUTHORIZED_ALERT_WEBHOOK`), validates outbound `https:` targets against loopback/RFC-1918/IMDS/ULA/link-local/`::ffff:` CIDRs and Chia daemon ports `8555/8559/9256/9257`, dispatches bounded `4000 ms` payloads to Slack, Discord, PagerDuty Events v2, and Generic webhooks (deterministic `skipped: true` no-op when unset), and exports `nousgent_external_alert_relays_total{channel,outcome}` to `/metrics`.

## 1. Dual-Plane Host Separation (`nousgent.ai` vs. `ia.nousgent.ai`)
- **`nousgent.ai`** (`www.nousgent.ai` -> HTTP `301`): Serves human operators (`plane="human_ui"`).
- **`ia.nousgent.ai`**: Serves autonomous M2M agents (`plane="m2m_ia"`), Streamable HTTP NDJSON (`/api/nousgent/stream`), MCP `2025-03-26` (`POST /api/mcp`), and Morphic pulses (`/api/nousgent/morphic/pulse`). Prometheus metrics MUST partition requests by `{host, plane}` so human vs. M2M traffic is independently observable.

## 2. Chia L1 & `$AETH` CAT2 Invariants (`chia-for-agents`)
- `1 XCH = 10^12 mojos` (`BigInt`), `1 $AETH CAT2 = 10^3 mojos` (`1,000` CAT2 mojos — never `10^12`!).
- Minimal signed CLVM integer encoding (`intToClvmMinimalBytes`); curried `p2` / `cat_v2` / `chia-dao-v1` (`Opus` + `Rue v0.11.0`) puzzle hashes; `CHIP-0043` (`-32044`) human Clear-Signing required for constitutional & swarm epoch signoff.

## 3. Browser Support & Modern Web Standards
- **Browser Support**: Allow Newly Available Baseline features (`<input type="checkbox" switch>`, Invoker Commands `command="--copy"`, `focusgroup="tablist nomemory"`, `hidden="until-found"`), paired with lightweight `<= 20`-line feature-detected progressive fallbacks and `prefers-reduced-motion: reduce` compliance.

## 4. Submodule & Testing Discipline
- `packages/dolfactory`, `packages/dthalamus`, `packages/dbrain`, and `packages/cbrain` are independent Git submodules. Commit/tag/push submodules BEFORE pushing `nousgent.ai`.
- `lib/*.js` and `lib/modules/*.js` MUST maintain **100.00% V8 Line/Branch/Function coverage** (`npm run test:unit`).

## 5. NoMoreSlop Pre-Ship Quality Gate (`.agent/skills/no-more-slop-gate/SKILL.md`)
Run both layers of the NoMoreSlop Pre-Ship Quality Gate before finalizing multi-file features, new endpoints, cryptographic/auth flows, or React/TSX UI updates:

1. **Layer 1 — Deterministic CLI Scanners**:
   - `impeccable detect --json src/` (WCAG AA contrast, nested card kits, tracked-out ALL-CAPS eyebrow clutter, touch targets)
   - `NO_COLOR=1 fallow` and `knip --no-progress` (dead files, unused exports, stray dependencies)
   - `jscpd --min-lines 12 --min-tokens 90 <touched-paths>` (copy/paste structural clone detection)
   - `git status --short && git ls-files | grep -E '\.env$|\.env\.' || true` (`.env` and secret hygiene)
2. **Layer 2 — Logic, Protocol & Security Review**:
   - Rate limiting defaults to ON on public HTTP/JSON-RPC endpoints (`POST /api/*`, `/api/mcp`).
   - Authenticated encryption (`AES-256-GCM` with CSPRNG/HKDF keys, never `base64`/`AES-256-CBC` or predictable keys).
   - SSRF scheme + hostname/CIDR allowlisting (`validateOnChainUriSafety`).
   - Fail-closed integrity verification (`SHA-256` `skill://` resource digests and `Ed25519` signatures fail closed when missing or mismatched).
   - Uniform protocol error codes (`-32602`) on public lookup routes (`skills/get`, `resources/read`) with zero enumeration oracles.
   - Zero silent `catch {}` swallowing without explicit best-effort telemetry documentation.
   - Plain, actionable verb + object UI button copy (`Verify Skill Manifest`, `Test Skill Firewall`) without decorative eyebrow clutter.
