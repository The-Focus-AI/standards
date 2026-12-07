# Focus skills MCP server

Serves this repository's owned `skills/` over the MCP Skills extension
(`io.modelcontextprotocol/skills`) from `standards.thefocus.ai/mcp`, behind GitHub
sign-in, and records who uses which skill. It is built on
[`umwelten`](https://www.npmjs.com/package/umwelten)'s `mcp-serve` (MCP SDK 2.4,
protocol `2026-07-28` with the 2025 fallback).

- **Skills:** the `skills/` directory of the same commit as the handbook, loaded with
  `loadSkills`. Externally pinned skills in `skills-lock.json` are not served.
  A deploy is how a skill change ships; hosts see new digests and ask again.
- **Sign-in:** OAuth 2.1 (Client ID Metadata Documents, DCR compatibility, PKCE, and RFC
  8252 §7.3 loopback ephemeral ports) chained to a GitHub OAuth App with the `user:email`
  scope, advertising protected resource `${BASE_URL}/mcp` (RFC 9728). Anyone with a GitHub
  account can sign in. The user id is the numeric GitHub id; the login and the primary
  verified email are stored beside it.
- **Usage:** `skill_users` (GitHub id, login, email, first and last seen) and
  `skill_usage` (one row per MCP request: user, OAuth client, client name and
  version, method, URI, `skill_load`, time). Rows hold personal data; limit who can query them.
- **Fallback tools for hosts without the Skills extension** (pi, Claude Code, Cursor,
  Claude desktop): `list_skills` lists every skill, and `read_skill({ skill, path? })`
  returns `SKILL.md` or a supporting file listed in that skill's manifest. Usage rows
  record them as `tools/call:list_skills` and `tools/call:read_skill`; reading a served
  skill's `SKILL.md` counts as a load either way. Failed reads never count.
- **Repository files skills reference:** skills are written to run inside a clone of
  this repository and point at paths such as `handbook/project-setup.md` or
  `recipes/fnox.md`. `read_standard({ path })` serves those files
  from the same commit, limited to the allowlist in `src/standards.mjs` (text files
  under `handbook/`, `recipes/`, `evidence/`, `templates/`, `scripts/`, `docs/`,
  `.github/workflows/`, and named root files). The build also publishes them as
  static files at `https://standards.thefocus.ai/<path>`. Skill files themselves are
  served only over MCP, so their loads stay signed in and recorded.
  `read_skill` and `read_standard` begin with a note that lists the standards files
  the text names (paths under `handbook/`, `recipes/`, `evidence/`, `templates/`, and
  `scripts/`, plus every file under a named directory such as
  `templates/access-map`) and tells the model to read them with `read_standard`
  or over HTTP instead of searching the filesystem for a clone. When a script is
  named, the files it reads are listed too, with a `curl` loop that downloads them all
  into a temporary directory in their repository layout so the script runs from there;
  then the model reads the downloaded copies instead of calling `read_standard` too.
- **MCP instructions:** `initialize` returns `INSTRUCTIONS` from `src/tools.mjs`. pi
  shows only its first line before the model looks for tools, so that line names the
  server's purpose and `list_skills` → `read_skill`. umwelten 0.7.2's
  `createMcpServeMount` takes no `instructions` option, so `registerSkillTools` sets
  the SDK field directly; the server test fails if an SDK upgrade stops sending it.
- **Installing skills:** `install_skill({ skill, agent? })` returns the `skills add`
  commands that install into the caller's project, one per source tree. `skill` is one
  name or `"defaults"`, the set in the root `skills-lock.json`. Owned skills are pinned
  to the commit this deployment serves (`STANDARDS_REF`, which the Vercel build sets);
  external ones, such as `grilling` or `spec-verify`, to their locked source and ref.
  `list_skills` marks the defaults. The server cannot write to the caller's disk; the
  agent runs the commands and commits the result. Calls are recorded as
  `tools/call:install_skill` with URI `install:<skill>`; later use of installed skills
  reads local files and is not recorded. Without a served commit, owned installs answer
  with an error instead of an unpinned command.

## Run and test

```sh
npm ci --prefix server
mise run server:test     # fake GitHub, memory store, SDK client end to end
GITHUB_CLIENT_ID=… GITHUB_CLIENT_SECRET=… npm run dev --prefix server   # http://127.0.0.1:7710/mcp
mise run server:build    # .vercel/output: static handbook + the server function
```

Without `DATABASE_URL` the server uses an in-memory store, which loses OAuth state
and usage when the process exits.

## Deployment

`mise run server:build` writes Vercel Build Output API v3 to `.vercel/output` at
the repository root. `static/` is the rendered handbook, and one Node.js 22
function receives only `/mcp`, `/mcp/health`, `/oauth/*`, and the two
`/.well-known/oauth-*` metadata paths. Everything else is served statically.

`standards.thefocus.ai` is still published by GitHub Pages (`pages.yml`), which
cannot run the server. Moving it needs owner approval and these steps:

1. Create a GitHub OAuth App with callback
   `https://standards.thefocus.ai/oauth/upstream-callback`. GitHub allows one
   callback per app, so use a separate app for local development.
2. Create a Neon database. Tables are created on the first request.
3. Store the values in the company 1Password vault, then set them on the Vercel project:

   | Variable | Required | Value |
   | :--- | :--- | :--- |
   | `GITHUB_CLIENT_ID` | yes | OAuth App client ID |
   | `GITHUB_CLIENT_SECRET` | yes | OAuth App client secret |
   | `DATABASE_URL` | yes in production | Neon pooled connection string |
   | `BASE_URL` | recommended | `https://standards.thefocus.ai` |
   | `STANDARDS_REF` | no | Overrides the built commit `install_skill` pins; must be a published full SHA |

4. Replace `pages.yml` with a workflow that runs the same validators, then
   `mise run server:build` and `vercel deploy --prebuilt --prod` from `main`.
5. Move the `standards.thefocus.ai` DNS record from GitHub Pages to Vercel.

MCP hosts then connect to `https://standards.thefocus.ai/mcp`.
