---
name: setup-project
description: >
  Bring the current project onto TheFocus.AI standards, whether it is an empty directory
  or an existing repository: inspect what it has, compare it with handbook.md, report the
  gaps scaled to its maturity stage and stack embodiment, then recommend or make additive
  changes — mise tooling and tasks, .agents/environment.json, cloud or 1Password secrets,
  committed agent skills, Freshware docs/ specs, AGENTS.md, .gitignore, CI, and the testing
  record. Configuration and tooling only, never application code.
  Use when starting, bootstrapping, auditing, standardizing, or updating a project,
  or when asked whether the project matches its declared maturity.
  Triggers on: "new project", "set up this project", "scaffold", "bootstrap",
  "standardize", "audit against the standards", "update to the standards",
  "are we doing the right thing for our current maturity level", "maturity audit".
---

# Set up or update a project

The project is the current working directory. An empty directory is a new project,
not a sign that the project lives elsewhere: never search the home directory or other
checkouts for it, and make every change inside the current directory. Inspect the
project, compare it with the handbook, report what you found, then make the changes
the user authorized. A read-only request ("audit", "what's missing") stops at the
report. Never write application source code or invent application tests to make a
project look finished.

## Read the handbook

`handbook.md`, `recipes/…`, `handbook/…`, and `templates/…` named below belong to
`The-Focus-AI/standards`. When connected to the standards MCP server, read them with
`read_standard`; otherwise fetch `https://standards.thefocus.ai/<path>`. Do not search
the machine for a clone, and keep working in the project directory. Paths such as
`AGENTS.md`, `mise.toml`, or `package.json` below mean the project's own files.

Start with `handbook.md`, then read only the stack-specific recipes the project needs
(`recipes/vercel.md`, `recipes/gcp.md`, `recipes/fnox.md`, `recipes/clerk.md`,
`recipes/ci.md`, or `recipes/a2a-server.md`). Record the standards commit SHA you read
(the MCP server's `install_skill` names it; otherwise the published `main` commit). Name
conflicts with the project's own instructions instead of silently picking a side. If the
handbook is unavailable, say so rather than inventing guidance.

## 1. Inspect

Read the project's agent instructions, README, manifests and locks, `mise.toml`,
`.agents/environment.json`, `fnox.toml`, `.gitignore`, `.pi/settings.json`,
`skills-lock.json` and installed skills, `docs/` specs/testing record, CI workflows,
and deployment configuration. Ask the user only for decisions you cannot find:

- product and **target maturity stage** (`prototype`, `development`, `alpha`, `beta`,
  `production`, or leave `unassessed` until owner approval; see `handbook.md`);
- **stack embodiment** (Vercel + Neon + Clerk, Google Cloud native on Cloud Run +
  Cloud SQL + GCP Secret Manager, or `umwelten` TypeScript habitat/service);
- client boundary, secrets needed, deployment target or non-deploying intent, and owner
  approvals. Never ask for passwords, secret values, or login sessions.

## 2. Report

Scale expectations to the declared or intended maturity stage (`handbook.md`): a
`prototype` spike needs minimal ceremony (`mise.toml`, `.agents/environment.json`,
`.gitignore`, `.env.example`, default skills, `AGENTS.md`, and a runnable smoke check),
whereas `development` through `beta` add CI, cloud secrets, `docs/` specs, and read-only
telemetry (while allowing one shared non-prod DB), and `production` requires strict prod
DB isolation, per-PR preview verification, read-only oracle gates, and 1-step rollback.

Classify each finding as **conforms**, **gap**, **documented exception**, or **not
applicable**. Cite the evidence (file, command, or observation) and the section of
`handbook.md` or recipe. Distinguish commands you inspected from commands you ran.

Then list the exact changes you propose: files, `mise use` commands, skills to install,
and secret **names** with their store/vault (never values). For a read-only request,
stop here.

## 3. Apply the authorized changes

Change additively. Preserve project-specific tasks, tools, and workflows; never
downgrade a working runtime or overwrite existing files wholesale. Group changes by
risk and keep credentials, destructive migrations, public contracts, and release gates
behind explicit approval.

### Tooling, tasks, and cloud workspace

Install tools with mise; it is the only thing installed outside the project.

1. If `command -v mise` finds nothing, install it with `curl https://mise.run | sh`
   (into `~/.local/bin`, no root) and use `~/.local/bin/mise` until the shell picks it up.
2. Add every tool with `mise use --pin <tool>@<version>`, which resolves the version,
   installs it, and writes `[tools]` in `mise.toml`. Never write `[tools]` entries by
   hand, never type a version you have not seen mise resolve, and never install
   project tools with `npm install -g`, `brew`, `pip`, or `npx`.
3. Take versions from the standards repository's root `mise.toml` (reviewed pins of
   node, fnox, op, skills, markdownlint-cli2, and pi). For a tool it does not list
   (such as `npm:pnpm` or `gcloud`), run `mise use --pin <tool>` and keep the version
   mise resolved.
4. Run tools through mise (`mise exec -- <tool>` or `mise run <task>`), and run
   `mise trust` after reading the configuration.

- Provide the tasks in `handbook.md`: `install`, `dev`, `lint`, `test`, `deploy`, plus
  secret tasks (`setup`, `secrets:check`, `secrets:list` from `recipes/fnox.md`, or
  `auth` / `auth-status` from `recipes/gcp.md` on native GCP).
- Commit `.agents/environment.json` so cloud VMs bootstrap (`install` command, keeping
  any host-injected credential proxy bin directory ahead of mise shims on `PATH`).
- `lint`, `test`, and `deploy` fail until they run real checks or a documented release
  path; a non-deploying repository records why in `deploy`. No application yet is an
  honest gap, not a fake test.
- For a JavaScript/TypeScript project use `pnpm` with a committed lock, and recommend
  `umwelten` (`@umwelten/pi`, `@umwelten/evaluation`, `@umwelten/sessions`,
  `@umwelten/habitat`) when the project runs agent loops, evals, or habitats. Do not
  create a Node manifest for a non-Node project.

### pi and umwelten

When the project uses pi or `@umwelten/pi`, merge `.pi/settings.json`: `npmCommand`
`["mise", "exec", "node", "--", "npm"]`, `sessionDir` `.pi/sessions`, and the packages
in the standards `.pi/settings.json`. Install pi extensions project-local (`-l`).

### Secrets

Match the secret store to the project's maturity and cloud stack (`handbook.md`):

- **`prototype`**: Tracked placeholder `.env.example` + gitignored `.env.local` or cloud
  workspace secret settings.
- **Google Cloud native (`development` to `production`)**: Native **GCP Secret Manager**
  with isolated named `gcloud` config in `mise.toml` `[env]`, IAM/WIF, and numeric
  version bindings (`recipes/gcp.md`), or 1Password to GSM sync if shared across clouds.
- **Vercel / multi-cloud (`development` to `production`)**: `fnox.toml` (`recipes/fnox.md`)
  against a dedicated project vault (`<Client> - <Project>` or `<Client>`) in
  `thefocusai.1password.com`, never a personal `my.1password.com` account or a built-in
  `Private`, `Personal`, `Employee`, `Shared`, or `default` vault.

Before any secret-file write, check every path separately with
`git check-ignore -q -- <path>` and `git ls-files -- <path>`; stop if a secret file is
tracked and report its path without its contents. Do not provision, move, or delete
secrets without explicit approval.

### Skills and Freshware specs

Skills are committed to the project, not restored on clone. Call `list_skills` to see
what is available and which skills are defaults, then install with `install_skill`:
`{ skill: "defaults" }` for the default set, or a skill's name for one more. Run the
commands it returns in the project root: they pin the skills CLI with `mise use` and
run it with `mise exec`. Review and commit `skills-lock.json`, `.agents/skills/`, and
any agent-specific skill directories the CLI wrote. Keep deliberate extras and newer
pins the project already has; compare source, path, and ref, not just names.

For projects at `alpha` or higher (or whenever authorized), initialize the Freshware
`docs/` layout (`docs/INDEX.md`, `docs/standards/`, `docs/specs/`, `docs/oracles/`,
`docs/decisions.jsonl`) via `spec-distill`'s `check-specs.ts init` (`handbook.md`). When a
`beta` or `production` project captures user feedback in a database `feedback` table, also
recommend `install_skill({ skill: "triage-feedback" })` and the scheduled cloud triage
workflow in `recipes/ci.md`.

### AGENTS.md

Merge, do not replace. It should state:

- the product, stack embodiment, package manager, and supported cloud workspace;
- the task commands (`mise trust`, `mise install`, `mise run install`, then `lint`, `test`);
- the secret-file preflight above and the chosen secret store/bootstrap path;
- that tools come from `mise use` and skills are installed with the skills CLI and committed;
- product maturity (`prototype`, `development`, `alpha`, `beta`, `production`, or
  `unassessed` until the owner approves a value, date, and rationale; `handbook.md`),
  plus `Tier 0` / read-only oracle protection;
- telemetry correlation (`request_id`/`trace_id`) and where the issue/triage workflow
  lives (`handbook.md`).

### .gitignore

Merge these rules: `.fnox/`, `.adc.json`, `.env`, `.env.*`, `*.env`, `*.env.local` with
`!.env.example` (placeholders only), `docs/runs/`, `.pi/sessions/`, `.pi/npm/`,
`.pi/git/`, plus the stack's build output, local SQLite (`*.sqlite*`), and dependency
directories. Do not ignore `.agents/skills/` or agent skill directories such as
`.claude/skills/`; they are committed.

### Testing record and CI

For `development` and above (optional on `prototype` spikes), write `docs/testing.md`
and `.github/workflows/ci.yml` from `recipes/ci.md`. Keep its five required headings;
`N/A` means inapplicable, not unconfigured.

### Maturity audit

When asked "are we doing the right thing for our current maturity level?" (or after
a setup that changes maturity), run this checklist and stop with a report. Do not
change maturity yourself.

1. **Read the declared maturity.** Open `AGENTS.md`. Take the recorded maturity,
   approval date, and rationale. If any of those are missing, the level is
   `unassessed`: say so first and do not assume a level. Levels, in order:
   `prototype` < `development` < `alpha` < `beta` < `production`.
2. **Load the catalog.** Read `handbook/maturity.md` (MCP
   `read_standard({ path: "handbook/maturity.md" })`), the item-by-item companion to
   the matrix in `handbook.md` (Right-sized ceremony: project maturity). For every
   row whose **From** is `any` or at or below the declared maturity and whose
   **Applies when** condition holds, look in the repository for the row's **Check**;
   for a skill, look for it in the project's `skills-lock.json` and `.agents/skills/`.
   Cover the database and secret boundary, CI and verification, installed skills,
   recipes, and opt-in automations (`triage-feedback`, issue dispatch). At
   `unassessed`, only `maturity-record` is required.
3. **Classify each row.**
   - **Missing required:** tier `default` or `required`, or `stack` when that stack
     is in use, and the check fails. Name the item and what is absent.
   - **Eligible opt-in:** tier `opt-in`, **From** at or below the maturity, not yet
     enabled. One line of cost and benefit; enabling it needs the owner's yes.
     Issue dispatch at `alpha` is eligible only with owner approval recorded in
     `AGENTS.md`.
   - **Ahead of stage:** present and gating work (blocking checks, approvals,
     separate environments, unattended agents) while **From** is above the
     maturity, for example issue dispatch below `alpha` or a separate staging
     environment at any level. The owner keeps it deliberately or drops it.
   - `on-demand` rows are never a gap and never ahead of stage.
4. **Report.** Open with the declared maturity (or `unassessed`) and the standards
   revision. Then three lists: missing required, eligible opt-ins, ahead of stage,
   each item with its catalog name and evidence. End with the owner's next decision.
   Do not change maturity, install skills, or enable opt-ins as part of the report.

### Issue dispatch (opt-in)

Off by default. Offer it for `beta` and later once CI, preview deploys, and
`preview/e2e` are green, and never install it without the owner's yes: the `ready`
label then launches unattended cloud agents. Follow `recipes/issue-dispatch.md`
(MCP `read_standard({ path: "recipes/issue-dispatch.md" })`). It ships two
templates, `WORKFLOW.example.md` and `dispatch-ready-issues.example.yml`, that you
read from the standards server the same way.

1. Create the `ready`, `active`, and `blocked` labels if they are missing.
2. Copy the policy template to `WORKFLOW.md` with `enabled: false` and the workflow
   template to `.github/workflows/dispatch-ready-issues.yml`.
3. Add the `issue:dispatch` mise task for the owner's agent runner and a GitHub
   Environment named `issue-dispatch` holding only non-production secrets.
4. Record it in `AGENTS.md` and `docs/testing.md`. Turning on `enabled: true` is a
   separate reviewed PR after the recipe's verification steps pass.

## 4. Verify and hand off

Check `mise ls --current` lists every tool the project uses, then run the project's
install, lint, and test tasks with `mise run` in its cloud workspace and check that
failures propagate. Resolve secrets only when authorized (`fnox check` or `gcloud`
check), never by printing values. Do not deploy as a verification step.

Report the standards revision, changed paths, commands with results, remaining gaps and
exceptions, and decisions the owner still has to make.
