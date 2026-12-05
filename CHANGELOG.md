---
title: Changelog
summary: Notable additions and revisions to the Focus engineering handbook, recipes, and skills.
---

Substantive updates to handbook guidance, platform recipes, and shared agent skills.
Subscribe via [the RSS feed](https://standards.thefocus.ai/feed.xml) to consume new
entries in Focus.AI Labs or any feed reader. Formatting, typo, and lint-only commits
are omitted.

## 2026-12-05 — Add Freshware, observability, graduated maturity, and cloud embodiments

Added [Structure software as freshware](handbook/freshware.md) and
[Observe and route production signals](handbook/observability.md), separating invariant
engineering principles from stack embodiments (Vercel + Neon + Clerk, Google Cloud
native with Cloud Run + Cloud SQL + GCP Secret Manager, and `umwelten` TypeScript
habitats/services). Replaced `alpha / client-testing / production` with a five-stage
maturity ladder (`prototype`, `development`, `alpha`, `beta`, `production`) so quick
spikes carry minimal ceremony, `development` through `beta` can share one non-production
database, and `production` enforces strict database isolation, read-only oracle gates,
live preview verification, and one-step rollback. Updated `setup-project`, secret
guidance, and the GCP recipe with native Secret Manager (`Pattern C`), Cloud Run
`--no-traffic --tag pr-<N>` previews, and four-class stressor triage into Slack threads.

- [Structure software as freshware](handbook/freshware.md)
- [Observe and route production signals](handbook/observability.md)
- [Start or update a project](handbook/project-setup.md)
- [Develop in the cloud](handbook/development.md)
- [Handle secrets](handbook/secrets.md)
- [Verify and release](handbook/release.md)
- [Deploy on GCP](recipes/gcp.md)

## 2026-12-05 — Advance spec-distill and spec-verify to 4384f71

Advanced `spec-distill` and `spec-verify` in [skills-lock.json](skills-lock.json) from
`5aa3a69` to `4384f71` (`The-Focus-AI/session-spec-verify` `main`), picking up the
cold-rebuild coverage rule requiring every observable code behavior to appear as a pack
rule rather than only in `decisions.jsonl` or `oracles/`.

- [Install and maintain skills](handbook/skills.md)

## 2026-12-04 — Add modern-web-guidance to default skills

Added `modern-web-guidance` from
[GoogleChrome/modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance)
(pinned at `9eb7c28`, v1.0.3) to the default project skill set in
[skills-lock.json](skills-lock.json) and `.agents/skills/`, so
`install_skill({ skill: "defaults" })` installs it alongside the existing defaults.

- [Install and maintain skills](handbook/skills.md)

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
applies authorized changes, for new and existing repositories alike. It absorbs
`standardize-project` and `standards-map`. The `default-project` template, its
bootstrap script, and the `restore-skills.mjs` helper are removed; their content now
lives in the owning pages, such as the `setup` task in the fnox recipe and the testing
record in the CI recipe.

Projects commit installed skills (`skills-lock.json` and `.agents/skills/`) instead of
restoring 90 skills from GitHub on every install and CI run. The default set shrinks to
`setup-project`, `work-next-issue`, `grill-with-docs` with `grilling` and
`domain-modeling`, and `spec-distill` and `spec-verify` from session-spec-verify.
`install_skill({ skill: "defaults" })` returns the commands that install it.

- [Start or update a project](handbook/project-setup.md)
- [Install and maintain skills](handbook/skills.md#commit-installed-skills)

## 2026-11-30 — Skills MCP server for standards.thefocus.ai

Added `server/`, which serves the owned skills over the MCP Skills extension behind
GitHub sign-in and records each user's email and skill loads. It builds the
handbook and the server into one Vercel output. It is not deployed: the site stays
on GitHub Pages until the owner approves the move. Hosts without the Skills
extension, such as pi and Claude Code, read the same skills through the
`list_skills` and `read_skill` tools. Repository files that skills reference, such
as `scripts/setup-default-project.sh` and `templates/default-project/`, are served
through `read_standard` and published statically beside the handbook.
`install_skill` returns the `skills add` command, pinned to the deployed commit,
that installs a skill into the caller's project and its `skills-lock.json`.
Skills and standards files read over MCP now start with the standards files they name
and how to fetch them, including a download command that lets scripts such as
`scripts/setup-default-project.sh` run without a local clone.
The server now sends MCP instructions that tell hosts where to start and that
standards files are fetched, not searched for on disk. A skill that runs a script
gets one download command instead of being told to read the same files twice, and
`setup-project` no longer assumes it runs inside a clone.

- [Install and maintain skills](handbook/skills.md#serve-owned-skills-over-mcp)

## 2026-11-15 — Unified update prompt, raw Markdown endpoints, and company 1Password vault enforcement

Unified the copyable update-project prompt card and JavaScript copy buttons across
`index.html`, `handbook/update-project.html`, and `README.md`, published raw `.md`
endpoints (`handbook/*.md`, `recipes/*.md`, `evidence/*.md`, `CHANGELOG.md`, `DESIGN.md`)
on `standards.thefocus.ai`, and pinned secret guidance and `mise run setup` to
TheFocus.AI's company 1Password Business account (`thefocusai.1password.com`) while
rejecting personal `my.1password.*` accounts and built-in `Private`/`Personal`/`default` vaults.

- [Update a project](handbook/update-project.md)
- [Handle secrets](handbook/secrets.md)
- [Give and remove access](handbook/access.md)
- [Configure fnox and secret delivery](recipes/fnox.md)

## 2026-11-15 — Inkling monograph typography, reading-ruler navigation, and status ledger

Migrated the engineering handbook renderer and `DESIGN.md` tokens to the Inkling
monograph palette (`sheet`, `page`, petrol `action`, and vermilion `attention`),
self-hosted `Source Serif 4` and `Courier Prime` WOFF2 fonts, clickable inline document
path badges, a `⌘K` spotlight palette, per-page authority status badges (`Draft`,
`In force`, `Reference`, `Evidence`), an overview document-authority and project-maturity
ledger, and a spatially grounded reading-ruler sidebar whose active bracket and
scroll-spy bead track the current page's own sections 1:1.

- [Handbook design](DESIGN.md)
- [Maintain the handbook](handbook/maintaining.md)
- [Verify and release](handbook/release.md)

## 2026-11-14 — Curated changelog and RSS 2.0 feed

Added a root `CHANGELOG.md` rendered to `changelog.html` and a deterministic RSS 2.0
feed (`feed.xml`) with `<link rel="alternate" type="application/rss+xml">`
autodiscovery across every page so TheFocus.AI Labs and feed readers can consume
handbook, recipe, and skill updates.

- [Maintain the handbook](handbook/maintaining.md)
- [Changelog](CHANGELOG.md)

## 2026-11-14 — Single-file macOS menu bar app build and release recipe

Added a reference procedure for native Swift menu bar utilities that run in both
`./app.swift` script mode and TCC-safe `.app` bundle mode, with headless CLI
inspection, `sed`-isolated unit testing, deterministic CoreGraphics `.icns`
generation, and universal `arm64` + `x86_64` GitHub Releases.

- [Build and release single-file macOS menu bar apps](recipes/macos-menubar-app.md)
- [Develop in a cloud workspace](handbook/development.md)
- [Verify and release](handbook/release.md)

## 2026-11-14 — Organization access map and self-repairing secret setup

Added draft guidance for giving and removing access across 1Password, GitHub, cloud
platforms, and client groups from a single project access map. Updated the default
project template's `mise run setup` task to verify vault reads and repair missing or
expired local service-account tokens into `.fnox/env`.

- [Give and remove access](handbook/access.md)
- [Keep secrets out of code and chat](handbook/secrets.md)
- [1Password and fnox](recipes/fnox.md)
- [Example access map](templates/access-map.example.md)

## 2026-11-09 — Integration state machines, cutover recovery, and self-hosted display typography

Clarified request, conversation, MCP App view, and cutover/rollback state machines
across the agent integration and release pages, and self-hosted the Barlow Condensed
WOFF2 display font with offline build verification.

- [Expose an agent service](handbook/agent-services.md)
- [Carry conversations across turns](handbook/conversations.md)
- [Embed interactive MCP App views](handbook/mcp-apps.md)
- [Verify and release](handbook/release.md)
- [Handbook design](DESIGN.md)

## 2026-11-08 — Task-oriented engineering handbook and generated skills catalog

Replaced the numbered document registry with a task-navigated handbook featuring
full-text search, a copyable repository-update prompt, an agent-readable
`handbook.md` bundle, and a skills catalog derived from `skills-lock.json` and owned
`skills/` directories while preserving Draft status.

- [Start a new project](handbook/project-setup.md)
- [Update an existing project](handbook/update-project.md)
- [Install and maintain skills](handbook/skills.md)
- [Maintain the handbook](handbook/maintaining.md)

## 2026-10-28 — Testing and release record, project audit prompt, and pstack skills

Added draft verification and release gates alongside the five-section
`docs/testing.md` operational record, expanded project audit and standardization
guidance, and pinned `pstack` skills from `cursor/plugins` in the shared skills lock.

- [Verify and release](handbook/release.md)
- [Update an existing project](handbook/update-project.md)
- [Install and maintain skills](handbook/skills.md)
- [GitHub Actions CI](recipes/ci.md)
- [Skills lock](skills-lock.json)

## 2026-10-12 — Course authoring skill in the standards catalog

Added the optional `build-focus-course` skill with lesson-pattern and platform
references for structuring Focus courses.

- [build-focus-course skill](skills/build-focus-course/SKILL.md)
- [Install and maintain skills](handbook/skills.md)
