---
title: Install and maintain skills
summary: A generated catalog, immutable source pins, and explicit choices for same-name capabilities.
status: Draft
---

The site catalog is generated from [skills-lock.json](../skills-lock.json) and
the owned `skills/` directories. It distinguishes installed defaults from
optional capabilities, groups external sources, and exposes the actual paths
and revisions. Do not maintain another inventory in prose.

The default set is the root lock: `setup-project` and `work-next-issue`,
`grill-with-docs` with the `grilling` and `domain-modeling` skills it calls,
`modern-web-guidance` from
[GoogleChrome/modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance),
and `spec-distill` and `spec-verify` from
[session-spec-verify](https://github.com/The-Focus-AI/session-spec-verify).
Everything else is optional and chosen per project. Third-party skills (Matt
Pocock's, pstack, Firecrawl, and others) are vendored under `skills/` with their
licenses and provenance in [VENDORED.md](../skills/VENDORED.md), so they install
from this repository like owned skills. Presentation, brand, and
research capabilities stay optional; `pptx-decks` owns deck mechanics and
`focus-ai-brand` supplies optional brand tokens.

## Commit installed skills

A project commits its installed skills: `skills-lock.json`, `.agents/skills/`, and
any agent-specific skill directories the CLI writes, such as `.claude/skills/`. Do
not gitignore them. A clone then has the skills without a network restore, `install`
and CI never fetch them, and a review shows exactly what an agent will read.

Install with the mise-pinned skills CLI, not manually copied folders. Through the
[skills MCP server](#serve-owned-skills-over-mcp), `install_skill` returns the
pinned commands: `{ skill: "defaults" }` for the default set, or one skill's name.
Without it, run `skills add` from an immutable tree URL with explicit skill names:

```sh
skills add https://github.com/The-Focus-AI/standards/tree/<full-sha>/skills \
  --skill setup-project --agent pi -y
```

The pinned skills 1.7.4 behavior was checked on 2026-10-30:

- `install` aliases `add`; `experimental_install` reinstalls every lock entry and
  clones once per skill, so use it only to rebuild deliberately, then review the diff.
- `experimental_install` does not enforce `computedHash`. Review the committed diff
  instead of trusting its exit code.
- `skills check` dispatches to a mutating update. It is not a read-only audit.
- `skills update --project -y` checks recorded refs, so immutable pins do not
  advance to latest. Unscoped named updates can also touch global skills.
- `skills remove NAME -y` removes the project files and lock entry. Agent-specific
  removal retains shared content while another agent uses it.

## Update deliberately

1. Read upstream changes and select a reviewed published full commit SHA.
2. Run `skills add` from that immutable source with explicit skill names and agent.
3. Review the source, `skillPath`, ref, and hash changes in the lock and the diff
   of the installed files, then commit both.
4. Pin only published commits. Local edits to an owned skill do not change the
   installed version pinned to an earlier commit.

Never run bare `skills add cursor/plugins -y` or `skills add mattpocock/skills -y`.
They include capabilities outside the selected set. For pstack, use its canonical
`pstack/skills/` tree, not same-name harness adapters.

## Resolve same-name skills explicitly

The lock stores one entry per name. `tdd` and `teach` exist in both Matt Pocock's
skills and pstack (`cursor/plugins`, `pstack/skills/`). Choose one source per
project; do not invent alias keys. Read the other with `skills use` at a pinned
ref without changing the lock. `skills use` emits the prompt, not supporting
resources or Cursor-specific plugins.

## Serve owned skills over MCP

`standards.thefocus.ai/mcp` is intended to serve the owned `skills/` through the
MCP Skills extension, so hosts such as VS Code and Claude can discover and load them
without installing files. People sign in with GitHub, and the server records
who loaded which skill. It serves the same commit as the site. `list_skills` marks the
default set, and `install_skill` returns pinned `skills add` commands for one skill or
for the defaults. Skills outside this repository, such as `spec-verify`, install
from their own locked source. The
[server README](../server/README.md) covers running, testing, and deployment.

## Maintain an owned skill

Keep `skills/<name>/SKILL.md` with matching kebab-case name and a description that
says what it does and when to use it. Preserve bundled resources and attribution
in [VENDORED.md](../skills/VENDORED.md). Names are the installable identities;
there is no second numbering scheme.

Run `mise run skills:check`. Read command/server declarations before adopting an
external skill, and verify behavior rather than treating installation as proof.

CLI source: [skills 1.7.4](https://github.com/vercel-labs/skills/tree/a80e4c9d12d607631249d4d7d059f835d4b2f13a).
