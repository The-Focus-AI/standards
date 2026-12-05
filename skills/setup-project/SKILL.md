---
name: setup-project
description: >
  Bring the current project onto TheFocus.AI standards, whether it is an empty directory
  or an existing repository: inspect what it has, compare it with the engineering handbook,
  report the gaps scaled to its maturity stage and stack embodiment, then recommend or make
  additive changes — mise tooling and tasks, .agents/environment.json, cloud or 1Password
  secrets, committed agent skills, Freshware docs/ specs, AGENTS.md, .gitignore, CI, and
  the testing record. Configuration and tooling only, never application code.
  Use when starting, bootstrapping, auditing, standardizing, or updating a project.
  Triggers on: "new project", "set up this project", "scaffold", "bootstrap",
  "standardize", "audit against the standards", "update to the standards".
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

Handbook pages, recipes, and other files named here (`handbook/…`, `recipes/…`,
`templates/…`) belong to `The-Focus-AI/standards`. When connected to the standards MCP
server, read them with `read_standard`; otherwise fetch
`https://standards.thefocus.ai/<path>`. Do not search the machine for a clone, and keep
working in the project directory. Paths such as `AGENTS.md`, `mise.toml`, or
`package.json` below mean the project's own files. Do not read the standards
repository's own `AGENTS.md`, `.gitignore`, or `skills-lock.json` as models; this skill
says what a project's versions of those files contain.

Start with `handbook/project-setup.md`, `handbook/development.md`,
`handbook/freshware.md`, `handbook/secrets.md`, `handbook/observability.md`,
`handbook/skills.md`, and `handbook/release.md`; read others in
`handbook/navigation.json` (plus `recipes/vercel.md`, `recipes/gcp.md`, `recipes/fnox.md`,
or `recipes/ci.md`) when the project touches their stack. Record the standards
revision you read (the MCP server's `install_skill` names it; otherwise the published
`main` commit). Only In force pages bind a project; Draft pages are recommendations
unless the project adopted them. Name conflicts with the project's own instructions
instead of silently picking a side. If the handbook is unavailable, say so rather than
inventing guidance.

## 1. Inspect

Read the project's agent instructions, README, manifests and locks, `mise.toml`,
`.agents/environment.json`, `fnox.toml`, `.gitignore`, `.pi/settings.json`,
`skills-lock.json` and installed skills, `docs/` specs/testing record, CI workflows,
and deployment configuration. Ask the user only for decisions you cannot find:

- product and **target maturity stage** (`prototype`, `development`, `alpha`, `beta`,
  `production`, or leave `unassessed` until owner approval; see `handbook/release.md`);
- **stack embodiment** (e.g. Vercel + Neon + Clerk, Google Cloud native on Cloud Run +
  Cloud SQL + GCP Secret Manager, or `umwelten` TypeScript habitat/service);
- client boundary, secrets needed, deployment target or non-deploying intent, and owner
  approvals. Never ask for passwords, secret values, or login sessions.

## 2. Report

Scale expectations to the declared or intended maturity stage (`handbook/project-setup.md`
and `handbook/release.md`): a `prototype` spike needs minimal ceremony (`mise.toml`,
`.agents/environment.json`, `.gitignore`, `.env.example`, default skills, `AGENTS.md`,
and a runnable smoke check), whereas `development` through `beta` add CI, cloud secrets,
`docs/` specs, and read-only telemetry (while still allowing a shared non-prod DB), and
`production` requires strict prod DB isolation, per-PR preview verification, read-only
oracle gates, and 1-step rollback.

Classify each finding as **conforms**, **adopted-policy gap**, **proposed improvement**,
**documented exception**, or **not applicable**. Cite the evidence (file, command, or
observation) and the handbook page with its status. An unknown is a verification gap,
not success. Distinguish commands you inspected from commands you ran.

Then list the exact changes you propose: files, `mise use` commands, skills to install,
and secret **names** with their store/vault (never values). For a read-only request,
stop here.

## 3. Apply the authorized changes

Change additively. Preserve project-specific tasks, tools, and workflows; never
downgrade a working runtime or overwrite existing files wholesale. Group changes by
risk and keep credentials, destructive migrations, public contracts, and policy
adoption behind explicit approval.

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

- Provide the tasks in `handbook/development.md`: `install`, `dev`, `lint`, `test`,
  `deploy`, plus secret tasks (`setup`, `secrets:check`, `secrets:list` from
  `recipes/fnox.md`, or `auth` / `auth-status` from `recipes/gcp.md` on native GCP).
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
`handbook/development.md` selects. Install pi extensions project-local (`-l`).

### Secrets

Match the secret store to the project's maturity and cloud stack (`handbook/secrets.md`):

- **`prototype`**: Tracked placeholder `.env.example` + gitignored `.env.local` or cloud
  workspace secret settings.
- **Google Cloud native (`development`–`production`)**: Native **GCP Secret Manager**
  with isolated named `gcloud` config in `mise.toml` `[env]`, IAM/WIF, and numeric
  version bindings (`recipes/gcp.md`), or 1Password → GSM sync if shared across clouds.
- **Vercel / multi-cloud (`development`–`production`)**: `fnox.toml` (`recipes/fnox.md`)
  against a dedicated project vault (`<Client> - <Project>` or `<Client>`) in
  `thefocusai.1password.com`—**never** a personal `my.1password.com` account or a
  built-in `Private`, `Personal`, `Employee`, `Shared`, or `default` vault.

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
`docs/decisions.jsonl`) via `spec-distill`'s `check-specs.ts init` (`handbook/freshware.md`).

### AGENTS.md

Merge, do not replace. It should state:

- the product, stack embodiment, package manager, and supported cloud workspace;
- the task commands (`mise trust`, `mise install`, `mise run install`, then `lint`, `test`);
- the secret-file preflight above and the chosen secret store/bootstrap path;
- that tools come from `mise use` and skills are installed with the skills CLI and committed;
- product maturity (`prototype`, `development`, `alpha`, `beta`, `production`, or
  `unassessed` until the owner approves a value, date, and rationale; `handbook/release.md`),
  plus `Tier 0` / read-only oracle protection (`handbook/freshware.md`);
- telemetry correlation (`request_id`/`trace_id`) and where the issue/triage workflow
  lives (`handbook/work.md`, `handbook/observability.md`).

### .gitignore

Merge these rules: `.fnox/`, `.adc.json`, `.env`, `.env.*`, `*.env`, `*.env.local` with
`!.env.example` (placeholders only), `docs/runs/`, `.pi/sessions/`, `.pi/npm/`,
`.pi/git/`, plus the stack's build output, local SQLite (`*.sqlite*`), and dependency
directories. Do not ignore `.agents/skills/` or agent skill directories such as
`.claude/skills/`; they are committed.

### Testing record and CI

For `development` and above (optional on `prototype` spikes), write `docs/testing.md`
and `.github/workflows/ci.yml` from `recipes/ci.md`. Keep its five required headings;
`N/A` means inapplicable, not unconfigured. Do not claim branch protection is
configured because a workflow exists.

## 4. Verify and hand off

Check `mise ls --current` lists every tool the project uses, then run the project's
install, lint, and test tasks with `mise run` in its cloud workspace and check that
failures propagate. Resolve secrets only when authorized (`fnox check` or `gcloud`
check), never by printing values. Do not deploy as a verification step.

Report the standards revision, changed paths, commands with results, remaining gaps and
exceptions, and decisions the owner still has to make. Installing tools is not a
passing test suite, and an audit grants no permission to merge, deploy, or adopt a
Draft page.
