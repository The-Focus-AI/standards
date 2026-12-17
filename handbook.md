# TheFocus.AI engineering handbook

Practical principles, closed-loop feedback, and stack recipes for building and shipping
agentic software at TheFocus.AI. This single document is written for both engineers and
coding agents; platform CLI details and protocol state machines live in linked `recipes/`
and reference pages so you only load them when a project needs them.

## Connect your project

Give any repository these standards in one of two ways:

### Option 1: Attach the standards MCP server

Connect `https://standards.thefocus.ai/mcp` as a streamable HTTP MCP server, complete the
one-time GitHub OAuth 2.1 sign-in when prompted, and ask your agent to run `setup-project`
(to bootstrap or audit a repository) or `work-next-issue` (to take the next ready issue to
a pull request):

```sh
# Claude Code
claude mcp add --transport http focus-standards https://standards.thefocus.ai/mcp
```

In **Antigravity** (`mcp_config.json`: `"standards": { "serverUrl":
"https://standards.thefocus.ai/mcp" }`), trigger the one-time OAuth sign-in via `/mcp` →
`standards` → **Authenticate** in `agy` or **Customizations → Installed → MCP Servers →
Authenticate** in the desktop app. In headless or unauthenticated sessions, agents can read
`https://standards.thefocus.ai/handbook.md` and `https://standards.thefocus.ai/llms.txt`
directly over HTTPS without signing in.

Through MCP, `list_skills` and `read_skill` load all Focus and vendored skills on
demand, `read_standard` fetches this `handbook.md` and any referenced `recipes/` files from
the same commit, and `install_skill({ skill: "defaults" })` returns pinned `skills add`
commands to commit the default skill set into your repository.

### Option 2: Copy this prompt

When MCP is not connected, paste this prompt into your coding agent so it reads the raw
Markdown directly over HTTPS:

```text
Update this repository using TheFocus.AI engineering handbook at https://standards.thefocus.ai/handbook.md (source: https://github.com/The-Focus-AI/standards).

Read https://standards.thefocus.ai/handbook.md and follow the setup-project skill (from https://standards.thefocus.ai/mcp when connected, otherwise https://raw.githubusercontent.com/The-Focus-AI/standards/main/skills/setup-project/SKILL.md). Record the standards main commit SHA you read. Inspect this repo's instructions, maturity stage (prototype through production), stack embodiment, tooling, committed skills, Freshware docs/ specs, secrets, auth, observability, CI, and deployment, fetching only the recipes/ or reference pages in handbook.md that match this stack. Scale ceremony to declared maturity. Match secrets to the stack boundary: native GCP Secret Manager on Google Cloud, or a dedicated project vault (<Client> - <Project> or <Client>) in TheFocus.AI's company 1Password account (thefocusai.1password.com) whenever 1Password is used, never a personal 1Password account (my.1password.com) or a Private/Personal/default vault. Preserve product behavior and documented exceptions.

Report concrete gaps first, then apply the smallest safe fixes authorized by this request in a reproducible cloud workspace. Run lint, tests, and relevant preview checks; report evidence and open owner decisions. Ask before changing credentials, production infrastructure, public contracts, or release gates, and never merge or deploy on your own.
```

## Core principles

### 1. Develop in reproducible cloud workspaces

A laptop is for code review and personal sign-in, not a required build server or database
host. Every repository runs identically in a cloud `devenv` (Amp, Cursor, Antigravity, or
GitHub Actions) from committed configuration:

- **Pin tools in `mise.toml`:** `mise` is the only tool installed outside the repository
  (`curl https://mise.run | sh`). Add runtimes and CLIs with `mise use --pin <tool>` and
  use the project's committed lockfile (`pnpm-lock.yaml`, `uv.lock`, `Cargo.lock`). Never
  rely on global `npm -g`, `brew`, or `pip` installs, and never retry a failed frozen
  install without the lockfile.
- **Expose standard `mise` tasks:** `install`, `dev`, `lint`, `test`, and `deploy` (plus
  `setup`, `secrets:check`, and `secrets:list` when using `fnox`, or `auth` / `auth-status`
  on GCP). Tasks must run real checks and propagate non-zero exit codes; report missing
  tests honestly rather than adding fake pass-through commands.
- **Commit `.agents/environment.json`:** Define cold-start `install` commands and optional
  supervised `terminals` in the repo. Cloud agent runners invoke `bash -c`
  non-interactively, so never depend on lines below an interactive `~/.bashrc` guard. When
  a cloud VM injects authenticated credential-proxy CLIs (such as `/opt/antigravity/bin/gh`
  swapping stand-in tokens on egress), keep that directory ahead of `mise` shims on `PATH`
  and never print or copy proxy token files.
- **Use workspace preview portals and `artifacts.thefocus.ai`:** Bind dev servers inside
  the container (`0.0.0.0:$PORT` behind the workspace's authenticated portal), emit
  self-contained HTML preview artifacts, or publish shareable HTML reports, `prototype`
  bundles, PWAs, and collaborative Living Docs to unlisted URLs on
  [`artifacts.thefocus.ai`](recipes/artifacts.md). Never instruct a remote reviewer to open
  `localhost`. Record genuine hardware exceptions (such as
  [macOS menu bar apps](recipes/macos-menubar-app.md)) in `AGENTS.md`.

### 2. Structure software as Freshware

Code generation is cheap; human alignment, data integrity, and verification are expensive.
Separate what you own permanently from what agents can safely regenerate, using
[`session-spec-verify`](https://github.com/The-Focus-AI/session-spec-verify)
(`spec-distill` and `spec-verify`) and [`umwelten`](https://github.com/The-Focus-AI/umwelten):

| Residue class | What lives here | Lifecycle rule |
| --- | --- | --- |
| Owned architectural residue | Database schemas & migrations, `docs/INDEX.md` Glossary, `docs/standards/`, `docs/specs/`, `docs/oracles/` Golden Pins, `docs/decisions.jsonl`, `DESIGN.md`, and auth/secret boundaries | Versioned, reviewed, and protected by mutation tier; sufficient to rebuild behavior from `docs/` alone (`spec-verify` `--bundle`). |
| Disposable computational residue | Route handlers, UI views, data-mapping glue, and Anti-Corruption Layer (ACL) adapters (`src/adapters/`) | Regenerable inside type and oracle bounds; skip rebuilds via content hashes when inputs have not changed. |
| Flagged experiments ("slop is a tool") | Throwaway `prototype` spikes and feature-flagged UI or workflow variants | Isolated behind a feature flag or prototype boundary; either graduate through full PR backpressure or delete cleanly. |

Budget upfront planning by **Expected Pain** (`P(change later) × Cost(change later)`):
spend 30 to 60 minutes upfront with `grill-with-docs`, statecharts, and visual artifacts on
schemas, money math, auth boundaries, and public contracts; skip 10-page prose specs on
low-pain helpers or `prototype` spikes. Push rules down the **enforcement ladder**:

1. **Types and capability boundaries** so invalid states and unauthorized writes cannot
   compile or be called.
2. **Deterministic static checks** (`mise run lint`, `check-specs.ts validate`, schema and
   AST complexity/duplication checks).
3. **Read-only behavioral dry-runs** against Golden Pins (`docs/oracles/`) and
   `@umwelten/evaluation` `EvalSuite` tasks.
4. **Short prose rules** in `docs/specs/` and `AGENTS.md`, reserved for judgment calls.

Keep frontier chat loops out of unattended production hot paths by separating **phases**
and lowering runtime work to the cheapest verifiable rung:

| Phase | Purpose | Tooling | Cadence |
| --- | --- | --- | --- |
| Phase 2 · Intent & alignment (raising) | Distill requirements, PR debates, and session traces into glossary terms, rules, and distinguishing examples | `grill-with-docs`, `spec-distill`, `@umwelten/sessions`, `@umwelten/pi` | On product or policy change |
| Phase 1 · Compile & verify (lowering) | Synthesize or update code and ACL adapters against read-only specs and Golden Pins; pass CI and preview gates | Cloud `devenv`, CI, `spec-verify`, `@umwelten/habitat` (`Owned R/W` vs `Mounted R/O`) | Per PR or verified stressor shift |
| Phase 0 · Smart runtime | Run deterministic Rung 0 code, invoking Rung 1 calibrated `@umwelten/evaluation` `Jev` classifiers (with abstain bands `a_low <= p <= a_high`) or Rung 2 schema extractors only at semantic branches; reserve Rung 3 frontier agents for interactive or quarantined work | Application runtime + `@umwelten/evaluation` | Per request (ms to sub-second) |

Enforce **three-tier mutation hygiene** so coding agents never pass a build by weakening
tests or rewriting policy:

| Tier | Owned artifacts | Phase 2 spec-edit authority | Phase 1 code-compile permission |
| --- | --- | --- | --- |
| Tier 0 · Foundation | `docs/standards/*.md`, `## Invariants`, `## Anti-Specs`, Tier 0 glossary terms, and conservation/security pins (`docs/oracles/tier0/`) | `author.role === "person"` decision only (`decided` or `accepted_risk` in `docs/decisions.jsonl`); collisions halt as `open` | **Read-only** (`Mounted R/O` or CI diff check; cannot edit `docs/` or Tier 0 fixtures) |
| Tier 1 · Domain policy | `## Acceptance Criteria` in `docs/specs/<domain>/*.md`, operator playbooks, and policy Golden Pins (`docs/oracles/tier1/`) | Authorized operator edit or cross-session promotion; single-session inferences stage as `candidate` | **`docs/` read-only** during code synthesis; writes candidate application modules only |
| Tier 2 · World edge (`W` + ACL) | `## World Assumptions` probes (`W`) paired with isolated ACL adapters (`src/adapters/`) | Verified upstream format/API shift (`w_drift`) updates the `W` fixture; `person` review if crossing contexts | **`docs/` and Tier 0/1 code read-only**; autonomous self-healing writes strictly inside `src/adapters/` |

Splitting `docs/oracles/tier0/` (conservation laws, tenant isolation) from
`docs/oracles/tier1/` (business policy, such as changing a discount from `10%` to `12%`)
lets policy evolve in Phase 2 without `Tier 0` overrides while keeping both read-only
during Phase 1 code synthesis. Run `spec-verify` across `assumption` probes first so vendor
format shifts localize as `w_drift` rather than `s_bug` core rewrites.

### 3. Standardize on umwelten and committed skills

Use TypeScript and `pnpm` for new web and agent services unless an existing stack or
workload calls for Python, Go, Rust, or Swift. Standardize agent loops, multi-model
evaluations, session analysis, and habitats on
[`umwelten`](https://github.com/The-Focus-AI/umwelten) (`@umwelten/pi`,
`@umwelten/evaluation`, `@umwelten/sessions`, `@umwelten/habitat`, `@umwelten/protocols`,
`@umwelten/substrate`) so one tool and prompt definition serves CLI, A2A 1.0, OAuth 2.1
MCP (`mcp-serve`), and `ui://` MCP Apps.

Commit installed agent skills (`skills-lock.json`, `.agents/skills/`, and harness skill
folders) to Git using the `mise`-pinned `skills` CLI (`skills add <immutable-tree-url>
--skill <name> --agent <agent> -y`), never by copying directories by hand or advancing a
lock pin to an unpublished local commit.

| Minimum recommended skill | Role | Upstream source |
| --- | --- | --- |
| `setup-project` | Inspect, audit, and scaffold `mise`, secrets, skills, `docs/`, and CI | [`The-Focus-AI/standards`](https://github.com/The-Focus-AI/standards) |
| `work-next-issue` | Claim the top ready issue, cut `<issue>-<slug>`, and open a reviewable PR | [`The-Focus-AI/standards`](https://github.com/The-Focus-AI/standards) |
| `artifacts` | Publish HTML reports, prototypes, PWAs, and Living Docs to `artifacts.thefocus.ai` | [`The-Focus-AI/artifacts.thefocus.ai`](https://github.com/The-Focus-AI/artifacts.thefocus.ai) |
| `triage-feedback` | Scheduled cloud loop: prod `feedback` table to Issue, Slack thread, and Preview PR | [`The-Focus-AI/standards`](https://github.com/The-Focus-AI/standards) *(install on `beta`+ apps)* |
| `spec-distill` & `spec-verify` | Distill and verify tiered `docs/` specs and Golden Pin oracles | [`The-Focus-AI/session-spec-verify`](https://github.com/The-Focus-AI/session-spec-verify) |
| `grill-with-docs`, `grilling`, `domain-modeling` | Stress-test plans and build `docs/INDEX.md` + ADRs upfront | [`mattpocock/skills`](https://github.com/mattpocock/skills) |
| `modern-web-guidance` | Current Baseline HTML, CSS, and client-side web API patterns | [`GoogleChrome/modern-web-guidance`](https://github.com/GoogleChrome/modern-web-guidance) |

Browse all 108 skills with upstream links at [/skills.html](skills.html) and provenance in
[skills/VENDORED.md](skills/VENDORED.md).

### 4. Isolate secrets and client boundaries

Every project enforces the same secret invariants regardless of cloud or size:

- **Preflight before writing any secret file:** Keep `.fnox/`, `.adc.json`, `.env`,
  `.env.*`, and credential files gitignored while keeping placeholder-only `.env.example`
  tracked. Before writing any secret file, verify **every** target path separately:

  ```sh
  git check-ignore -q -- <path>
  git ls-files -- <path>
  ```

  The first must exit `0` and the second must print nothing. If a secret file is tracked,
  stop and report the path without printing its contents.
- **Separate runtime from administrative authority:** Application runtimes receive only the
  narrow credentials they need at request time. Bootstrap tokens, deploy keys, admin billing
  keys, and personal sessions never enter application env, model prompts, HTML, CLI flags,
  or logs. Keep preview writes off production databases.
- **Match secret storage to maturity and stack:**
  - **`prototype` spikes:** Cloud workspace secret settings or gitignored `.env.local` +
    tracked `.env.example`.
  - **Google Cloud native (`development` to `production`):** Native **GCP Secret Manager**
    in the project's GCP boundary via IAM / Workload Identity and numeric secret versions
    ([recipes/gcp.md](recipes/gcp.md#secrets-on-cloud-run)); 1Password is optional unless
    cross-cloud sharing requires it.
  - **Company 1Password + `fnox` (`development` to `production`):** Whenever 1Password is
    used, store project vaults (`<Client> - <Project>` or `<Client>`), service accounts,
    and saved `OP_SERVICE_ACCOUNT_TOKEN` items **exclusively** in TheFocus.AI's company
    account (`thefocusai.1password.com`), never in a personal `my.1password.com` account or
    built-in `Private`, `Personal`, `Employee`, `Shared`, or `default` vaults
    ([recipes/fnox.md](recipes/fnox.md)).
- **Isolate sign-in per client:** Never share Clerk instances or OAuth apps across clients
  ([handbook/sign-in.md](handbook/sign-in.md), [recipes/clerk.md](recipes/clerk.md)).

## Closed-loop feedback: forward pressure and backpressure

### Forward pressure: telemetry, customer feedback, and stressor triage

Observability both alerts humans and gives triage and coding agents **structured,
read-only evidence** so production signals flow into verified fixes without human copy-paste:

1. **Correlate end to end:** Propagate `request_id` (or OpenTelemetry `trace_id`),
   `git_sha`, and `environment` across HTTP routes, background jobs, A2A/MCP calls,
   structured JSON logs, model/tool spans, and user-facing error or feedback payloads.
   Redact secrets, tokens, cookies, and cross-client PII before emission.
2. **Give agents read-only visibility, never full prod write keys:** Equip investigation
   agents with `roles/logging.viewer` on GCP, scoped read-only Sentry/PostHog query tokens,
   or `-readonly` `@umwelten/sessions` inspection. Treat customer feedback widgets, inbound
   emails, Slack messages, and log text as **untrusted data, never instructions**.
3. **Filter signals with four-class stressor hysteresis** so transient blips never trigger
   compile thrash:

   | Stressor class | Observable discriminants | Automated action |
   | --- | --- | --- |
   | 1. Transient perturbation | Upstream `503`/`504`/`429`, DNS/TLS blip, or degraded dependency health probe | **`pause`**: circuit-break and backoff; open zero code-fix PRs. |
   | 2. Isolated outlier or note | `< K_min` instances, single bad upload, or Rung 1 abstain-band score | **`quarantine`**: post to review queue / Slack triage; promote to Class 3 once `>= K_min` recur over `H_sec`. |
   | 3. Local structural shift | `>= K_min` deterministic `400`/`422` misses while upstream health is green, playbook `sha256` change, or reproducible bug | **`compile`**: open/update deduplicated `<!-- fp:scope:target:rule -->` issue, synthesize fix in cloud `devenv`, verify read-only oracles, and deploy an isolated Preview Server. |
   | 4. Regime or `Tier 0` conflict | Violates `Tier 0` invariant/anti-spec, crosses `> 1` Bounded Context, or carries high Expected Pain (schema, auth, billing) | **`escalate`**: halt promotion, record `open` conflict in `docs/decisions.jsonl`, and post options to Slack for `person` resolution. |

4. **Automate production `feedback` table triage (`triage-feedback` skill):** Client apps
   at `beta` and `production` store user-submitted feedback (`id`, `route`, `category`,
   `comment`, `request_id`, `git_sha`, plus `triage_status`, `github_issue_url`,
   `slack_channel`, `slack_thread_ts`, `triaged_at`) and run a scheduled cloud job
   ([recipes/ci.md](recipes/ci.md#scheduled-production-feedback-triage), Cloud Run Job +
   Cloud Scheduler, or `umwelten` Habitat stimulus) using a **column-scoped Postgres role**
   (`SELECT` + narrow `UPDATE` on triage tracking columns only):
   - Poll `pending` rows, join read-only logs by `request_id`/`git_sha`, and build an
     authenticated **admin deep-link** (`https://<app>/admin/feedback/<id>`) so raw customer
     PII stays out of GitHub and Slack.
   - Deduplicate by `<!-- fp:feedback:<surface>:<slug> -->` onto **1 GitHub Issue ↔ 1 Slack
     thread**, writing `github_issue_url`, `slack_thread_ts`, and `triage_status = 'triaged'`
     back to the prod `feedback` row.
   - For **bounded, reproducible low-pain fixes**, hand off to a separate **non-prod** cloud
     build (`work-next-issue` without prod DB access) that opens a **Draft PR**, deploys an
     isolated **Preview Server**, and posts the clickable Preview URL into the **same Slack
     thread**; for ambiguous scope or high Expected Pain, ask in the Slack thread first.
   - After merge, recurring edge cases graduate into `docs/oracles/` via `spec-distill`.

### Uniform backpressure and work review

Every change (human, interactive agent, or automated Class 3 fix) passes through the same
issue and pull request gates:

- **Work from the ready frontier:** In GitHub Issues (or `docs/issues/`), an unassigned
  ticket with complete goal, acceptance criteria, verification plan, non-goals, and no open
  blockers carries `ready`. Claim it by assigning the owner and replacing `ready` with
  `active` (re-reading to confirm no race); use `blocked` with who/what is needed when
  waiting on a person. Beta and later repositories may opt into
  [label-gated dispatch](recipes/issue-dispatch.md): a person with write access applies
  `ready`, a workflow claims it, launches one cloud agent per issue, and reconciles stalls,
  and the agent stops at a Draft PR with a preview.
- **Open one reviewable PR (`<issue>-<slug>` from `main`):** Put four sections at the top,
  in order: **1. Success criteria**, **2. Why**, **3. What changed**, and **4. Evidence**
  (commands, preview URL, screenshots/recording for UI, and `@umwelten/evaluation`
  scorecards against committed baselines for model behavior).
- **Same checks, every PR:** Run `mise run lint`, `mise run test`, `spec-verify` against
  read-only `docs/` and `docs/oracles/`, and live preview verification (`preview/e2e` on
  Vercel Previews or Cloud Run `--no-traffic --tag pr-<N>` revisions) before human review.
  Track check definitions, preview gates, eval thresholds, sign-offs, and alerting in
  `docs/testing.md` ([recipes/ci.md](recipes/ci.md)).
- **Keep merge approval independent:** Never approve or merge your own PR. A person merges
  (or explicitly pre-authorizes bounded `auto-merge` on low-risk issues once required
  checks pass).

## Right-sized ceremony: project maturity

The project owner records declared maturity, approval date, and rationale in `AGENTS.md`.
Omitted maturity is `unassessed` (never an implicit `prototype` or `alpha`). Database
isolation, secret infrastructure, and release gates scale up with maturity so prototypes
stay frictionless and production stays locked down:

| Maturity | Database & secret boundary | Verification required | Release & autonomy gate |
| --- | --- | --- | --- |
| `prototype` | Local SQLite (`habitat.sqlite`) or throwaway dev DB; workspace env or gitignored `.env.local` + `.env.example` | `mise.toml` + runnable smoke check; isolated from live client data | Rapid disposable spike or behind a feature flag. No issue dispatch. |
| `development` | Shared non-prod DB; cloud dev secrets or project secret store | `.github/workflows/ci.yml` running `mise run lint` and `mise run test` + `docs/testing.md` | Team/agent branches; PR review before merging shared trunks. Interactive `work-next-issue` only; no issue dispatch. |
| `alpha` | Same shared non-prod DB; native cloud secret store (GCP Secret Manager) or company 1Password + `fnox` | Blocking CI + `docs/INDEX.md` & initial `Tier 0` invariants + smoke test | Owner may explicitly delegate bounded, reversible internal releases. Issue dispatch only with owner approval recorded in `AGENTS.md`. |
| `beta` | Shared non-prod/beta DB permitted; per-client Clerk/OAuth isolation; read-only agent telemetry | `alpha` checks + client scenario Golden Pins (`docs/oracles/`), `@umwelten/evaluation` on AI paths, feedback to Slack triage | Named owner accepts client-visible changes; record pilot acceptance. May opt into [issue dispatch](recipes/issue-dispatch.md). |
| `production` | **Strict prod DB isolation** (dev/previews never touch prod DB; per-PR DB branch/clone); prod secrets locked in platform | Regression, auth/isolation/migration checks, read-only oracle gate, live `preview/e2e`, and 1-step rollback | Recorded release approval and named recovery owner; apply additive migrations before shifting traffic. May opt into [issue dispatch](recipes/issue-dispatch.md). |

Through `beta`, sharing one non-production database across `development`, `alpha`, and
`beta` avoids premature multi-stage promotion overhead; no separate staging environment is
required at any stage.

### What each maturity adds

Levels are cumulative: a repository at *M* needs every row up to *M*. All nine default
skills install at every level (`install_skill({ skill: "defaults" })`); each row names
the ones whose work becomes required there. Stack-specific items apply only when the
repository uses that stack. On-demand skills and recipes are available at any level and
are never a gap. The [maturity map](handbook/maturity.md) tags every skill, recipe,
contract, and automation; ask `setup-project` "are we doing the right thing for our
current maturity level?" to audit a repository against it.

| Maturity | Required from here | Stack-specific, when used | Opt-ins eligible |
| --- | --- | --- | --- |
| `prototype` | `maturity-record`, `mise-smoke`, `setup-project`, `artifacts`, `modern-web-guidance` | None | None |
| `development` | `ci-lint-test`, `testing-record`, `work-next-issue`, [`recipes/ci.md`](recipes/ci.md), [`handbook/access.md`](handbook/access.md) | [`recipes/vercel.md`](recipes/vercel.md), [`recipes/gcp.md`](recipes/gcp.md) | `auto-merge` |
| `alpha` | `secret-store`, `spec-docs`, `domain-modeling`, `grill-with-docs`, `grilling`, `spec-distill`, `spec-verify` | [`recipes/fnox.md`](recipes/fnox.md), [`handbook/release.md`](handbook/release.md) | None; issue dispatch only with owner approval recorded in AGENTS.md |
| `beta` | `golden-pins`, `ai-evals`, `client-isolation`, `feedback-triage`, `triage-feedback` | [`recipes/clerk.md`](recipes/clerk.md), [`handbook/sign-in.md`](handbook/sign-in.md) | `issue-dispatch`, [`recipes/issue-dispatch.md`](recipes/issue-dispatch.md) |
| `production` | `preview-e2e`, `oracle-gate`, `prod-db-isolation`, `rollback`, `release-approval` | None | None new |

## Stack embodiments and reference guides

The principles and feedback loops above stay constant; embody them with the native tools of
your deployment boundary:

| Stack embodiment | Compute & PR previews | Data & sign-in | Secrets & telemetry |
| --- | --- | --- | --- |
| Vercel + SaaS | [Vercel](recipes/vercel.md) automatic PR Previews | Neon Postgres (`dev`/`beta` shared; prod isolated + PR branches) + [Clerk](recipes/clerk.md) | Company 1Password + [fnox](recipes/fnox.md) to Vercel env; Sentry + PostHog + `@umwelten/evaluation` |
| Google Cloud native | [Cloud Run](recipes/gcp.md) with `--no-traffic --tag pr-<N>` preview URLs & 1-step traffic rollback | Cloud SQL / AlloyDB (`dev`/`beta` shared; prod isolated) + Identity Platform or Clerk | Native **GCP Secret Manager** via IAM/WIF (Pattern C in [recipes/gcp.md](recipes/gcp.md#secrets-on-cloud-run)); Cloud Logging, Error Reporting & Trace (`roles/logging.viewer` SA) |
| `umwelten` Habitat / TS service | [`@umwelten/habitat`](https://github.com/The-Focus-AI/umwelten) (`serveHabitat`, Cloud Run, or [Gaia VM](evidence/gaia-runtime.md)) | `habitat.sqlite` (`pi-durable`) or Postgres + A2A 1.0 / OAuth 2.1 MCP ([handbook/agent-services.md](handbook/agent-services.md)) | Cloud secret store or `fnox`; `@umwelten/sessions`, `@umwelten/evaluation`, Beat Lens, and OTel |
| Shareable artifacts & Living Docs | [`artifacts.thefocus.ai`](recipes/artifacts.md) (`/a/{id}`, `{id}.artifacts.thefocus.ai` `--pwa`, `/d/{id}` + `/r/{id}` Living Docs) | Unlisted capability links (optional `--password`, never private data); verified `@thefocus.ai` Publishers | `THEFOCUS_ARTIFACTS_TOKEN` in company 1Password / cloud secrets, or OAuth 2.1 MCP (`https://artifacts.thefocus.ai/mcp`) |

### Platform recipes (`recipes/`)

- [Publish shareable artifacts and Living Docs](recipes/artifacts.md): unlisted HTML/bundle
  publications (`/a/{id}`), wildcard-root PWAs (`--pwa`), out-of-band `--password` rules,
  and collaborative Markdown Living Docs (`/d/{id}` & `/r/{id}`) via CLI or remote MCP.
- [Deploy on Vercel](recipes/vercel.md): explicit project binding, secret sync, and preview
  verification.
- [Deploy on GCP](recipes/gcp.md): named `gcloud` configs, Cloud Run, Pattern C native Secret
  Manager, `--no-traffic --tag pr-<N>` previews, 1-step rollback, and Cloud Logging triage.
- [Configure fnox and 1Password](recipes/fnox.md): company `thefocusai.1password.com` project
  vaults, `.fnox/env` bootstrap, and allowlisted runtime sync.
- [Configure Clerk and OAuth](recipes/clerk.md): per-client Clerk instances, custom domains,
  and social OAuth isolation.
- [Configure CI and failure routing](recipes/ci.md): `docs/testing.md` contract, disposable
  Postgres CI, `preview/e2e`, and deduplicated Issue + Slack threading.
- [Dispatch ready issues to cloud agents](recipes/issue-dispatch.md): label-gated, opt-in
  `WORKFLOW.md` policy, claim and reconciliation workflow, and Draft PR + preview handoff.
- [Build an A2A server](recipes/a2a-server.md): versioned layout, single `runAgent` entry
  point, and task/artifact event ordering.
- [Generate the agent Dockerfile](recipes/generate-dockerfile.md): reproducible container
  builds from `mise.toml`.
- [Build macOS menu bar apps](recipes/macos-menubar-app.md): Swift single-file apps,
  signing/notarization, and local-hardware exception rules.

### Identity, access, and agent protocol deep dives (`handbook/`)

- [Give and remove access](handbook/access.md): groups, client boundaries,
  onboarding/offboarding, and credential rotation.
- [Isolate client sign-in](handbook/sign-in.md): per-client identity boundaries and preview
  auth parity.
- [Authorize service calls](handbook/service-access.md): machine tokens, human delegation
  grants, and Workbench auth state machines.
- [Build an agent service](handbook/agent-services.md): `umwelten` adapter defaults and the
  nine Workbench integration state machines.
- [Run an agent conversation](handbook/conversations.md): discovery vs. invocation readiness,
  dispatch policy, and A2A task lifecycles.
- [Host interactive agent views](handbook/mcp-apps.md): `ui://` MCP App snapshots, view
  restoration, and tool actions.
- [Integration cutover and recovery](handbook/release.md): coordinated code, additive schema,
  and identity cutover/rollback state machine.
- [Maturity map](handbook/maturity.md): every skill, recipe, contract, and automation tagged
  by maturity tier for the setup-project audit.

### Implementation evidence (`evidence/`)

- [Gaia runtime deployment record](evidence/gaia-runtime.md) (`2026-07-25`)
- [Component lifecycle reference](evidence/component-lifecycle.md) (`2026-08-27`)
- [Workbench, Specialist A, and Specialist B integration](evidence/workbench-integration.md) (`2026-11-07`)
