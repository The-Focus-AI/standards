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

## Choose what the project needs

Record the product, client boundary, runtime, package manager, deployment target,
required secrets, and checks. Use TypeScript and pnpm for new application work,
Clerk for sign-in, and Postgres for relational data unless an existing stack or
product requirement gives a reason to choose otherwise. Neon is the usual
Postgres host for Vercel apps. These are Focus defaults, not A2A protocol requirements.

Do not add a frontend framework, database, or Node application manifest to a
project that does not need one. Record consequential exceptions in its agent guide.

## What a set-up project has

- [Development tasks](development.md) in `mise.toml` for the actual stack, with tools
  added through `mise use`.
- [Secret boundaries](secrets.md) recorded before credentials are supplied, and the
  `setup` task from [the fnox recipe](../recipes/fnox.md) when there are secrets.
- [Skills](skills.md) installed with the skills CLI and committed: the defaults plus
  any the project chose.
- An `AGENTS.md` describing the stack, tasks, secret preflight, and owner-approved
  maturity, which stays unassessed until the owner approves it.
- CI and a [release record](release.md) from [the CI recipe](../recipes/ci.md).

`lint`, `test`, and `deploy` fail until they run real checks or a documented release
path. Report missing application tests as a gap. Do not add unconditional-success
commands or fake tests to make a new project green. Tool installation is not proof of
application behavior, branch protection, or deployment.
