import { expect, it } from "vitest";
import {
  applyRandomizedIceInstallSelection, createGame, getLegalActions, hashState,
  quoteRandomizedIceInstallSelection, replayEvents,
} from "@netgrid/engine";
import { ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION } from "@netgrid/shared";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { maintenancePrivateReplayProof } from "./maintenance-private-replay-proof";

it("exports the original private randomized command and replays without storage", async () => {
  const service = new MultiplayerService(new InMemoryMatchStorage(), { tokenSalt: "private-proof" });
  const created = await service.createMatch({ hostSide: "runner", mode: "ai_vs_ai", seed: "near-0" });
  for (let i = 0; i < 3; i++) expect((await service.advanceAi({
    matchId: created.matchId, side: "runner", sessionToken: created.hostSessionToken, mode: "single_step",
  })).ok).toBe(true);
  const record = (await service.loadForTest(created.matchId))!;
  const state = record.gameState;
  const installs = getLegalActions(state, "corp").filter(a => a.type === "install_card" && a.payload?.placement === "ice");
  const hq = installs.find(a => a.payload?.serverId === "hq")!;
  const rd = installs.find(a => a.payload?.serverId === "rd" && a.payload.cardId === hq.payload?.cardId)!;
  expect(hq).toBeDefined(); expect(rd).toBeDefined();
  const quote = quoteRandomizedIceInstallSelection(state, {
    schemaVersion: ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION,
    matchId: state.matchId, side: "corp", stateVersion: state.stateVersion,
    timingPoint: state.timingPoint, planStepId: "private-proof:install",
    candidates: [{ actionId: hq.actionId, targetServerId: "hq" }, { actionId: rd.actionId, targetServerId: "rd" }],
  });
  if (!quote.ok) throw new Error(quote.error.code);
  const applied = applyRandomizedIceInstallSelection(state, {
    kind: "engine_randomized_ice_install_selection", quote: quote.quote, idempotencyKey: "private-proof:random-install",
  });
  if (!applied.ok) throw new Error(applied.error.code);
  record.gameState = applied.state;
  const before = JSON.stringify(record);
  const exported = maintenancePrivateReplayProof(record);
  expect(JSON.stringify(record)).toBe(before);
  if (exported.status !== "available") throw new Error(exported.reason);
  const proof = JSON.parse(JSON.stringify(exported)) as typeof exported;
  expect(proof.events).toEqual(record.gameState.eventLog);
  expect(proof.events.at(-1)?.privatePayload?.corp?.action).toMatchObject({
    kind: "engine_randomized_ice_install_selection", idempotencyKey: "private-proof:random-install",
  });
  const initial = createGame(proof.creationConfig);
  expect(hashState(initial)).toBe(proof.initialStateHash);
  const replay = replayEvents(initial, proof.events);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(proof.finalStateHash);
  expect(replay.state.randomCounter).toBe(proof.randomCounter);
  expect(replay.state.randomDrawRecords).toEqual(proof.randomDrawRecords);
  expect(replay.state.aiTurnPlanRandomCounter).toBe(proof.aiTurnPlanRandomCounter);
  expect(replay.state.aiTurnPlanRandomDrawRecords).toEqual(proof.aiTurnPlanRandomDrawRecords);
  for (const secret of ["sessionTokenHash", "reconnectTokenHash", created.hostSessionToken])
    expect(JSON.stringify(proof)).not.toContain(secret);
  const { privatePayload: _private, ...withoutAction } = record.gameState.eventLog.at(-1)!;
  record.gameState.eventLog[record.gameState.eventLog.length - 1] = withoutAction;
  expect(maintenancePrivateReplayProof(record)).toMatchObject({ status: "unavailable", reason: "original_engine_journal_incomplete" });
  record.stateSnapshots = [];
  expect(maintenancePrivateReplayProof(record)).toMatchObject({ status: "unavailable", reason: "initial_snapshot_missing" });
});
