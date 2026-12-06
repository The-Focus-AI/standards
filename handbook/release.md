---
title: Integration cutover and recovery
summary: Coordinate code, additive schema, and identity configuration across multi-service cutovers and rollbacks.
---

For general PR verification, preview gates, and the five-stage project maturity ladder,
see [the main engineering handbook](../handbook.md#right-sized-ceremony-project-maturity).
This reference covers coordinated cutover and rollback across multi-service agent
integrations.

## Integration cutover and recovery

Cutovers apply to the combined code, schema, and identity configuration, not code alone.
The [state-machine index](agent-services.md#find-the-integration-state-machine) links the
request and view lifecycles affected by a cutover.

| Transition | Guard, owner and effect | Failure and recovery |
| --- | --- | --- |
| Planned to candidate verified | Engineer records code, schema, identity mapping and rollback compatibility; CI and cloud checks exercise that candidate | Fixture interoperability is not deployed acceptance. Missing evidence keeps the gate open. |
| Candidate verified to schema and configuration ready | Operator verifies target, backup and recovery, applies additive schema, and confirms required credential and entitlement setup | Apply migrations separately from application boot and before readers. A failed migration, missing grant or absent provisioning stops promotion. |
| Ready to deployed, not accepted | Release owner authorizes the recorded code and registry cutover; pipeline publishes that candidate | Check runtime health and authenticated paths separately from public card discovery. |
| Deployed to accepted | Acceptance gate passes on the deployed candidate, including direct and routed identity, negative auth cases, next turns and saved views | A failed gate blocks acceptance; the owner chooses repair or rollback. |
| Deployed or accepted to dispatch paused | On failed acceptance or an incident, operator blocks new dispatch and records known task/context ids | Pausing dispatch does not cancel in-flight work. Reconcile its outcome through supported reads or operator inspection rather than blind replay. |
| Paused to rolled back or repaired | Owner selects a tested compatible code, schema and identity configuration; operator restores it while dispatch remains paused | Keep additive schema and saved history unless a separate migration is approved. Rollback does not undo data writes, grants or secret sync, or revoke issued tokens. |
| Rolled back or repaired to deployed, not accepted | Operator verifies compatibility and runs bounded acceptance traffic | Repeat affected acceptance checks before general dispatch resumes. Never roll back by disabling auth or restoring demo operator privileges. |

Workbench `c302e20` follow-up turns query `mcp_app_views` even when no view opens. Apply
and verify that schema before deploying code that reads it. Test a text-only follow-up as
well as view reopen; hiding the view UI does not remove the schema dependency
([source record](../evidence/workbench-integration.md#conversation-and-view-sources)).

Preserve valid existing access during cutovers only through a separately approved, bounded
coexistence profile ([service access](service-access.md)). Never retry a failed
machine/JWT/grant request as a demo identity. Test stored contexts and snapshots against
the chosen rollback pair before release.

| Recovery check | Observable acceptance criterion |
| --- | --- |
| Schema before readers | A failed or missing migration blocks the candidate's traffic. With the approved schema, text-only follow-ups and saved-view reopen both work. |
| Dispatch pause | New specialist calls stop, while an already accepted task is tracked separately without claiming cancellation. |
| Compatible rollback | The selected old-code/new-schema pair reads retained contexts and snapshots without dropping additive history or weakening authorization. |
| Resume gate | Acceptance calls pass for the restored revision before general dispatch resumes. |

Platform deployment recipes: [Vercel](../recipes/vercel.md), [GCP](../recipes/gcp.md),
[macOS menu bar apps](../recipes/macos-menubar-app.md), and the
[Gaia runtime record](../evidence/gaia-runtime.md).
