# Engine rules

- This package is a pure TypeScript rules engine.
- No React, browser, WebSocket, database, file-system, or AI dependencies.
- Engine functions must be deterministic for the same initial state, seed, and event log.
- Never trust UI, server, AI, or client input.
- Validate every PlayerAction inside `applyAction`.
- Run `validateGameState` after every successful transition.
- Every successful transition emits GameEvent with stateVersionBefore, stateVersionAfter, timingPoint, publicPayload, privatePayload, and resultingStateHash.
- Public payloads must not contain hidden card identities or private target data.
- Use CardInstanceRef for zones; do not duplicate card instances.
- Add tests for every new mechanic and every playable card effect.
- Follow the [generic-primitive contract](../../docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig): carry complete mechanical parameters through offers, execution and paid continuations; reuse existing mutation and public-result owners even when a new trigger needs its own sequence.
- Current-step cost quotes include passive capacity lost when payment shuts down a source, and derive subsequent count-only effects after that payment. Conditional numeric quotes use the execution derivation, including signed values, minima and protection; they state their exact scope before later effects or responses. Free mechanical prices and ranges must reach native and structured multilingual presentations.
- Conditional state projections reuse the execution mutation owner and recompute dependent facts. Bind their assumption, source, option and state version; preserve explicit unknowns. Keep independent CardSpec parameters independent in quotes and test their supported combinations.
- Board-change quotes recompute all affected receivers after the full source cost, including relative ICE counts, dynamic subroutines, passive modifiers and hosted-card removal. A target-only profile is never a proof that the remaining board is unchanged. Current actions and conditional preparation share the transition owner without manufacturing future offers or run receipts; the mechanical cost union is independent of reuse or repair eligibility.
- Encounter geometry distinguishes an installed position from an explicitly bound temporary encounter and from missing facts. Execution, visible quotes and conditional encounter options share that derivation. Never turn a missing position into an outer count of zero.
- Optional payments project the complete source transition through the execution and payment owners, including expiring funds and passive capacity. Printed prices flow from the validated CardSpec through offers, revalidation, quotes and public results; test zero and non-default prices where the mechanic permits them.
- Draw horizon quotes share replacement source/amount derivation with execution. Preserve both the pre-return draw requirement and the net pile consumption before the next mandatory draw, including known agenda and virus sources. Conditional preparation states declare their assumptions and expose counts only to the entitled side.
- A new public result must survive the explicit public-context projection and Chronicle suppression policy. Test actual opening, each alternative and delayed completion in DE/EN/FR from both views; private reorder contents remain private.
