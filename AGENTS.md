# AGENTS.md — `nousgent.ai` & `ia.nousgent.ai` Ground Truth (`NOUSGENT` `v1.30.0` Bounded ASI Stack)

This repository powers **`https://nousgent.ai`** (Human Civic & Gamified Mission Control) and **`https://ia.nousgent.ai`** (Dedicated Agent-to-Agent / Machine-to-Machine Swarm Plane & Central SOC Sink) for **`NOUSGENT` (`v1.30.0`)** — the flagship sovereign reference agent synchronized across `cerebreal.ai v1.31.1`, `dolfactory.to v1.16.0` (`@dolfactory/core v1.14.0`, 14 modules / 70 symbols, 14 ORs incl. `OR-014` hobble tax, doom-loop churn plumes, 31 `OR-SPEC` rules & `hashline` grep), `dthalamus.to v1.28.0` (`@dthalamus/core v1.23.0`, 19 modules / 157 symbols, 6 JIT / 13 synthetic meta-tools, `DTHALAMUS-UNHOBBLE-v1.0` `doctor --unhobble`, `TIER_0_VERIFIER`, A->B->A oscillation breaker & `-32044` OSS Auto-PR Gate), `dbrain.to v3.42.0` (`@dbrain/core v3.40.0`, 57 modules / 504 symbols, 8 MCP tools / 15 CLI commands, `DBRAIN-ECPHORY-v1.0` unified 7-mechanism Synergistic Ecphory recall retiring `neurocall`, Can Bölük `hashline` surgical patching & `DBRAIN-PROSE-TO-GATE-v1.0` WAL graduation), `cbrain.to v3.38.0` (`@cbrain/core v3.35.0`, 16 modules / 89 symbols, `CBRAIN-UNHOBBLE-HASHLINE-v3.35`), and `liquidi.sh v3.39.0` (`shi.liquidi.sh`, `OR-014` `hobbleTaxScore` exact `BigInt` `$DIG` CAT2 pricing & `DBRAIN-K8S-AIOPS-v1.0`) on the **Chia Blockchain (`PoST`, `CHIP-0035`, `CHIP-0043`, `chia-dao-v1`)** and **DIG Network (`$DIG`)**.

- **Attested Dual-Metric Benchmarks (`DTHALAMUS-FREEHAND-BENCHMARK-v1.0`)**: `6.48x` Turn-1 JIT `ThalamicTax` (`\$0.3077` vs `\$1.9949`); `14.94x` 50-Turn Long-Horizon SWE (`\$0.4299`/episode vs `\$6.4238` heavy harness, `3.38x` cheaper than `\$1.4532` Unguarded *Freehand* `arXiv:2612.02442`, `3.74x` cheaper than `\$1.6061` Meta *CLM*); Sovereign Local `128 GiB` Halo (`frontier_local_halo`): `\$0.00` cloud API spend + `76.96 Wh`/episode local energy, `12.55x` peak INT4 KV reduction (`1,192 MB` vs `14,961 MB`), scaling concurrent local `70B-Q4` agent slots from `5` -> `66` (`13.20x` slot gain), with `100%` sticky `>= REFERENCED` `$DIG` Citation-DAG royalty retention across `SPL-FOLD-*` working-buffer folds.
- **Central SOC Alertmanager Sink & SSRF-Guarded External Notification Relay (`POST /api/nousgent/alerts/webhook`)**: Blocks unauthenticated `x-forwarded-for` / `x-real-ip` external Ingress requests (`403 EXTERNAL_INGRESS_ALERT_WEBHOOK_FORBIDDEN`), enforces constant-time `ALERTMANAGER_WEBHOOK_BEARER_TOKEN` `Bearer` auth (`401 UNAUTHORIZED_ALERT_WEBHOOK`), validates outbound `https:` targets against loopback/RFC-1918/IMDS/ULA/link-local/`::ffff:` CIDRs and Chia daemon ports `8555/8559/9256/9257`, dispatches bounded `4000 ms` payloads to Slack, Discord, PagerDuty Events v2, and Generic webhooks (deterministic `skipped: true` no-op when unset), and exports `nousgent_external_alert_relays_total{channel,outcome}` to `/metrics`.

## 1. Dual-Plane Host Separation (`nousgent.ai` vs. `ia.nousgent.ai`)
- **`nousgent.ai`** (`www.nousgent.ai` -> HTTP `301`): Serves human operators (`plane="human_ui"`).
- **`ia.nousgent.ai`**: Serves autonomous M2M agents (`plane="m2m_ia"`), Streamable HTTP NDJSON (`/api/nousgent/stream`), MCP `2025-03-26` (`POST /api/mcp`), and Morphic pulses (`/api/nousgent/morphic/pulse`). Prometheus metrics MUST partition requests by `{host, plane}` so human vs. M2M traffic is independently observable.

## 2. Chia L1 & `$DIG` CAT2 Invariants (`chia-for-agents`)
- `1 XCH = 10^12 mojos` (`BigInt`), `1 $DIG CAT2 = 10^3 mojos` (`1,000` CAT2 mojos — never `10^12`!).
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
