# Engine rules

- This package is a pure TypeScript rules engine.
- No React, browser, WebSocket, database, file-system, or AI dependencies.
- Engine functions must be deterministic for the same initial state, seed, and event log.
- Never trust UI, server, AI, or client input.
- Validate every PlayerAction inside `applyAction`.
- Run `validateGameState` after every successful transition.
- Every successful transition emits GameEvent with stateVersionBefore, stateVersionAfter, timingPoint, publicPayload, privatePayload, and resultingStateHash.
- Public payloads must not contain hidden card identities, private target data or any value derived from them, hashes included. Follow [hidden information](../../docs/architecture/engine/hidden-information-architecture.md) and add a twin test when a mechanic touches concealed cards.
- Use CardInstanceRef for zones; do not duplicate card instances.
- Add tests for every new mechanic and every playable card effect.
- Follow the [generic-primitive contract](../../docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig): carry complete mechanical parameters through offers, execution and paid continuations; reuse existing mutation and public-result owners even when a new trigger needs its own sequence.

## Changes to mechanics

Apply the relevant sections of [Engine mechanic contracts](mechanic-contracts.md) when changing costs, quotes, encounters, draw or support sources, choices, public results, board projections, damage, income or trace behavior. Check interacting mechanics and the affected tests together.
