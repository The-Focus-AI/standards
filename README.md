# TheFocus.AI engineering handbook

Principles, closed-loop feedback, maturity stages, and stack recipes for building and
shipping software at TheFocus.AI.

- **Master handbook (human + agent):** [handbook.md](handbook.md) · <https://standards.thefocus.ai/handbook.md>
- **Web handbook & Astro site:** <https://standards.thefocus.ai>
- **Skills MCP server:** `https://standards.thefocus.ai/mcp` ([server/README.md](server/README.md))
- **Skills catalog:** <https://standards.thefocus.ai/skills.html>
- **Changelog & RSS 2.0 feed:** [CHANGELOG.md](CHANGELOG.md) · <https://standards.thefocus.ai/feed.xml>

## Connect your project

1. **Attach the MCP server:** add `https://standards.thefocus.ai/mcp` as a streamable HTTP
   MCP server, sign in with GitHub, and run `setup-project` or `work-next-issue`.
2. **Or copy the agent prompt** (identical to [handbook.md](handbook.md)):

```text
Update this repository using TheFocus.AI engineering handbook at https://standards.thefocus.ai/handbook.md (source: https://github.com/The-Focus-AI/standards).

Read https://standards.thefocus.ai/handbook.md and follow the setup-project skill (from https://standards.thefocus.ai/mcp when connected, otherwise https://raw.githubusercontent.com/The-Focus-AI/standards/main/skills/setup-project/SKILL.md). Record the standards main commit SHA you read. Inspect this repo's instructions, maturity stage (prototype through production), stack embodiment, tooling, committed skills, Freshware docs/ specs, secrets, auth, observability, CI, and deployment, fetching only the recipes/ or reference pages in handbook.md that match this stack. Scale ceremony to declared maturity. Match secrets to the stack boundary: native GCP Secret Manager on Google Cloud, or a dedicated project vault (<Client> - <Project> or <Client>) in TheFocus.AI's company 1Password account (thefocusai.1password.com) whenever 1Password is used, never a personal 1Password account (my.1password.com) or a Private/Personal/default vault. Preserve product behavior and documented exceptions.

Report concrete gaps first, then apply the smallest safe fixes authorized by this request in a reproducible cloud workspace. Run lint, tests, and relevant preview checks; report evidence and open owner decisions. Ask before changing credentials, production infrastructure, public contracts, or release gates, and never merge or deploy on your own.
```

## Repository layout

- [handbook.md](handbook.md) — single master engineering handbook (principles, Freshware,
  forward/backward feedback loops, five-stage maturity, stack embodiments).
- `recipes/` — concrete CLI and deployment procedures ([vercel.md](recipes/vercel.md),
  [gcp.md](recipes/gcp.md), [fnox.md](recipes/fnox.md), [clerk.md](recipes/clerk.md),
  [ci.md](recipes/ci.md), [issue-dispatch.md](recipes/issue-dispatch.md),
  [a2a-server.md](recipes/a2a-server.md),
  [generate-dockerfile.md](recipes/generate-dockerfile.md),
  [macos-menubar-app.md](recipes/macos-menubar-app.md)).
- `handbook/` — specialized access and multi-agent integration reference pages
  ([access.md](handbook/access.md), [sign-in.md](handbook/sign-in.md),
  [service-access.md](handbook/service-access.md),
  [agent-services.md](handbook/agent-services.md),
  [conversations.md](handbook/conversations.md), [mcp-apps.md](handbook/mcp-apps.md),
  [release.md](handbook/release.md),
  [maturity.md](handbook/maturity.md)).
- `evidence/` — dated implementation records ([gaia-runtime.md](evidence/gaia-runtime.md),
  [component-lifecycle.md](evidence/component-lifecycle.md),
  [workbench-integration.md](evidence/workbench-integration.md)).
- `skills/`, [skills-lock.json](skills-lock.json), `.agents/skills/` — owned and vendored
  skills ([VENDORED.md](skills/VENDORED.md)), default pins, and committed installs.
- `site/` — Astro site rendering `handbook.md`, reference pages, `/skills.html`,
  `/changelog.html`, and `/feed.xml` into `out/handbook/`.
- `server/` — OAuth 2.1 + GitHub MCP server serving `skills/` and `read_standard`.

## Run and verify

```sh
mise trust
mise install
mise run install
mise run lint
mise run test
mise run server:test
mise run server:build
```
