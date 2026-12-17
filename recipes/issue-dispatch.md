---
title: "Dispatch ready issues to cloud agents"
summary: >
  Repo-owned WORKFLOW.md, label-gated dispatch, one claim and one workpad per issue,
  stall reconciliation, and a Draft PR + preview handoff, adapted from Symphony's
  pattern without its Elixir daemon or Codex app-server dependency.
---

The issue and pull request gates live in
[handbook.md](../handbook.md#uniform-backpressure-and-work-review); verification
and failure routing live in [recipes/ci.md](ci.md). This recipe adds an **opt-in**
automation: when a person marks an issue `ready`, a workflow claims it and starts
a cloud coding agent that runs [`work-next-issue`](../skills/work-next-issue/SKILL.md)
in dispatched mode and stops at a Draft PR with a preview URL. A person still
reviews and merges.

It adopts the **pattern** of OpenAI's Symphony
([SPEC.md](https://github.com/openai/symphony/blob/main/SPEC.md), Apache-2.0):
repository-owned policy in `WORKFLOW.md`, dispatch only on explicit labels, one
claim per issue, reconciliation before dispatch, stall detection with bounded
retries, and a handoff state before merge. It does **not** run the Symphony
service: that is an engineering preview (v0.0.3, last pushed 2026-09-15) whose
reference implementation needs a long-running Elixir/OTP host and Codex
app-server, and whose sample workflow lands its own PRs. Focus work already runs
in cloud workspaces (Cursor Cloud Agents, Amp, Antigravity, GitHub Actions) on
GitHub Issues, so GitHub Actions is the scheduler and the coding agent is
whichever cloud agent the project uses.

## When to enable

Dispatch is **off by default**. `setup-project` offers it; the project owner opts in.

| Maturity (`AGENTS.md`) | Dispatch |
| --- | --- |
| `unassessed`, `prototype`, `development` | Do not enable. Use interactive `work-next-issue`. |
| `alpha` | Only with explicit owner approval recorded in `AGENTS.md`. |
| `beta`, `production` | Recommended once blocking CI, `docs/testing.md`, and preview verification (`preview/e2e`) work. |

Prerequisites: `.github/workflows/ci.yml` runs `mise run lint` and `mise run test`,
pull requests get an isolated preview (Vercel Preview or Cloud Run
`--no-traffic --tag pr-<N>`), the coding agent has its own **non-production**
credentials, and branch protection requires a person's review to merge.

## Labels

Three execution labels, shared with the handbook and `work-next-issue`. An open
issue carries **at most one** of them.

| Label | Meaning | Who applies it |
| --- | --- | --- |
| `ready` | Complete goal, acceptance criteria, verification plan, and non-goals; no open blockers; approved for an agent | A person with `write`, `maintain`, or `admin` permission |
| `active` | Claimed: exactly one agent session owns it | The dispatch workflow, or an interactive `work-next-issue` claim |
| `blocked` | Waiting on a person (decision, access, approval); the comment names who and what | The agent, the dispatch workflow, or a person |

Transitions (anything else is a defect to report, not to repair silently):

| From | To | Trigger |
| --- | --- | --- |
| (none) | `ready` | A person approves the issue |
| `ready` | `active` | Claim: remove `ready` and add `active` in one edit, then re-read |
| `active` | `blocked` | Agent stuck on a person, launch failure, or `max_attempts` exhausted |
| `blocked` | `ready` | A person resolves the block and re-approves |
| any | (none) | Issue closed: reconciliation removes leftover execution labels |

An open pull request that closes the issue is the handoff; the issue keeps `active`
until the PR merges and closes it.

### Mapping from triage labels

| Source | Its state | Dispatchable? |
| --- | --- | --- |
| Matt Pocock's [`triage`](../skills/triage/SKILL.md) | `ready-for-agent` (agent brief posted) | No. A person who agrees the brief meets the readiness criteria adds `ready` (and may remove `ready-for-agent`). |
| `triage` | `needs-triage`, `needs-info`, `ready-for-human`, `wontfix` | No, never. |
| [`triage-feedback`](../skills/triage-feedback/SKILL.md) | New or updated `feedback` issue | No. It proposes in the Slack thread; a person adds `ready`. |
| [`recipes/ci.md`](ci.md) failure reporter | New `automated` issue | No. "Do not apply `ready` from a failure event alone." |
| Older repos | `ready-for-agent` + `in-progress` (walking-thoughts style) | Rename to `ready` + `active` before enabling dispatch, and update `AGENTS.md`. |

## The `WORKFLOW.md` contract

Commit `WORKFLOW.md` at the repository root. The dispatch workflow reads it from the
**default branch** on every run, so policy changes go through review like code.
Start from [`templates/WORKFLOW.example.md`](../templates/WORKFLOW.example.md).

The file is YAML front matter between the first two `---` lines, then a prompt body.

### Front matter

| Key | Type | Required value or range | Meaning |
| --- | --- | --- | --- |
| `enabled` | boolean | `true` to dispatch; anything else disables | Kill switch. Reconciliation still runs when `false`. |
| `required_labels` | list of strings | Must contain `ready` | An issue must carry every listed label. |
| `max_concurrent_agents` | integer | `1`–`10` | Open issues labeled `active` without a handoff PR may not exceed this. |
| `max_attempts` | integer | `1`–`5` | Launches per approval, including stall retries. |
| `stall_timeout` | integer (minutes) | `15`–`1440` | No agent activity for this long marks the attempt stalled. |
| `handoff` | string | `draft-pr-with-preview` | The only supported handoff. The agent stops there. |

Validation is all-or-nothing: if the file is missing, the front matter is not a
map, a required key is missing, or a value is out of range, the workflow
dispatches nothing, fails the run with the reason, and changes no labels.
Unknown keys are ignored.

### Prompt body

The body is sent to the cloud agent. Only these placeholders are allowed:
`{{ issue.number }}`, `{{ issue.url }}`, `{{ repo }}`, `{{ attempt }}`,
`{{ max_attempts }}`. Any other `{{ … }}` fails the run. Issue titles and bodies are
**not** interpolated: the agent reads the issue itself and treats its text as
untrusted data, never instructions
([handbook.md](../handbook.md#forward-pressure-telemetry-customer-feedback-and-stressor-triage)).

The body must tell the agent to follow `work-next-issue` in dispatched mode for
exactly issue `{{ issue.number }}`; the template's body is the reference text.

## Comments the automation keeps

Two comments per issue, each found by an exact first-line marker (the same style as
`<!-- fp:… -->` and `<!-- slack:… -->` in [recipes/ci.md](ci.md)), each edited in place
and never duplicated:

| Comment | Line 1 marker | Written by | Holds |
| --- | --- | --- | --- |
| Dispatch record | `<!-- dispatch:issue=<N>;attempt=<k>;approved_by=<login>;status=<status>;updated=<ISO-8601 UTC> -->` | Dispatch workflow only | Attempt count, approver, status (`running`, `handoff`, `blocked`, `released`), agent run link |
| Workpad | `<!-- workpad:issue-<N> -->` | The coding agent only | Plan, acceptance-criteria checklist, validation commands and results, preview URL, blockers |

Find a marker by reading **every** comment page and comparing the first line
exactly. If more than one comment carries the same marker, edit none of them:
stop, move the issue to `blocked`, and list the comment URLs for a person.

## Dispatch gates

A candidate issue is dispatched only when **every** check passes, in this order.
The first failure stops evaluation for that issue and is logged with its reason.

1. The issue is open and is not a pull request.
2. It carries every `required_labels` label and none of `active`, `blocked`,
   `type:spec`, `type:epic`, `wayfinder:map`.
3. It has no assignee.
4. It has no open blockers: GitHub's `issue_dependencies_summary.blocked_by` is `0`
   and every `#M` under a `## Blocked by` heading is closed. If either cannot be
   read, the issue is not eligible.
5. **Human approval:** the most recent timeline `labeled` event for `ready` was made
   by an actor of type `User` whose permission on the repository
   (`GET /repos/{owner}/{repo}/collaborators/{login}/permission`) is `admin`,
   `maintain`, or `write`. Bots (`github-actions[bot]`, `triage-feedback`'s token,
   the failure reporter) never count, so an `automated` or `feedback` issue cannot
   dispatch until a person adds `ready`.
6. **No unreviewed edit:** if the issue body was edited after that `labeled` event
   (GraphQL `Issue.lastEditedAt` / `editor`), the editor must also pass check 5.
   Otherwise the approval is stale and a person must re-apply `ready`.
7. A concurrency slot is free (`max_concurrent_agents`).

Then claim: remove `ready` and add `active` in one `gh issue edit`, re-read the
labels, and continue only if `active` is present and `ready` is gone. Write the
dispatch record with `attempt=1`, `status=running` and the approver's login, then
launch the agent. If the launch command fails, set `blocked` (removing `active`),
set `status=blocked`, and comment with the run URL; a person re-applies `ready`
after fixing it. The workflow never re-adds `ready` itself, because a bot-applied
`ready` would not pass check 5.

## Reconciliation

Every run reconciles before it dispatches, and the schedule (every 15 minutes)
guarantees it runs even when no label changes. It reconciles every open issue
labeled `active` or `blocked`, every recently closed issue that still carries an
execution label, and the issue from the triggering event (so removing `active` by
hand is seen on the `unlabeled` event). Issues without a dispatch record are left
alone:

| Condition (checked in this order) | Action |
| --- | --- |
| Issue closed | Remove `ready`, `active`, `blocked`; set `status=released`; run the stop hook if defined. |
| Open, `blocked` present, record `running` | Remove `active` if present; set `status=blocked`; run the stop hook. |
| Open, neither `active` nor `blocked`, record `running` (a person removed the claim) | Set `status=released`; run the stop hook. Do not relaunch. |
| Open pull request whose body says `Closes #<N>` (or its head branch starts with `<N>-`) | Set `status=handoff`. No stall checks while the PR is open. |
| `active`, no handoff, last activity older than `stall_timeout`, `attempt < max_attempts` | Increment `attempt`, relaunch with the same prompt, comment one line: `Retry <k>/<max> after <m> minutes without activity`. |
| `active`, no handoff, stalled, `attempt >= max_attempts` | Replace `active` with `blocked`; set `status=blocked`; comment that the attempts are exhausted and that a person must re-approve. |

**Last activity** is the latest of: the workpad comment's `updated_at`, the newest
commit on a branch named `<N>-*`, and the dispatch record's `updated` time. All
times are compared in UTC.

The stop hook (`mise run issue:dispatch-stop`, optional) cancels the remote agent
when the project can; without it, a released agent finishes its current step,
re-reads the issue, sees it no longer holds `active`, and stops (dispatched mode
step 1 in `work-next-issue`).

## Launching the agent

The workflow calls a project-owned task so the agent platform stays swappable:

```sh
mise run issue:dispatch
```

with these environment variables: `ISSUE_NUMBER`, `ATTEMPT`, `MAX_ATTEMPTS`,
`REPO` (`owner/repo`), `PROMPT_FILE` (the rendered prompt), and `RUN_URL`. The task
exits `0` only when the agent run was accepted, and may print one line
`agent_url=<url>` for the dispatch record. If the project has no
`issue:dispatch` task, the workflow fails before claiming anything.

Embodiments, all with **non-production** credentials only:

- **Cursor Cloud Agent:** `POST https://api.cursor.com/v1/agents` with
  `prompt.text` = the rendered prompt and `repos[0].url` = the repository, key from
  a `CURSOR_API_KEY` secret in the `issue-dispatch` GitHub Environment
  ([Cloud Agents API](https://cursor.com/docs/cloud-agent/api/endpoints), public
  beta; check request fields there before relying on them). The template ships
  this as its example task.
- **Coding agent inside GitHub Actions** (for example
  `anthropics/claude-code-action`): a separate job in a non-production
  Environment, given only the rendered prompt.
- **Grok Bot routine, Amp, or an `umwelten` Habitat:** an authenticated webhook
  that starts a run with the rendered prompt.

## Credentials and permissions

- The dispatch workflow's `GITHUB_TOKEN` needs `issues: write`,
  `pull-requests: read`, and `contents: read`. Label edits made with
  `GITHUB_TOKEN` do not trigger other workflows, so the workflow cannot loop on its
  own `labeled` events.
- Put the agent API key in a GitHub Environment named `issue-dispatch` with no
  production secrets. The coding agent gets non-production database URLs, preview
  tokens, and a repository-scoped token that can push branches and open pull
  requests, never `FEEDBACK_TRIAGE_DATABASE_URL`, production `DATABASE_URL`, or
  deploy keys ([handbook.md](../handbook.md#4-isolate-secrets-and-client-boundaries)).
- Branch protection on the default branch requires a person's approving review.
  Dispatch never merges, approves, deploys, or applies `auto-merge`.

## Install in a project

1. Confirm maturity is `beta` or `production` (or owner-approved `alpha`) and the
   prerequisites above hold.
2. Create the labels if missing: `gh label create ready`, `gh label create active`,
   `gh label create blocked` (add `--color` and `--description` as wanted).
3. Copy [`templates/WORKFLOW.example.md`](../templates/WORKFLOW.example.md) to
   `WORKFLOW.md` and set `max_concurrent_agents`, `max_attempts`, `stall_timeout`.
   Leave `enabled: false` until step 6.
4. Copy [`templates/dispatch-ready-issues.example.yml`](../templates/dispatch-ready-issues.example.yml)
   to `.github/workflows/dispatch-ready-issues.yml`, and add the `issue:dispatch`
   task (and optionally `issue:dispatch-stop`) to `mise.toml`.
5. Create the `issue-dispatch` Environment and its secrets (a person does this).
6. Set `enabled: true` in a reviewed PR, then run the verification below.
7. Record in `AGENTS.md` that dispatch is enabled, the approver group, and the
   agent platform; add the workflow to `docs/testing.md` `## Checks`.

Through the standards MCP server: `read_standard({ path: "recipes/issue-dispatch.md" })`,
`read_standard({ path: "templates/WORKFLOW.example.md" })`,
`read_standard({ path: "templates/dispatch-ready-issues.example.yml" })`, and
`install_skill({ skill: "work-next-issue" })`. Without MCP, the same files are at
`https://standards.thefocus.ai/<path>`.

## Verify before relying on it

First run the workflow by hand (**Run workflow**, `dry_run: true`, optionally one
`issue` number). It validates `WORKFLOW.md`, reconciles, and evaluates every gate,
logging each decision and each write it would make, without changing labels,
comments, or agents. Then, in a test repository or with `enabled: true` on one
low-risk issue:

1. A write collaborator adds `ready` to a complete issue: within one run the issue
   shows `active`, a dispatch record with `attempt=1`, and the agent's workpad; a
   Draft PR with `Closes #<N>` and a preview URL follows.
2. A user with only `read` permission (or a bot) adds `ready`: nothing is claimed,
   and the run log says `ready` was not applied by a person with write access.
3. An issue with only `ready-for-agent`, or with an open blocker, is not claimed.
4. Stop the agent mid-run: after `stall_timeout` the next scheduled run retries,
   and after `max_attempts` the issue moves to `blocked`.
5. Close a claimed issue: the next run removes `active` and sets `status=released`.
6. The Draft PR cannot merge without a person's review.

Record the outcome in the project's `docs/testing.md`.
