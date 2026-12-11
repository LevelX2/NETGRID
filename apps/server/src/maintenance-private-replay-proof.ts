import { buildEngineDeck } from "@netgrid/decks";
import { createGame, hashState } from "@netgrid/engine";
import type { CreateGameConfig } from "@netgrid/shared";
import type { StoredMatch } from "./multiplayer";
import { INITIAL_STATE_SNAPSHOT_ID } from "./state-snapshot-id";

/** Private selfplay evidence, never a player projection or a public replay. */
export function maintenancePrivateReplayProof(record: StoredMatch) {
  const unavailable = (reason: string) => ({
    schemaVersion: "netgrid-maintenance-private-replay-proof-v1" as const,
    status: "unavailable" as const,
    reason,
  });
  if (record.match.mode !== "ai_vs_ai") return unavailable("requires_ai_vs_ai");
  const initial = record.stateSnapshots.find(s => s.snapshotId === INITIAL_STATE_SNAPSHOT_ID);
  const state = initial?.gameState;
  if (!initial || !state?.setup || !state.deckMetadata || !state.traceRulesProfile || !record.gameState)
    return unavailable("initial_snapshot_missing");
  const assignment = record.match.deckSetup.assignment;
  const participants = record.privateDeckSnapshots?.participants;
  if (!assignment || !participants) return unavailable("deck_assignment_missing");
  const runner = participants[assignment.runnerPlayer].runner;
  const corp = participants[assignment.corpPlayer].corp;
  if (runner.deckSnapshotId !== record.match.deckSetup.runnerSnapshotId ||
      corp.deckSnapshotId !== record.match.deckSetup.corpSnapshotId)
    return unavailable("deck_snapshot_binding_mismatch");
  const creationConfig: CreateGameConfig = {
    matchId: state.matchId,
    seed: state.seed,
    baseline: state.baseline,
    rulesFormatId: state.rulesFormatId,
    agendaPointsToWin: state.agendaPointsToWin,
    traceRulesProfile: state.traceRulesProfile,
    setupMode: state.setup.status === "complete" ? "completed" : "explicit",
    runnerDeck: buildEngineDeck(runner),
    corpDeck: buildEngineDeck(corp),
    runnerDeckMetadata: state.deckMetadata.runner,
    corpDeckMetadata: state.deckMetadata.corp,
  };
  if (hashState(state) !== initial.stateHash ||
      hashState(createGame(creationConfig)) !== initial.stateHash)
    return unavailable("initial_state_recreation_mismatch");
  const events = record.gameState.eventLog;
  if (events.length !== record.gameState.stateVersion + 1 ||
      events.some((event, index) => event.eventId !== index + 1 ||
        (index > 0 && !event.privatePayload?.[event.publicPayload.actor as "runner" | "corp"]?.action)))
    return unavailable("original_engine_journal_incomplete");
  return structuredClone({
    schemaVersion: "netgrid-maintenance-private-replay-proof-v1" as const,
    status: "available" as const,
    visibility: "privileged_local_selfplay" as const,
    matchId: record.match.matchId,
    creationConfig,
    deckSnapshots: { runner, corp },
    initialStateHash: initial.stateHash,
    events,
    finalStateVersion: record.gameState.stateVersion,
    finalStateHash: hashState(record.gameState),
    randomCounter: record.gameState.randomCounter,
    randomDrawRecords: record.gameState.randomDrawRecords,
    aiTurnPlanRandomCounter: record.gameState.aiTurnPlanRandomCounter,
    aiTurnPlanRandomDrawRecords: record.gameState.aiTurnPlanRandomDrawRecords,
  });
}
