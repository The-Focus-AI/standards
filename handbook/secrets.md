---
title: Handle secrets
summary: Keep credentials project-scoped, out of transcripts, and separate from runtime permissions.
status: Draft
---

Every project enforces the same **secret principles** regardless of size or cloud:
credentials stay scoped to one project/client boundary, never appear in Git, logs,
model context, or session traces, separate runtime access from admin authority, and
keep non-production writes off production data.

Choose the secret store embodiment that matches the project's
[maturity](release.md#name-who-can-release) and cloud boundary:

| Embodiment | When to use | Authoritative store & delivery |
| --- | --- | --- |
| `prototype` spike | Throwaway spike or early local/cloud exploration without client production data | Cloud workspace secret settings or gitignored `.env.local` paired with tracked placeholder `.env.example`. |
| Google Cloud native (`development`–`production`) | GCP is the project's operational boundary (Cloud Run, Cloud SQL, Vertex) | **GCP Secret Manager** in the client/project's GCP project via IAM / Workload Identity and pinned numeric versions ([Deploy on GCP](../recipes/gcp.md#secrets-on-cloud-run)). 1Password is optional unless cross-cloud operator sharing needs it. |
| Company 1Password + `fnox` (`development`–`production`) | Vercel, multi-cloud SaaS, or shared developer/CI secret delivery | Dedicated project vault (`<Client> - <Project>` or `<Client>`) in `thefocusai.1password.com` + `fnox.toml` references ([fnox recipe](../recipes/fnox.md)); production values set directly in the deployment platform. |

Whenever 1Password is used, store project vaults, service accounts, and saved
bootstrap tokens **exclusively** in TheFocus.AI's company 1Password Business account
(`thefocusai.1password.com`)—never in a personal 1Password account
(`my.1password.com`) or in built-in `Private`, `Personal`, `Employee`, `Shared`, or
`default` vaults. `fnox.toml` declares references, not values; a `fnox` profile
selects values and is not an access boundary. [Give and remove access](access.md)
owns who can reach project stores and what to rotate when membership changes.

## Bootstrap without taking a person's identity

Do not request a person's password, 1Password Secret Key, or personal login cache,
and never bake an injected credential into a reusable VM image or snapshot:

- **On Google Cloud native projects**: Authenticate developer workspaces through an
  isolated named `gcloud` configuration (`mise run auth` with project-local ADC) and
  authenticate CI and Cloud Run through **Workload Identity Federation** and
  dedicated runtime service accounts granted `roles/secretmanager.secretAccessor`
  only on that service's secrets ([Deploy on GCP](../recipes/gcp.md#secrets-on-cloud-run)).
- **With company 1Password + `fnox`**: A person retrieves the project-scoped
  service-account token through their seat in `thefocusai.1password.com` (never
  `my.1password.com`) and supplies `OP_SERVICE_ACCOUNT_TOKEN` via project cloud
  secret settings. Record the token item's location, recovery owner, scope, and
  receiving environments, and save the token in the project vault it unlocks. On a
  person's machine, `mise run setup` fetches the token from
  `thefocusai.1password.com` into mode-600 ignored `.fnox/env`, refuses
  `my.1password.*` and built-in vaults, and verifies vault read access.

## Check before writing a credential file

Keep `.fnox/`, `.env`, `.env.*`, and project-specific credential files ignored.
Keep placeholder-only `.env.example` trackable. Preserve existing ignore rules.

For each intended path, run both checks before writing:

```sh
git check-ignore -q -- .fnox/env
git ls-files -- .fnox/env
```

The first must succeed; the second must print nothing. Repeat for every path,
not one representative. If a secret file is tracked, stop and report the path
without printing contents. Adding an ignore rule does not untrack or erase it.

## Separate runtime and administrative authority

Give the app only the credentials it needs. Bootstrap tokens, platform write
credentials, usage-report admin keys, and personal account sessions do not belong
in application profiles, model context, renderer HTML, command arguments, or logs.
Record an expiry and renewal owner for expiring credentials.

Sync from the project vault only to development and preview destinations. An
owner sets production values in the deployment platform directly, from the
provider that issued them; see [what stays out of the project vault](access.md#keep-production-out-of-the-project-vault).

Use a named sync target tying together project, destination, source profile,
credential environment names, and runtime-key allowlist. Dry-run first, apply
only with approval. Parse structured values; never split dotenv lines or pass
passwords through shell arguments. After an uncertain write, inspect remote
state before retrying. A multi-key sync is not an atomic transaction.

The [fnox procedure](../recipes/fnox.md) owns setup and the common sync behavior.
[Vercel](../recipes/vercel.md) and [GCP](../recipes/gcp.md) own destination details.

## Match production behavior in previews

Give previews the same integrations and configuration shape as production,
using the project vault's development and preview values. Separate vaults or
provider accounts for every environment are not the default requirement. Where
a preview can only work with a production value, record that exception in the
access map and use the narrowest role the provider offers.

Keep preview database writes off production. Isolate storage writes, webhooks,
and other harmful effects as needed. Record each configuration difference, its
reason, and what the preview cannot verify. This does not permit sharing OAuth
applications or credentials across clients; see [sign-in](sign-in.md).

After rotation, update every receiving environment, refresh affected processes,
verify actual access, then revoke old credentials. A presence check alone is
not evidence that a rotated token has the correct permissions.
