---
title: Changelog
summary: Notable additions and revisions to the Focus engineering handbook, recipes, and skills.
---

Substantive updates to handbook guidance, platform recipes, and shared agent skills.
Subscribe via [the RSS feed](https://standards.thefocus.ai/feed.xml) to consume new
entries in Focus.AI Labs or any feed reader. Formatting, typo, and lint-only commits
are omitted.

## 2026-12-17 — Categorize every skill and recipe by project maturity

Added a maturity map that tags every skill, recipe, contract, and automation with a
tier (`default`, `required`, `stack`, `opt-in`, `on-demand`) and the first maturity
level at which it applies. The handbook's maturity matrix now shows what each level
adds and places issue dispatch on `beta` and `production` (`alpha` only with recorded
owner approval); `docs/testing.md` moved to `development` to match `recipes/ci.md`.
`setup-project` gained a Maturity audit that answers "are we doing the right thing for
our current maturity level?", `skills.html` badges and filters skills by tier, and
`list_skills` on the MCP server tags every skill with `{maturity: tier, from level}`.

- [Maturity map](handbook/maturity.md)
- [Right-sized ceremony: project maturity](handbook.md#right-sized-ceremony-project-maturity)
- [Find the right skill](skills.html)
- [Set up a project](skills/setup-project/SKILL.md)

## 2026-12-17 — Add label-gated issue dispatch to cloud agents

Added an opt-in way to hand `ready` issues to unattended cloud coding agents, adapted
from OpenAI Symphony's pattern without its daemon. A repository-owned `WORKFLOW.md`
holds the policy and prompt; a GitHub Actions workflow checks that a person with write
access applied `ready`, claims the issue (`ready` to `active`), launches one agent per
issue through a project `mise run issue:dispatch` task, and reconciles closed, released,
handed-off, and stalled claims with bounded retries. `work-next-issue` gained a
dispatched mode that stops at a Draft PR with a preview, `setup-project` offers the
workflow as an off-by-default step for beta and later, and `triage-feedback` now
proposes `ready` instead of applying it.

- [Dispatch ready issues to cloud agents](recipes/issue-dispatch.md)
- [WORKFLOW.md template](templates/WORKFLOW.example.md)
- [Dispatch workflow template](templates/dispatch-ready-issues.example.yml)
- [Work the next issue](skills/work-next-issue/SKILL.md)
- [Set up a project](skills/setup-project/SKILL.md)
- [Triage production feedback](skills/triage-feedback/SKILL.md)

## 2026-12-07 — Fix MCP OAuth RFC 9728 resource URL, add CIMD, and publish llms.txt

Aligned `standards.thefocus.ai/mcp` OAuth 2.1 discovery with strict MCP clients (including
Antigravity): `/.well-known/oauth-protected-resource` and
`/.well-known/oauth-protected-resource/mcp` now return
`"resource": "https://standards.thefocus.ai/mcp"` matching the MCP endpoint URL (RFC 9728
§3.3), `/.well-known/oauth-authorization-server` supports **Client ID Metadata Documents**
(`"client_id_metadata_document_supported": true`) alongside Dynamic Client Registration,
and `/oauth/authorize` accepts ephemeral loopback ports per RFC 8252 §7.3. Published
`/llms.txt` and added an unauthenticated HTTPS fallback hint on `401 /mcp` pointing agents
to `/handbook.md` when OAuth has not been completed yet.

- [Master engineering handbook](handbook.md)
- [Authorize service calls](handbook/service-access.md)
- [Isolate client sign-in](handbook/sign-in.md)

## 2026-12-07 — Add artifacts.thefocus.ai publishing recipe and default skill

Added [recipes/artifacts.md](recipes/artifacts.md) and linked it from
[handbook.md](handbook.md) to standardize publishing shareable HTML reports, prototypes,
static bundles (`/a/{id}`), wildcard-root PWAs (`{id}.artifacts.thefocus.ai`), and
collaborative Markdown Living Docs (`/d/{id}` and `/r/{id}`) through
`artifacts.thefocus.ai` (`@the-focus-ai/artifacts` CLI or remote OAuth 2.1 MCP at
`https://artifacts.thefocus.ai/mcp`), including unlisted-URL and out-of-band `--password`
safety rules. Added the official `artifacts` skill from
[`The-Focus-AI/artifacts.thefocus.ai`](https://github.com/The-Focus-AI/artifacts.thefocus.ai)
(pinned at `8f52dcdf70587887499f9f47e5912670c533153f`, v1.5.0) to
[skills-lock.json](skills-lock.json) so `install_skill({ skill: "defaults" })` installs it.

- [Publish shareable artifacts and Living Docs](recipes/artifacts.md)
- [Master engineering handbook](handbook.md)
- [Agent skills catalog](skills.html)

## 2026-12-05 — Unify into one master handbook.md on Astro with Freshware, feedback triage, and maturity

Consolidated the fragmented handbook pages into one agent-first master document
([handbook.md](handbook.md)) and replaced the custom 3,000-line static generator and
`Draft` / `In force` ceremony with Astro (`site/`). Put the two project entry points
(**Attach `standards.thefocus.ai/mcp`** or **Copy prompt**), core principles, Freshware
three-tier mutation hygiene, closed-loop forward/backward feedback, the scheduled
production feedback database triage automation (`triage-feedback` skill), the five-stage
maturity ladder (`prototype` through `production`), and stack embodiments (Vercel, Google
Cloud Native with Pattern C Secret Manager and Cloud Run `--tag pr-<N>` previews, and
`umwelten` habitats) front and center. Highlighted the minimum recommended skill set and
upstream repository links on [/skills.html](skills.html), and sanitized client/project
names from public GCP and Clerk recipes.

- [Master engineering handbook](handbook.md)
- [Deploy on GCP](recipes/gcp.md)
- [Configure CI and failure routing](recipes/ci.md)

## 2026-12-05 — Advance spec-distill and spec-verify to 4384f71

Advanced `spec-distill` and `spec-verify` in [skills-lock.json](skills-lock.json) from
`5aa3a69` to `4384f71` (`The-Focus-AI/session-spec-verify` `main`), picking up the
cold-rebuild coverage rule requiring every observable code behavior to appear as a pack
rule rather than only in `decisions.jsonl` or `oracles/`.

- [Master engineering handbook](handbook.md)

## 2026-12-04 — Add modern-web-guidance to default skills

Added `modern-web-guidance` from
[GoogleChrome/modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance)
(pinned at `9eb7c28`, v1.0.3) to the default project skill set in
[skills-lock.json](skills-lock.json) and `.agents/skills/`, so
`install_skill({ skill: "defaults" })` installs it alongside the existing defaults.

- [Master engineering handbook](handbook.md)

## 2026-12-01 — Vendor third-party skills

The 88 third-party skills of the former lock (Matt Pocock's, pstack, Firecrawl,
`find-skills`, and `swiss-design`) are now under `skills/`, copied unchanged from their
locked commits with their licenses, so the MCP server serves and installs them like
owned skills. pstack's `tdd` and `teach` are `pstack-tdd` and `pstack-teach`.
`spec-distill` and `spec-verify` stay in session-spec-verify.

- [Skill provenance](skills/VENDORED.md)

## 2026-12-01 — Set up projects through MCP; commit installed skills

`setup-project` now works in the project itself: connected to the standards MCP
server, it inspects the project, compares it with the handbook, reports gaps, and
applies authorized changes, for new and existing repositories alike. Projects commit
installed skills (`skills-lock.json` and `.agents/skills/`) instead of restoring 90
skills from GitHub on every install and CI run.

- [Master engineering handbook](handbook.md)

## 2026-11-30 — Skills MCP server for standards.thefocus.ai

Added `server/`, which serves the owned skills over the MCP Skills extension behind
GitHub sign-in and records each user's email and skill loads, building the static site
and server into one Vercel output.

- [Master engineering handbook](handbook.md)

## 2026-11-28 — Enforce company 1Password Business account

Required TheFocus.AI's company 1Password Business account (`thefocusai.1password.com`)
and dedicated project vaults (`<Client> - <Project>` or `<Client>`), refusing personal
`my.1password.com` accounts and built-in `Private`, `Personal`, `Employee`, `Shared`, or
`default` vaults.

- [Give and remove access](handbook/access.md)
- [Configure fnox and secret delivery](recipes/fnox.md)

## 2026-11-22 — Monograph design system and reading ruler

Introduced self-hosted Source Serif 4 and Courier Prime typography and verified WCAG AA
contrast tokens in [DESIGN.md](DESIGN.md).

- [DESIGN.md](DESIGN.md)

## 2026-11-21 — Add changelog and RSS 2.0 feed

Added [CHANGELOG.md](CHANGELOG.md) and deterministic RSS 2.0 feed generation at
`feed.xml`.

- [Changelog](CHANGELOG.md)

## 2026-11-20 — Single-file macOS menu bar app recipe

Documented architecture, TCC-safe bundling, reproducible icon generation, and GitHub
Releases for native Swift menu bar utilities.

- [Build and release single-file macOS menu bar apps](recipes/macos-menubar-app.md)

## 2026-11-18 — Access map and 1Password group governance

Added group-based project vault onboarding, offboarding, and service-account token
rotation procedures with an example access map.

- [Give and remove access](handbook/access.md)
- [Example access map](templates/access-map.example.md)

## 2026-11-15 — Workbench A2A and MCP Apps integration state machines

Documented the nine integration lifecycles across service auth, human delegation grants,
A2A conversations, interactive MCP App views, and coordinated cutovers.

- [Build an agent service](handbook/agent-services.md)
- [Run an agent conversation](handbook/conversations.md)
- [Host interactive agent views](handbook/mcp-apps.md)
- [Integration cutover and recovery](handbook/release.md)
- [Workbench integration evidence](evidence/workbench-integration.md)
