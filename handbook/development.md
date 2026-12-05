---
title: Develop in the cloud
summary: One tool manifest and the same runnable tasks for people, agents, and CI.
status: Draft
---

Use an Amp orb, Cursor cloud environment, or equivalent reproducible workspace.
A person's laptop is for review and personal authentication, not a required
database host or build server. Record genuine hardware or network exceptions
(such as native [macOS menu bar apps](../recipes/macos-menubar-app.md)) in the
project's agent instructions, with the supported verification path.

## Keep tooling in mise

mise is the one tool installed outside the project; where it is missing, install
it with `curl https://mise.run | sh`. Declare project runtimes and CLIs through
`mise use --pin`, including the skills CLI; pin the versions actually tested. Do
not depend on global npm, pip, or Homebrew installations. Use the project's
package manager and committed dependency lock. A failed frozen install is an error
to diagnose, not permission to retry without the lock.

```sh
mise trust
mise install
mise run install
```

Trust configuration only after reading it. Installation installs dependencies,
not credentials or a person's login session. [Skills](skills.md) are committed to
the repository, so a fresh checkout already has them and `install` does not fetch them.

## Give every repository the same entry points

| Task | Contract |
| --- | --- |
| `install` | Install dependencies from the reviewed lock. Fail rather than retry without it. |
| `dev` | Start the development workflow using repository-owned configuration. |
| `lint` | Run the actual static checks. Preserve their exit status. |
| `test` | Exercise observable behavior and fail on regression. An empty suite is not success. |
| `deploy` | Use the documented release path and explicit target, or fail with the non-deploying reason. A build is not a deployment. |

`mise run setup` is the one command that gets a checkout's secrets working when a
project uses `fnox` or cloud secret checks: it verifies that authorized secret
access resolves without printing secret values. Keep `secrets:check` for authorized
resolution on its own and `secrets:list` for declarations; for `prototype` spikes
using `.env.local` or native GCP Secret Manager via ADC, record the equivalent check
in `AGENTS.md` ([Handle secrets](secrets.md)). Keep credential and network checks
out of offline lint and unit tests where feasible.

Inline mise shell tasks use POSIX `set -eu`. A task needing `pipefail` declares
a Bash shebang. Forward user arguments rather than silently dropping them.

## Commit workspace setup, proxies, and databases

Commit `.agents/environment.json` (`install` command plus optional supervised
`terminals`) alongside `mise.toml` so cloud VMs bootstrap reproducibly on cold
start without interactive prompts:

- **Non-interactive shells & credential proxies**: Cloud agent harnesses invoke
  `bash -c` non-interactively; never rely on `~/.bashrc` lines below an interactive
  `case $- in *i*)` guard. When the workspace injects host-authenticated proxy CLIs
  (such as `/opt/antigravity/bin/gh` exchanging stand-in tokens on egress), keep
  that directory ahead of `mise` shims on `PATH` so pinned tools do not shadow the
  authenticated proxy. Never print, copy, or exfiltrate proxy token files.
- **Preview portals**: Bind workspace dev/preview servers cleanly inside the
  container (`0.0.0.0:$PORT` behind the platform's authenticated workspace portal)
  and share the portal URL or an HTML preview artifact—never tell a remote reviewer
  to open `localhost`.
- **Scale database isolation by [maturity](release.md#name-who-can-release)**:
  - `prototype`: local SQLite (`habitat.sqlite` via `pi-durable`) or a disposable
    container DB is sufficient.
  - `development`, `alpha`, and `beta`: environments may share one non-production
    cloud database (Neon or Cloud SQL) to keep iteration fast without multi-layer
    promotion ceremony.
  - `production`: `devenv` and PR previews never connect to the production database.
    Use local disposable Postgres (`mise run db:seed`), Neon database branches, or
    per-PR schema/database clones ([Deploy on GCP](../recipes/gcp.md#observability-previews-and-rollback)).

The `setup-project` skill adds agent instructions, tasks, `.agents/environment.json`,
and CI to a project ([Start or update a project](project-setup.md)). For pi and
[`umwelten`](https://github.com/The-Focus-AI/umwelten) (`@umwelten/pi`,
`@umwelten/sessions`), the maintained package selection is
[.pi/settings.json](../.pi/settings.json); do not copy a second extension inventory
into a guide. Keep local sessions under ignored `.pi/sessions/`.

Check that a fresh workspace can install and run without your shell history,
personal authentication directory, or a token baked into its snapshot.
