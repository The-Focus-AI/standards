---
title: Maturity map
summary: Every standard skill, recipe, contract, and automation, tagged with the maturity at which it is required, eligible, or simply available.
---

This page is the item-by-item companion to the
[maturity matrix](../handbook.md#right-sized-ceremony-project-maturity). It answers
"are we doing the right thing for our current maturity level?" for any repository.
`setup-project` runs the audit; an agent reads this page with
`read_standard({ path: "handbook/maturity.md" })`, and `list_skills` on
`standards.thefocus.ai/mcp` shows each skill's tier and level.

## How to read it

Maturity levels, in order: `prototype` < `development` < `alpha` < `beta` <
`production`. A repository with no maturity recorded in `AGENTS.md` is `unassessed`:
report that first and do not assume a level.

| Tier | Meaning at the declared maturity *M* |
| --- | --- |
| `default` | In the root `skills-lock.json`; install in every repository (`install_skill({ skill: "defaults" })`). **From** is the level at which the work it does becomes required. |
| `required` | Missing is a gap when **From** ≤ *M* and the **Applies when** condition holds. |
| `stack` | Required when the repository uses that stack or service and **From** ≤ *M*; otherwise not applicable. |
| `opt-in` | Off by default. Eligible when **From** ≤ *M*; the owner decides. Enabled below **From** is a finding. |
| `on-demand` | Available at any level when the task fits. Never a gap, never over-ceremony. |

**From** is a level or `any` (every level, including `prototype`). An item that is
present and gates work (blocking checks, approvals, separate environments) while its
**From** is above *M* is **ahead of stage**: report it so the owner can keep it
deliberately or drop it. The tables use exactly these columns so an agent can parse
them; `tests/test-maturity.mjs` keeps them in sync with `skills/`,
`skills-lock.json`, `recipes/`, `handbook/`, and the matrix.

## Automations and checks

| Item | Tier | From | Applies when | Check |
| --- | --- | --- | --- | --- |
| `maturity-record` | `required` | `prototype` | Every repository | `AGENTS.md` records maturity, approval date, and rationale |
| `mise-smoke` | `required` | `prototype` | Every repository | `mise.toml` pins tools and a smoke check runs with `mise run` |
| `ci-lint-test` | `required` | `development` | Every repository | `.github/workflows/ci.yml` runs `mise run lint` and `mise run test` |
| `testing-record` | `required` | `development` | Every repository | `docs/testing.md` with the five headings from `recipes/ci.md` |
| `secret-store` | `required` | `alpha` | The app has secrets | GCP Secret Manager or company 1Password + `fnox`; no committed or shared `.env` values |
| `spec-docs` | `required` | `alpha` | Every repository | `docs/INDEX.md` and initial Tier 0 invariants |
| `golden-pins` | `required` | `beta` | Client-visible scenarios | Golden Pins under `docs/oracles/` |
| `ai-evals` | `required` | `beta` | The app has AI or model paths | `@umwelten/evaluation` scorecards against committed baselines |
| `client-isolation` | `required` | `beta` | The app signs in client users | Per-client Clerk instance and OAuth registration (`handbook/sign-in.md`) |
| `feedback-triage` | `required` | `beta` | The app stores user feedback | Scheduled `triage-feedback` loop to Issues and Slack (`recipes/ci.md`) |
| `issue-dispatch` | `opt-in` | `beta` | Blocking CI, `docs/testing.md`, and `preview/e2e` work | `WORKFLOW.md` plus `.github/workflows/dispatch-ready-issues.yml`; at `alpha` only with owner approval recorded in `AGENTS.md` |
| `auto-merge` | `opt-in` | `development` | A person pre-authorizes one low-risk issue | Required checks pass first; a person applies the label |
| `preview-e2e` | `required` | `production` | Every deployed app | Isolated PR previews and a live `preview/e2e` check |
| `oracle-gate` | `required` | `production` | Every repository | `spec-verify` blocks PRs against read-only `docs/` and `docs/oracles/` |
| `prod-db-isolation` | `required` | `production` | The app has a database | Previews and dev never touch the production database; per-PR branch or clone |
| `rollback` | `required` | `production` | Every deployed app | One-step rollback and a named recovery owner |
| `release-approval` | `required` | `production` | Every deployed app | Recorded release approval; additive migrations before shifting traffic |

## Recipes

| Item | Tier | From | Applies when | Check |
| --- | --- | --- | --- | --- |
| [`recipes/ci.md`](../recipes/ci.md) | `required` | `development` | Every repository | `ci.yml`, `docs/testing.md`, failure routing |
| [`recipes/vercel.md`](../recipes/vercel.md) | `stack` | `development` | Deploys on Vercel | Explicit project binding, preview parity, isolated writes |
| [`recipes/gcp.md`](../recipes/gcp.md) | `stack` | `development` | Deploys on GCP | Named `gcloud` configs, Secret Manager, tagged previews |
| [`recipes/fnox.md`](../recipes/fnox.md) | `stack` | `alpha` | Secrets live in 1Password | Project vault and `fnox.toml` profiles |
| [`recipes/clerk.md`](../recipes/clerk.md) | `stack` | `beta` | The app signs in client users | Production Clerk instance per client, custom OAuth credentials |
| [`recipes/issue-dispatch.md`](../recipes/issue-dispatch.md) | `opt-in` | `beta` | The owner opts in | See `issue-dispatch` above |
| [`recipes/a2a-server.md`](../recipes/a2a-server.md) | `stack` | `any` | Builds an A2A server | Versioned layout and a single `runAgent` entry point |
| [`recipes/generate-dockerfile.md`](../recipes/generate-dockerfile.md) | `stack` | `any` | Ships a container image | Dockerfile generated from `mise.toml` |
| [`recipes/macos-menubar-app.md`](../recipes/macos-menubar-app.md) | `stack` | `any` | Builds a macOS menu bar app | Signed, notarized universal builds |
| [`recipes/artifacts.md`](../recipes/artifacts.md) | `on-demand` | `any` | Publishing a report, prototype, or Living Doc | None |

## Contracts

| Item | Tier | From | Applies when | Check |
| --- | --- | --- | --- | --- |
| [`handbook/access.md`](access.md) | `required` | `development` | More than one person or client | Access map, one vault per project, one group per client |
| [`handbook/sign-in.md`](sign-in.md) | `stack` | `beta` | The app signs in client users | Separate user pool and OAuth registration per client |
| [`handbook/release.md`](release.md) | `stack` | `alpha` | A release spans several services | Coordinated cutover and rollback plan |
| [`handbook/service-access.md`](service-access.md) | `stack` | `any` | Services call each other | Credential class and authorization boundary chosen first |
| [`handbook/agent-services.md`](agent-services.md) | `stack` | `any` | Agent integrations | State machines, owners, and checks recorded |
| [`handbook/conversations.md`](conversations.md) | `stack` | `any` | Agent conversations or A2A tasks | Success conditions per turn type |
| [`handbook/mcp-apps.md`](mcp-apps.md) | `stack` | `any` | MCP Apps or hosted tools | Authorization at the host boundary |

Implementation evidence under `evidence/` documents past work; it is not a standard
to adopt and carries no maturity.

## Skills

Every directory under `skills/` and every skill in `skills-lock.json`, sorted by tier.
Browse them with descriptions and upstream links on [the skills page](https://standards.thefocus.ai/skills.html).

| Item | Tier | From | Applies when |
| --- | --- | --- | --- |
| `artifacts` | `default` | `any` | Publishing reports, prototypes, PWAs, or Living Docs |
| `domain-modeling` | `default` | `alpha` | Building `docs/INDEX.md`, glossary, and ADRs |
| `grill-with-docs` | `default` | `alpha` | Stress-testing plans against `docs/INDEX.md` and ADRs |
| `grilling` | `default` | `alpha` | Stress-testing plans and decisions before building |
| `modern-web-guidance` | `default` | `any` | Web front ends (HTML, CSS, browser APIs) |
| `setup-project` | `default` | `prototype` | Every repository: setup, audits, and the maturity check |
| `spec-distill` | `default` | `alpha` | Distilling tiered `docs/` specs and Tier 0 invariants |
| `spec-verify` | `default` | `alpha` | Verifying PRs against `docs/` and `docs/oracles/`; a blocking gate at `production` |
| `work-next-issue` | `default` | `development` | Shared trunk with issues and PR review; dispatched mode with issue dispatch |
| `triage-feedback` | `required` | `beta` | The app stores user feedback in a production `feedback` table |
| `browser-automation` | `stack` | `any` | Driving Chrome for scripted browsing or checks |
| `firecrawl` | `stack` | `any` | Web scraping and search with a Firecrawl API key |
| `firecrawl-agent` | `stack` | `any` | Web scraping and search with a Firecrawl API key |
| `firecrawl-crawl` | `stack` | `any` | Web scraping and search with a Firecrawl API key |
| `firecrawl-download` | `stack` | `any` | Web scraping and search with a Firecrawl API key |
| `firecrawl-interact` | `stack` | `any` | Web scraping and search with a Firecrawl API key |
| `firecrawl-map` | `stack` | `any` | Web scraping and search with a Firecrawl API key |
| `firecrawl-parse` | `stack` | `any` | Web scraping and search with a Firecrawl API key |
| `firecrawl-scrape` | `stack` | `any` | Web scraping and search with a Firecrawl API key |
| `firecrawl-search` | `stack` | `any` | Web scraping and search with a Firecrawl API key |
| `make-bot-ui` | `stack` | `any` | Building a Grok Bot page or dashboard |
| `nano-banana-imagegen` | `stack` | `any` | Generating images with the Gemini API |
| `nano-banana-videogen` | `stack` | `any` | Generating video with the Gemini API |
| `statechart` | `stack` | `any` | Checking a TLA+ model or Lean proof |
| `typescript-best-practices` | `stack` | `any` | TypeScript code |
| `activity-report` | `on-demand` | `any` | Client reports from production usage and Git history |
| `architect` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `arena` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `ask-matt` | `on-demand` | `any` | Engineering advice in the mattpocock style |
| `automate-me` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `benchmark-checklist` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `blast-radius` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `bro` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `build-focus-course` | `on-demand` | `any` | Authoring a Focus.AI course |
| `code-review` | `on-demand` | `any` | Reviewing a change |
| `codebase-design` | `on-demand` | `any` | Shaping module boundaries |
| `correct` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `create-formal-verification-skill` | `on-demand` | `any` | Adding formal verification |
| `create-verification-skill` | `on-demand` | `any` | Adding a project verification skill |
| `develop-design-md` | `on-demand` | `any` | Writing or revising a `DESIGN.md` |
| `diagnosing-bugs` | `on-demand` | `any` | Debugging |
| `figure-it-out` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `find-skills` | `on-demand` | `any` | Finding a skill for a task |
| `focus-ai-brand` | `on-demand` | `any` | Focus.AI-branded documents and visuals |
| `grill-me` | `on-demand` | `any` | Being questioned on a plan |
| `handoff` | `on-demand` | `any` | Handing work to another session |
| `how` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `implement` | `on-demand` | `any` | Implementing a planned change |
| `improve-codebase-architecture` | `on-demand` | `any` | Architecture improvement passes |
| `in-your-own-words` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `interrogate` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `ketchup` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `maintain-formal-verification-skill` | `on-demand` | `any` | Keeping formal verification current |
| `maintain-verification-skill` | `on-demand` | `any` | Keeping a verification skill current |
| `no-comments` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `paged-reports` | `on-demand` | `any` | Paged PDF reports in the Focus.AI brand |
| `poteto-help` | `on-demand` | `any` | Setting up pstack |
| `poteto-mode` | `on-demand` | `any` | pstack response style |
| `pptx-decks` | `on-demand` | `any` | Slide decks in the Focus.AI brand |
| `principle-attack-the-premise` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-boundary-discipline` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-build-the-lever` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-encode-lessons-in-structure` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-exhaust-the-design-space` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-experience-first` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-explain-the-number` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-fix-root-causes` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-foundational-thinking` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-guard-the-context-window` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-laziness-protocol` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-make-operations-idempotent` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-migrate-callers-then-delete-legacy-apis` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-minimize-reader-load` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-model-the-domain` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-never-block-on-the-human` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-outcome-oriented-execution` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-prove-it-works` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-redesign-from-first-principles` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-separate-before-serializing-shared-state` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-sequence-verifiable-units` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-subtract-before-you-add` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-test-behavior-not-implementation` | `on-demand` | `any` | Engineering principle applied while working |
| `principle-type-system-discipline` | `on-demand` | `any` | Engineering principle applied while working |
| `prototype` | `on-demand` | `any` | Throwaway spikes (fits `prototype` work) |
| `pstack-tdd` | `on-demand` | `any` | Test-driven development when asked |
| `pstack-teach` | `on-demand` | `any` | Explaining a body of work |
| `recall` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `reflect` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `research` | `on-demand` | `any` | Research before a decision |
| `research-methodology` | `on-demand` | `any` | Structured research reports |
| `resolving-merge-conflicts` | `on-demand` | `any` | Resolving merge conflicts |
| `setup-matt-pocock-skills` | `on-demand` | `any` | Configuring the mattpocock skills in a harness |
| `setup-pstack` | `on-demand` | `any` | Configuring pstack models in a harness |
| `sharpen` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `show-me-your-work` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `swarm` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `swiss-design` | `on-demand` | `any` | Swiss-style visual design |
| `tdd` | `on-demand` | `any` | Test-driven development when asked |
| `teach` | `on-demand` | `any` | Explaining a body of work |
| `tech-research` | `on-demand` | `any` | Technology and vendor research |
| `technical-writing` | `on-demand` | `any` | Technical documentation |
| `to-spec` | `on-demand` | `any` | Turning a conversation into a spec |
| `to-tickets` | `on-demand` | `any` | Splitting a spec into tickets |
| `triage` | `on-demand` | `any` | Turning raw requests into issues |
| `unslop` | `on-demand` | `any` | Editing prose |
| `wayfinder` | `on-demand` | `any` | Mapping a large effort into issues |
| `why` | `on-demand` | `any` | Agent workflow aid (see the skill description) |
| `writing-great-skills` | `on-demand` | `any` | Writing a skill |
