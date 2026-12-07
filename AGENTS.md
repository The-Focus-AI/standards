# The Focus AI handbook agent guide

This repository owns TheFocus.AI's engineering handbook (`handbook.md`), stack recipes,
and shared agent skills. Read the target project's instructions first, then `handbook.md`
and only the recipes or reference pages that match its stack. Make concrete, verified
changes when asked.

## Find the owner of a topic

- Master engineering playbook (cloud `devenv`, Freshware, feedback loops, five-stage
  maturity, stack embodiments, secrets, skills): `handbook.md`.
- Platform procedures: `recipes/artifacts.md`, `recipes/vercel.md`, `recipes/gcp.md`,
  `recipes/fnox.md`, `recipes/clerk.md`, `recipes/ci.md`, `recipes/a2a-server.md`,
  `recipes/generate-dockerfile.md`, `recipes/macos-menubar-app.md`.
- Specialized access and agent-integration contracts: `handbook/access.md`,
  `handbook/sign-in.md`, `handbook/service-access.md`, `handbook/agent-services.md`,
  `handbook/conversations.md`, `handbook/mcp-apps.md`, `handbook/release.md`.
- Dated implementation observations: `evidence/`.
- Skills MCP server: `server/`. Astro web build: `site/`. Updates feed: `CHANGELOG.md`.

## Safety invariants

- Preserve per-client Clerk/OAuth isolation, production-like preview behavior,
  protected production data, and the distinction between machine and human authority.
- Develop and verify in a reproducible cloud workspace. Record genuine local exceptions.
- Match secret delivery to the project's maturity and cloud boundary (such as native
  GCP Secret Manager on Google Cloud projects); whenever 1Password is used, store
  project vaults, service accounts, and saved bootstrap tokens in TheFocus.AI's
  company 1Password account (`thefocusai.1password.com`), never in a personal
  `my.1password.com` account or a `Private`/`Personal`/`Employee`/`Shared`/`default`
  vault. A person retrieves the project-scoped bootstrap token through their seat in
  `thefocusai.1password.com` and supplies it through project cloud secret settings. Do
  not copy their session or persist an injected token into a reusable image/snapshot.
- Before a secret-file write, verify every intended path separately with
  `git check-ignore -q -- <path>` and `git ls-files -- <path>`. Stop on tracked
  secret files without printing contents. Ignore `.fnox/`, `.env`, `.env.*`, and
  project-specific credentials; preserve placeholder-only `.env.example`.
- Use mise for tools, the reviewed package lock for dependencies, and `skills add`
  for skill changes. Never manually copy installed skill folders or globally install
  project tooling. Never advance a lock pin to unpublished local changes.

## Implement and verify

Keep `handbook.md` as the single master document; do not scatter core principles across
fragmented topic files or reintroduce `Draft` / `In force` ratification ceremony. Keep the
copyable agent prompt in `handbook.md` and `README.md` identical. Record substantive
handbook, recipe, and skill changes in `CHANGELOG.md` (`## YYYY-MM-DD — Title`), which
renders `changelog.html` and `feed.xml`.

Build site: `mise run handbook:build` -> `out/handbook/`.
Validate & test: `mise run lint`, `mise run test`, `mise run server:test`, `mise run server:build`.
Preview: `mise run handbook:preview`.

Inspect rendered desktop and narrow states after UI edits and test copy/tab/catalog
interactions in the browser. Keep `skills/VENDORED.md` attribution intact. Do not push,
merge, deploy, provision credentials, or modify live access without authorization.
