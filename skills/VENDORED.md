# Skill provenance

Every skill under `skills/` is either **authored here** or **vendored** — copied in from
another TheFocus.AI repository so this repo is the single place skills are maintained.

Vendoring is a one-way move. The copy here is now canonical; the source repo's copy is
frozen history. When a vendored skill needs a change, change it here — never edit the
old location and expect the two to converge.

Install and cite skills by name. This file records attribution, not another
numbering system or installation inventory. `mise run skills:check` requires
each owned skill to appear once and checks vendored lint exemptions.

## Authored here

| Skill | Notes |
| --- | --- |
| `activity-report` | Production usage joined against Git history for client-ready reports |
| `develop-design-md` | Converted from the former design-development prompt |
| `paged-reports` | PDF mechanics split out of `focus-ai-brand` |
| `pptx-decks` | Presentation mechanics split out of `focus-ai-brand` |
| `setup-project` | Converted from the former project-setup prompt; absorbed `standardize-project` and `standards-map` |
| `tech-research` | Adapted from the `tech-research` agent in `The-Focus-AI/focus-agents` |
| `work-next-issue` | Executes the issue-to-review procedure in `handbook/work.md` |
| `build-focus-course` | Adapted from W. Schenk's local Codex course-authoring skill, 2026-10-12; maintained here |

## Vendored

| Skill | Source repo | Source commit | Vendored |
| --- | --- | --- | --- |
| `browser-automation` | The-Focus-AI/chrome-driver | `b654240` | 2026-07-25 |
| `focus-ai-brand` | The-Focus-AI/focus-ai-brand | `48b769c` | 2026-07-25 |
| `nano-banana-imagegen` | The-Focus-AI/nano-banana-cli | `42dbef7` | 2026-07-25 |
| `nano-banana-videogen` | The-Focus-AI/nano-banana-cli | `42dbef7` | 2026-07-25 |
| `research-methodology` | The-Focus-AI/focus-agents | `f684274` | 2026-07-25 |
| `architect` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `arena` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `ask-matt` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `automate-me` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `benchmark-checklist` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `blast-radius` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `bro` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `code-review` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `codebase-design` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `correct` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `create-formal-verification-skill` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `create-verification-skill` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `diagnosing-bugs` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `domain-modeling` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `figure-it-out` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `find-skills` | vercel-labs/skills | `92a9a34` | 2026-12-01 |
| `firecrawl` | firecrawl/cli | `a9a46fe` | 2026-12-01 |
| `firecrawl-agent` | firecrawl/cli | `a9a46fe` | 2026-12-01 |
| `firecrawl-crawl` | firecrawl/cli | `a9a46fe` | 2026-12-01 |
| `firecrawl-download` | firecrawl/cli | `a9a46fe` | 2026-12-01 |
| `firecrawl-interact` | firecrawl/cli | `a9a46fe` | 2026-12-01 |
| `firecrawl-map` | firecrawl/cli | `a9a46fe` | 2026-12-01 |
| `firecrawl-parse` | firecrawl/cli | `a9a46fe` | 2026-12-01 |
| `firecrawl-scrape` | firecrawl/cli | `a9a46fe` | 2026-12-01 |
| `firecrawl-search` | firecrawl/cli | `a9a46fe` | 2026-12-01 |
| `grill-me` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `grill-with-docs` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `grilling` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `handoff` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `how` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `implement` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `improve-codebase-architecture` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `in-your-own-words` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `interrogate` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `ketchup` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `maintain-formal-verification-skill` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `maintain-verification-skill` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `make-bot-ui` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `no-comments` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `poteto-help` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `poteto-mode` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-attack-the-premise` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-boundary-discipline` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-build-the-lever` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-encode-lessons-in-structure` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-exhaust-the-design-space` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-experience-first` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-explain-the-number` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-fix-root-causes` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-foundational-thinking` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-guard-the-context-window` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-laziness-protocol` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-make-operations-idempotent` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-migrate-callers-then-delete-legacy-apis` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-minimize-reader-load` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-model-the-domain` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-never-block-on-the-human` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-outcome-oriented-execution` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-prove-it-works` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-redesign-from-first-principles` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-separate-before-serializing-shared-state` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-sequence-verifiable-units` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-subtract-before-you-add` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-test-behavior-not-implementation` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `principle-type-system-discipline` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `prototype` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `pstack-tdd` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `pstack-teach` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `recall` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `reflect` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `research` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `resolving-merge-conflicts` | mattpocock/skills | `153fc1b` | 2026-12-01 |
| `setup-matt-pocock-skills` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `setup-pstack` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `sharpen` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `show-me-your-work` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `statechart` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `swarm` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `swiss-design` | zeke/swiss-design-skill | `285009f` | 2026-12-01 |
| `tdd` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `teach` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `technical-writing` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `to-spec` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `to-tickets` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `triage` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `typescript-best-practices` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `unslop` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `wayfinder` | mattpocock/skills | `a496f55` | 2026-12-01 |
| `why` | cursor/plugins | `4dd1d05` | 2026-12-01 |
| `writing-great-skills` | mattpocock/skills | `6bcbcb0` | 2026-12-01 |

These rows record **import provenance**, not a claim that today's text is an
unmodified upstream copy. Original authors are not inferred from repository
ownership; retain the source history where an author is not recorded here.

`browser-automation` now targets an available `agent-browser`, with
version-matched help and explicit dependency preflight. The chrome-driver
source remains historical provenance, not a required plugin installation.
The Nano Banana skills still document the CLI maintained in
`The-Focus-AI/nano-banana-cli`; installing a skill does not install that CLI.

## Maintenance and verification

On 2026-10-30, an Amp agent adapted the owned skills for portability and current
corpus conventions. This records the maintenance work, not original authorship:

- `browser-automation` / `paged-reports`: replaced plugin-private binaries with
  `agent-browser` preflight and current-page PDF output. Checked the installed
  0.38.1 help; retained page-break, component, and magazine procedures. Paged
  templates expose a completion/error signal instead of printing mid-pagination.
- `pptx-decks`: project-local, approved PptxGenJS tooling and semantic tokens
  from the project's design/brand source, not a duplicated Focus palette.
- `nano-banana-imagegen` / `nano-banana-videogen`: checked published 1.0.10's
  `package.json` and `cli.ts` against upstream
  `42dbef71bbf9dfa3aeb6721b7c3adee4adf98573`. Added approval-gated mise pins,
  fnox declarations, and secret-file preflight. Corrected the audio flag/cost
  guidance from source; no provider generation or API keys were used.
- Audit and research skills were aligned to the then-numbered corpus, preserving
  attribution and distinguishing proposals from authority to act. The handbook
  redesign later replaced those paths and metadata without re-verifying provider behavior.

These capabilities remain optional named sources. `handbook/skills.md` and the root
`skills-lock.json` own the default set; this register does not imply every
registered skill is installed by default. Verification of instructions and
syntax does not establish live provider behavior or visual quality of a future
generated artifact.

## Third-party skills vendored on 2026-12-01

The 88 external skills of the former 90-skill lock (commit `709472d`) were copied
unchanged from their locked commits: Matt Pocock's skills (`mattpocock/skills`,
MIT), pstack by Lauren Tan (`cursor/plugins` `pstack/skills/`, MIT), Firecrawl
(`firecrawl/cli`, ISC per its `package.json`, which ships no license file),
`find-skills` (`vercel-labs/skills`, MIT), and `swiss-design`
(`zeke/swiss-design-skill`, MIT). Each MIT skill carries its source's `LICENSE`.
The copies here are now canonical; upstream changes are reviewed and copied by hand.

Changes from upstream:

- pstack's `tdd` and `teach` are vendored as `pstack-tdd` and `pstack-teach`,
  because Matt Pocock's skills hold those names. `poteto-help` and the
  `poteto-mode` bug-fix playbook now name the renamed skills.
- `ketchup-video` and pstack's other skills outside the former lock are not vendored.

`spec-distill` and `spec-verify` stay in `The-Focus-AI/session-spec-verify`, which
remains their canonical home; the default set installs them from there.

## Follow-ups in the source repos

Vendoring copied the files; it did not clean up the originals. At import, the
source repositories retained their skill directories. Recheck each source
before proposing removal and a README pointer here; their current cleanup
status has not been verified as a group. That work is outside this repository
and was not performed by the portability update.
