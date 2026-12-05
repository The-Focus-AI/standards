---
title: Structure software as freshware
summary: Protect durable invariants and oracles so code and edge adapters can regenerate safely.
status: Draft
---

Code generation is cheap; alignment, data integrity, and verification are not.
Structure projects so **Owned Architectural Residue** survives external shocks and
clean-room rebuilds, while **Disposable Computational Residue** (application glue, UI
views, and external format adapters) can be regenerated or refactored whenever reality
shifts.

Use [`session-spec-verify`](https://github.com/The-Focus-AI/session-spec-verify)
(`spec-distill` and `spec-verify`, installed by default in [skills](skills.md)) for
tiered `docs/` specifications and [`umwelten`](https://github.com/The-Focus-AI/umwelten)
for cross-harness session traces, multi-model evaluations, calibrated decision gates,
and durable agent habitats.

## Separate owned residue from disposable code

| Residue class | What lives here | Lifecycle rule |
| --- | --- | --- |
| Owned architectural residue | Schemas and migrations, `docs/INDEX.md` Glossary, `docs/standards/`, `docs/specs/`, `docs/oracles/` Golden Pins, `docs/decisions.jsonl`, [DESIGN.md](../DESIGN.md), and identity/secret boundaries | Versioned, reviewed, and protected by mutation tier. Sufficient to rebuild behavior from `docs/` alone (`spec-verify` `--bundle`). |
| Disposable computational residue | Route handlers, UI components, data-mapping glue, and Anti-Corruption Layer (ACL) adapters | Regenerable inside oracle and type bounds; skip rebuilds via content hashes when inputs have not changed. |
| Flagged experiments ("slop is a tool") | Throwaway `prototype` spikes and feature-flagged UI or workflow variants | Isolated behind a feature flag or prototype boundary; either graduate through full [release checks](release.md) or delete cleanly. |

Scale specification ceremony to **Expected Pain** (`P(change later) × Cost(change later)`)
and the project's declared [maturity stage](release.md#name-who-can-release):

- **High expected pain** (database schemas, accounting/money math, tenant isolation,
  auth boundaries, public API contracts): spend 30–60 minutes upfront aligning with
  `grill-with-docs`, visual/state artifacts, and explicit `Tier 0` invariants before
  writing implementation code.
- **Low expected pain** (internal helpers, layout experiments, `prototype` spikes):
  build fast with `spec-distill --from-trace` or lightweight smoke checks, without
  inventing 10-page prose specs.

Push constraints down the enforcement ladder rather than piling prose into `AGENTS.md`:

1. **Types and capability boundaries** (make invalid states and unauthorized writes
   unrepresentable at the compiler or tool boundary).
2. **Deterministic static and structural checks** (`mise run lint`, `check-specs.ts validate`,
   schema/statechart checks, and AST complexity/duplication budgets).
3. **Zero-side-effect behavioral dry-runs** against read-only Golden Pins (`docs/oracles/`)
   and `@umwelten/evaluation` `EvalSuite` tasks.
4. **Short prose rules** in `docs/specs/` and `AGENTS.md`, reserved for human judgment calls.

## Separate phases and lower runtime work

Do not embed an open-ended frontier chat loop inside unattended production transactions.
Separate human alignment, verification-gated compilation, and runtime execution:

| Phase | Purpose | Focus tooling | Cadence |
| --- | --- | --- | --- |
| Phase 2 · Intent & alignment (raising ↑) | Distill desires, PR debates, and session traces into vocabulary, rules, and OGIS distinguishing examples | `grill-with-docs`, `spec-distill`, `@umwelten/sessions`, `@umwelten/pi` | On product or policy change |
| Phase 1 · Compile & verify (lowering ↓) | Synthesize or update code/adapters against read-only specs and Golden Pins; run static, oracle, and live-preview gates | Cloud `devenv`, CI, `spec-verify`, `@umwelten/habitat` (`Owned R/W` vs `Mounted R/O` roots) | Per PR or verified stressor shift |
| Phase 0 · Smart software runtime | Execute deterministic state transitions, invoking narrow calibrated models only at semantic branches | Application runtime + `@umwelten/evaluation` calibrated `Jev` gates | Per request / millisecond–sub-second |

Within **Phase 0**, lower each workflow step to the cheapest rung whose verifier catches
its failure mode, with explicit bailout routes upward:

- **Rung 0 · Pure code**: deterministic TypeScript/SQL/state machines for math, locks,
  deduplication, and access checks.
- **Rung 1 · System One decision gate**: calibrated binary/choice/ordinal classification
  (`@umwelten/evaluation` Brier/ECE-checked `Jev` calls) wrapped in an explicit abstain
  band (`a_low <= p <= a_high`) that bails out to quarantine or review rather than guessing.
- **Rung 2 · Structured perception/extraction**: schema-validated multimodal or document
  extractors cross-checked by deterministic invariants (such as line-item sum equality).
- **Rung 3 · Frontier reasoning agent**: reserved for interactive exploration, Phase 1
  code/adapter synthesis, and quarantined anomaly investigation—not raw hot-path control flow.

## Enforce three-tier mutation hygiene

Separate **Phase 2 authority** (who may edit `docs/` specifications and fixtures) from
**Phase 1 compiler permissions** (what a coding agent may write while synthesizing code):

| Tier | Owned artifacts | Phase 2 spec-edit authority | Phase 1 code-compile permission |
| --- | --- | --- | --- |
| Tier 0 · Foundation | `docs/standards/*.md`, `## Invariants`, `## Anti-Specs`, `Glossary` terms referenced by Tier 0 rules, and conservation/security fixtures (`docs/oracles/tier0/`) | `author.role === "person"` decision only (`decided` or `accepted_risk` in `docs/decisions.jsonl`). Collisions halt and record an `open` conflict fork. | **Read-only** (`docs/` and Tier 0 boundaries cannot be modified to make a build pass). |
| Tier 1 · Domain policy | `## Acceptance Criteria` in `docs/specs/<domain>/*.md`, operator playbooks, and policy Golden Pins (`docs/oracles/tier1/`) | Authorized operator edit or cross-session CLS promotion; single-session inferences stage as `candidate` until ratified or recurring. | **`docs/` read-only** during code synthesis; compiler writes candidate application modules only. |
| Tier 2 · World edge (`W` + ACL) | Indicative `## World Assumptions` probes (`W`) in `docs/specs/` paired with isolated Anti-Corruption Layer code (`src/adapters/`) | Verified external format/API shift (`w_drift` in [observability](observability.md)) updates the `W` fixture; `person` review if scope crosses contexts. | **`docs/` and Tier 0/1 modules read-only**; autonomous self-healing writes strictly inside the ACL adapter directory. |

Two rules prevent silent specification erosion:

1. **Keep active specs and oracles read-only during code generation.** An RL-tuned coding
   agent given write access to tests or `docs/oracles/` can weaken an assertion instead
   of fixing the implementation. Enforce read-only mounts (`Mounted R/O` in
   `@umwelten/habitat`) or CI diff checks against the base commit so Phase 1 builds
   cannot alter `Tier 0` rules or active Golden Pins without a `person` decision.
2. **Split `tier0` conservation oracles from `tier1` policy pins.** Changing a wholesale
   discount from `10%` to `12%` legitimately updates its `tier1` Golden Pin in Phase 2
   without requiring a `Tier 0` override, while `tier0` invariants (such as double-entry
   balance or tenant isolation) hold firm across every policy change.

Run `spec-verify` across all five rule kinds (`invariant`, `anti_spec`, `criterion`,
`assumption`, `oracle`), evaluating `Tier 2` `assumption` probes first so upstream vendor
drift diagnoses as `w_drift` rather than rewriting core domain logic (`s_bug`). Every
observable code behavior (status codes, formats, auth checks, defaults) belongs in a pack
rule so clean-room cold rebuilds (`check-specs.ts bundle`) preserve full parity.
