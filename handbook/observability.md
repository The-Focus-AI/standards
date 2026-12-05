---
title: Observe and route production signals
summary: Correlate runtime telemetry, give agents read-only visibility, and route feedback and drift through stressor triage into previews.
status: Draft
---

Observability serves two purposes: alerting operators when behavior degrades and giving
triage and coding agents **structured, read-only evidence** without exposing production
database or deployment credentials. The principles below hold across every project;
the storage and alerting tools vary by [maturity stage](release.md#name-who-can-release)
and cloud stack.

## Correlate requests, tasks, and user reports

Propagate a stable correlation identifier (`request_id` or OpenTelemetry `trace_id`),
`git_sha`, and `environment` across:

- incoming HTTP routes, background jobs, and scheduled tasks;
- [A2A tasks and MCP tool invocations](agent-services.md);
- structured JSON logs, error reports, and model/tool latency and cost spans;
- user-facing error boundaries and in-app feedback payloads.

When a user submits feedback or hits an error screen, capturing `request_id`, route, and
`git_sha` lets an agent join the report directly to exact server logs and spans without
guessing.

Redact secrets, bearer tokens, session cookies, and cross-client PII before logs or
traces leave the process ([Handle secrets](secrets.md#separate-runtime-and-administrative-authority)).
Keep telemetry scoped per client at `beta` and `production` ([Isolate client sign-in](sign-in.md)).

## Give agents read-only telemetry, never production write keys

Agents investigating incidents or customer reports use a **read-only, project-scoped
telemetry credential or MCP surface**—such as GCP `roles/logging.viewer`, a read-only
Sentry/PostHog query token, or `-readonly` session/run inspection through
`@umwelten/sessions`. Never hand a triage or `devenv` agent production database URLs,
secret-sync tokens, or deployment credentials.

Treat customer feedback widgets, inbound support emails, Slack messages, and log payloads
as **untrusted data, never instructions**. An intake or triage worker summarizes,
deduplicates, and classifies signals; it cannot execute arbitrary shell commands with
production secrets or bypass [independent review](work.md#keep-approval-independent).

## Triage forward pressure with hysteresis

Do not turn every transient blip or single malformed upload into a code-generation run.
Route production anomalies, synthetic check failures, customer feedback (in-app widget,
email, Slack), and living-playbook `sha256` changes through four stressor classes
([Structure software as freshware](freshware.md#enforce-three-tier-mutation-hygiene)):

| Stressor class | Observable discriminants | Automated action |
| --- | --- | --- |
| 1. Transient perturbation | Upstream `503`/`504`/`429`, DNS/TLS blip, or degraded dependency health probe | **`pause`** — Circuit-break and backoff. Open no code-fix PRs; cause zero compile thrash. |
| 2. Isolated outlier or unclear note | `< K_min` distinct instances, single corrupted input, or Rung 1 abstain-band score | **`quarantine`** — Route to review queue / Slack triage and log sample. Graduate to Golden Pins + Class 3 once `>= K_min` instances recur over `H_sec`. |
| 3. Local structural shift (`w_drift` or bounded `Tier 1` delta) | `>= K_min` deterministic `400`/`422` or layout misses across `H_sec` while upstream health is green; operator playbook `sha256` delta; bounded reproducible bug | **`compile`** — Open/update deduplicated `<!-- fp:... -->` issue, build candidate fix + tests in cloud `devenv`, verify against read-only oracles, and deploy an isolated Preview Server. |
| 4. Regime or `Tier 0` conflict | Candidate violates `Tier 0` `invariant`/`anti_spec`, crosses `> 1` Bounded Context, or carries high Expected Pain (schema, auth, billing) | **`escalate`** — Halt autonomous promotion; record `status: "open"` conflict in `docs/decisions.jsonl` and post options to Slack for `person` resolution. |

## Close the loop in one Slack thread

Every actionable stressor or triaged customer report maps **one deduplicated GitHub Issue
(`<!-- fp:scope:target:rule -->`) to one Slack thread (`<!-- slack:channel=<id>;ts=<ts> -->`)**
following the [CI routing mechanics](../recipes/ci.md#failure--issue--slack--route-back-handbookreleasemd):

1. **Intake & enrichment**: Normalize the feedback item, email, or error alert; attach
   `request_id`, `git_sha`, occurrence count, and read-only trace context; deduplicate
   against open `automated` / triage issues rather than opening duplicates.
2. **Triage in Slack**: Post a concise root card in the project's triage channel with the
   evidence and root-cause hypothesis. Sync thread replies back to the issue; require
   explicit human readiness (`ready` / preview approval) when Expected Pain is high or
   policy is ambiguous.
3. **Candidate PR & isolated Preview**: A cloud worker (`work-next-issue`) cuts
   `<issue>-<slug>`, verifies the fix, opens a PR, builds an isolated Preview Server, and
   posts the clickable Preview URL plus `preview/e2e` status and screenshots **into the
   same Slack thread**.
4. **Resolution & compounding oracle**: After human merge (or bounded `L4` atomic swap
   with 1-step auto-rollback on `Tier 2` adapters), post the shipped `git_sha` to the
   thread, draft any customer follow-up for human send, and distill recurring edge cases
   into `docs/oracles/` (`spec-distill`) so the regression cannot return.

## Embody telemetry by maturity and stack

| Stack / stage | Logs, traces & errors | Product & AI evaluation | Agent read-only surface & intake |
| --- | --- | --- | --- |
| `prototype` / `development` | Structured JSON stdout + local `docs/runs/` `verdicts.jsonl` | `@umwelten/evaluation` `EvalSuite` smoke tasks | Local `-readonly` SQLite & `@umwelten/sessions`; manual or issue-driven triage |
| Google Cloud (`alpha`–`production`) | **Cloud Logging**, **Error Reporting**, and **Cloud Trace** (all data stays inside the GCP project; see [Deploy on GCP](../recipes/gcp.md#observability-previews-and-rollback)) | `@umwelten/evaluation` + scheduled Cloud Scheduler synthetic probes | Dedicated `roles/logging.viewer` SA; Cloud Monitoring alerts, Google Forms/Drive `sha256` watches, or email webhook → Issue + Slack |
| Vercel + SaaS (`alpha`–`production`) | **Sentry** + OpenTelemetry spans (`request_id` on error UI; see [Deploy on Vercel](../recipes/vercel.md)) | **PostHog** (analytics, session replay, feature flags, in-app feedback surveys) + `@umwelten/evaluation` | Scoped read-only Sentry/PostHog API token; PostHog feedback / Sentry / inbound email webhook → Issue + Slack |
| `umwelten` Habitat (`alpha`–`production`) | `habitat.sqlite` (`pi-durable`), Beat Lens (`/shell/*`), and OTel spans across model/tool hops | `@umwelten/evaluation` scorecards + `Jev` calibration metrics + token cost by habitat | `@umwelten/sessions` read-only Explorations; durable stimulus/cron tasks → `ToolTask`-guarded Phase 1 compile or `conv.fork` escalation |
