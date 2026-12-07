---
title: "Publish shareable artifacts and Living Docs"
summary: >
  Publish HTML reports, prototypes, static bundles, installable PWAs, and collaborative
  Markdown Living Docs to unlisted URLs on artifacts.thefocus.ai via CLI or remote MCP.
---

# Publish shareable artifacts and Living Docs

Use [`artifacts.thefocus.ai`](https://artifacts.thefocus.ai) (source:
[`The-Focus-AI/artifacts.thefocus.ai`](https://github.com/The-Focus-AI/artifacts.thefocus.ai))
when an agent or engineer needs a client-ready or teammate-shareable URL for a generated
HTML report, interactive visualization, `prototype` UI spike, static asset directory,
installable PWA, or collaborative Markdown proposal—without standing up a new application
project or telling a remote reviewer to open `localhost`.

Before answering service-specific capability questions, prefer the live machine-readable
docs at `https://artifacts.thefocus.ai/llms.txt` and the committed `artifacts` skill
installed through `install_skill({ skill: "defaults" })`.

## Choose the right surface

| Deliverable | Surface & URL shape | Command or MCP tool |
| --- | --- | --- |
| Single HTML report, chart, mockup, or static bundle (`./dist`) | Unlisted Publication at `https://artifacts.thefocus.ai/a/{id}` | `npx @the-focus-ai/artifacts publish <path>` or `publish_artifact` |
| Installable Progressive Web App (manifest + service worker at origin root) | Wildcard subdomain at `https://{id}.artifacts.thefocus.ai/` | `npx @the-focus-ai/artifacts publish <dir> --pwa` or `publish_artifact({ pwa: true })` |
| Markdown proposal, spec, or draft for human-agent co-editing | Living Doc view at `/d/{id}` and review editor at `/r/{id}` | `npx @the-focus-ai/artifacts doc publish <file.md>` or `publish_doc` |
| Full-stack service with server compute, database, or client OAuth | App PR Preview (not Artifacts) | Vercel Preview ([recipes/vercel.md](vercel.md)) or Cloud Run `--tag pr-<N>` ([recipes/gcp.md](gcp.md)) |

## Visibility and safety invariants

1. **Unlisted, not private authenticated storage:** Anyone holding an `/a/{id}` URL (or
   `{id}.artifacts.thefocus.ai`) can open it unless a password is set. Never embed raw API
   keys, tokens, internal credentials, or unapproved customer PII in published HTML, JS, or
   inline JSON payloads.
2. **Out-of-band passwords when requested:** When a stakeholder asks that a Publication not
   open from the URL alone, set `--password` (and optional `--unlock-for 30m|12h|7d|never`)
   and deliver the password in a separate message or channel from the URL. Do not add a
   password unasked. PWAs and Living Docs do not support passwords.
3. **Treat Living Doc `/r/{id}` links as bearer edit capabilities:** Anyone holding a Review
   Link (`/r/{id}`) can edit and comment in the browser without signing in. Share `/d/{id}`
   for read-only readers and send `/r/{id}` only to intended reviewers.
4. **Never enumerate opaque IDs:** Do not crawl, guess, infer, or enumerate `/a/`, `/d/`,
   `/r/`, or `{id}.artifacts.thefocus.ai` URLs. Only inspect an existing Publication URL
   when a person explicitly provides it.

## Authenticate CLI and cloud workspaces

Publishing is restricted to verified `@thefocus.ai` accounts:

- **Cloud workspaces and non-interactive agents:** Supply
  `THEFOCUS_ARTIFACTS_TOKEN=tfai_pub_...` through cloud workspace secret settings or a
  project vault in `thefocusai.1password.com` ([recipes/fnox.md](fnox.md)), never a
  personal `my.1password.com` vault or a tracked file. Mint per-client tokens with
  `npx @the-focus-ai/artifacts token create --for mcp` and revoke them with
  `npx @the-focus-ai/artifacts token revoke <token-id>`.
- **Interactive engineer sessions:** Sign in through the browser and verify identity:

  ```sh
  npx @the-focus-ai/artifacts login
  npx @the-focus-ai/artifacts whoami
  ```

  Local credentials live under `~/.config/thefocus-artifacts/` with restricted permissions;
  never copy or commit them into a repository or container image.

## Attach the remote MCP server

When an agent host supports Streamable HTTP MCP, attach `https://artifacts.thefocus.ai/mcp`
so the agent can publish and update deliverables without shelling out:

```sh
claude mcp add --transport http focus-artifacts https://artifacts.thefocus.ai/mcp
```

`/mcp` is an OAuth 2.1 protected resource: connecting with no static credential opens the
browser sign-in flow for a verified `@thefocus.ai` user (hosts that only support static
headers can send `Authorization: Bearer tfai_pub_...`).

Available MCP tools: `publish_artifact`, `update_artifact`, `set_artifact_password`,
`remove_artifact`, `list_artifacts`, `publish_doc`, `pull_doc`, `respond_doc`,
`remove_doc`, `list_docs`, and `whoami`.

Two differences from the CLI because the remote MCP server cannot read your local disk:

- Pass content inline (`html` for a single page, `files` with `text` or `contentBase64` for
  a bundle with root `index.html`, and `assets` for Living Doc images). Use the CLI for
  large build directories.
- There is no implicit Revision Window over MCP: `publish_artifact` always mints a new URL,
  and `update_artifact` updates an existing Publication URL in place.

## Publish HTML reports, bundles, and PWAs with the CLI

Include a descriptive `<title>` and `<meta name="description" content="...">` on the entry
HTML page so Slack and messaging apps render clean link previews (`--title` overrides the
stored title unless `og:title` is already set).

```sh
# Single HTML file, built static directory, or piped stdin
npx @the-focus-ai/artifacts publish ./report.html --title "Q4 Latency Benchmark"
npx @the-focus-ai/artifacts publish ./dist --entry-page index.html
cat summary.html | npx @the-focus-ai/artifacts publish - --title "Triage Summary"
```

- **Hotfixes & updates:** Rerunning the same `publish` command from the same workspace
  within the rolling Revision Window updates the existing URL in place. Pass `--new` to
  force a fresh URL, or `--update <publication-url>` to update an older active Publication.
- **Password protection:**

  ```sh
  npx @the-focus-ai/artifacts publish ./report.html --password "<secret>" --unlock-for 7d
  npx @the-focus-ai/artifacts password https://artifacts.thefocus.ai/a/Ab3xY9kQ --clear
  ```

- **Installable PWAs (`--pwa`):** PWAs must own an origin root and cannot live under
  `/a/{id}/`. Package a directory containing `index.html`, `manifest.webmanifest` (or
  `manifest.json`) with `start_url` and `scope` set to `/`, `sw.js` (or
  `service-worker.js`) registered at `/`, and at least one icon:

  ```sh
  npx @the-focus-ai/artifacts publish ./pwa-dist --pwa --title "Field Inspector Prototype"
  ```

- **Inventory & takedown:**

  ```sh
  npx @the-focus-ai/artifacts list
  npx @the-focus-ai/artifacts remove https://artifacts.thefocus.ai/a/Ab3xY9kQ --yes
  ```

## Collaborate on Markdown with Living Docs

Use a Living Doc when iterating on a proposal, ADR, specification, or narrative draft with
a human reviewer:

```sh
# 1. Publish Markdown (YAML frontmatter is preserved); prints JSON with viewUrl and reviewUrl
npx @the-focus-ai/artifacts doc publish ./proposal.md --title "Architecture Proposal"

# 2. Pull human edits and open comments (cuts a numbered version + diff)
npx @the-focus-ai/artifacts doc pull https://artifacts.thefocus.ai/d/Ab3xY9kQ

# 3. Propose span-anchored tracked-change suggestions and reply to comments
echo '{"suggestions":[{"anchorQuote":"exact text from pulled markdown","replacement":"proposed text","note":"rationale"}],"replies":[{"parentCommentId":"...","body":"..."}]}' \
  | npx @the-focus-ai/artifacts doc respond https://artifacts.thefocus.ai/d/Ab3xY9kQ
```

Suggestions are never auto-applied: the human reviewer accepts or rejects each tracked
change in the `/r/{id}` browser editor. Always match `anchorQuote` to an exact substring of
the latest `doc pull` Markdown, and include `anchorStart` (character offset) whenever that
substring appears more than once.

## Packaging rules and preflight limits

- Built-in packaging automatically excludes secret files (`.env*`, `.fnox`),
  `node_modules`, build caches, and hidden dotfiles except `.well-known/`. Pass `--verbose`
  to inspect excluded paths.
- Symlinks are rejected.
- Preflight rejects single files over `25 MB`, bundles over `100 MB` total, or bundles with
  more than `1,000` files.
