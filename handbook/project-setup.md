---
title: Start or update a project
summary: Connect the standards MCP server in the project and let setup-project compare it with this handbook.
status: Draft
---

Standards reach a project as knowledge, not as copied files. Open the project in a
reproducible cloud workspace, connect the standards MCP server, and run the
`setup-project` skill there. It inspects what the project already has, compares it with
these pages, reports the gaps, and makes the changes you authorize. The same flow works
for an empty directory and for an existing repository.

## Connect and run setup-project

1. Add `https://standards.thefocus.ai/mcp` to the agent host as a streamable HTTP MCP
   server and sign in with GitHub when prompted.
2. Ask the agent to use `setup-project` on the current project, with the brief or the
   decisions you already know.
3. Review its report. Approve the changes you want; a request to audit only stops at
   the report.

Without MCP, give the agent the prompt in [Update a project](update-project.md). It
reads the same pages over HTTP.

## Separate principles from stack embodiments

Every Focus project shares the same **principles**: reproducible cloud `devenv`
(`mise.toml` + `.agents/environment.json`), committed agent [skills](skills.md),
[freshware](freshware.md) spec and oracle hygiene (`docs/` via `spec-distill` and
`spec-verify`), secret preflight safety ([Handle secrets](secrets.md)), per-client
isolation, and uniform backpressure scaled to declared
[maturity](release.md#name-who-can-release).

How those principles are embodied depends on the deployment boundary and maturity stage:

| Stack embodiment | Compute & previews | Data & sign-in | Secrets & telemetry |
| --- | --- | --- | --- |
| Vercel + SaaS | [Vercel](../recipes/vercel.md) with automatic PR Previews | Neon Postgres (`dev`/`beta` shared DB; prod isolated) + [Clerk](sign-in.md) | Company 1Password + [fnox](../recipes/fnox.md) → Vercel env; Sentry + PostHog |
| Google Cloud native | [Cloud Run](../recipes/gcp.md) with `--no-traffic --tag pr-<N>` revision URLs | Cloud SQL / AlloyDB (`dev`/`beta` shared DB; prod isolated) + Identity Platform or Clerk | Native **GCP Secret Manager** via IAM/WIF (or 1Password → GSM sync); Cloud Logging & Trace |
| `umwelten` Habitat / TS agent | [`@umwelten/habitat`](https://github.com/The-Focus-AI/umwelten) (`serveHabitat`, Cloud Run, or [Gaia VM](../evidence/gaia-runtime.md)) | `habitat.sqlite` (`pi-durable`) or Postgres + A2A / OAuth 2.1 MCP ([agent services](agent-services.md)) | Cloud secret store or `fnox`; `@umwelten/sessions`, `@umwelten/evaluation`, OTel |

Use TypeScript and `pnpm` for new application and agent work unless an existing stack
or domain constraint calls for Python, Go, Rust, or Swift. Standardize agent loops,
multi-model evaluations, calibrated `Jev` gates, and session inspection on
[`umwelten`](https://github.com/The-Focus-AI/umwelten) (`@umwelten/pi`,
`@umwelten/evaluation`, `@umwelten/sessions`, `@umwelten/habitat`) rather than
bespoke per-repo wrappers. Do not add a frontend framework, database, or Node
manifest to a project that does not need one.

## Scale ceremony to project maturity

Match setup depth to the project's [maturity stage](release.md#name-who-can-release)
(`prototype` → `development` → `alpha` → `beta` → `production`; omitted maturity is
`unassessed`):

- **`prototype` spike**: Keep ceremony minimal so ideas can be tested in minutes—
  `mise.toml`, `.agents/environment.json`, `.gitignore`, placeholder `.env.example`
  (with local `.env.local` or workspace env), committed default [skills](skills.md),
  `AGENTS.md`, and one runnable smoke or `@umwelten/evaluation` check. Local SQLite
  (`habitat.sqlite`) or a throwaway dev DB is enough.
- **`development` → `beta`**: Add `.github/workflows/ci.yml` and `docs/testing.md`
  ([CI recipe](../recipes/ci.md)), wire the stack's cloud secret store
  ([secrets](secrets.md)), initialize `docs/INDEX.md` and tiered specs/oracles as
  behavior stabilizes ([freshware](freshware.md)), and enable read-only telemetry
  ([observability](observability.md)). `development`, `alpha`, and `beta` may share
  one non-production database and single-step deploys.
- **`production`**: Isolate the production database completely from `dev`/previews,
  require per-PR preview verification (`preview/e2e`), read-only oracle gates,
  1-step rollback, and a named operational recovery owner ([release](release.md)).

`lint`, `test`, and `deploy` fail until they run real checks or a documented release
path. Report missing application tests as a gap. Do not add unconditional-success
commands or fake tests to make a new project green. Tool installation is not proof of
application behavior, branch protection, or deployment.
