import { expect, it } from "vitest";
import {
  applyRandomizedIceInstallSelection, createGame, getLegalActions, hashState,
  quoteRandomizedIceInstallSelection, replayEvents,
} from "@netgrid/engine";
import { ENGINE_RANDOMIZED_ICE_INSTALL_SELECTION_SCHEMA_VERSION } from "@netgrid/shared";
import {
  historicalAuditFromTrace,
  InMemoryMatchStorage,
  MultiplayerService,
} from "./multiplayer";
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
  const drawIndex = applied.receipt.randomDraw.counter;
  expect(proof.randomDrawRecords[drawIndex]).toEqual(applied.receipt.randomDraw);
  expect(proof.finalStateHash).toBe(hashState(applied.state));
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

it("preserves native advance offers and the projected AI choice in Revised Constructed", async () => {
  const service = new MultiplayerService(new InMemoryMatchStorage(), {
    tokenSalt: "private-revised-proof",
  });
  const created = await service.createMatch({
    hostSide: "runner",
    mode: "ai_vs_ai",
    aiTraceMode: "detailed",
    runnerDifficulty: "hard",
    corpDifficulty: "hard",
    seed: "netgrid-1163-postfix-001",
    participantADecks: {
      runnerDeckSnapshotId: "standard_standard_runner_modellcup_drei_karten_tief_auf_vorschuss_1.0.0",
      corpDeckSnapshotId: "standard_standard_corp_modellcup_auftragstakt_1.0.0",
    },
    settings: {
      matchFormat: "rules_match",
      rulesFormatId: "revised_constructed",
      cardPool: "originalset_classic_maintenance-window_proteus",
    },
  });
  let found = false;
  try {
    for (let n = 0; n < 8 && !found; n++) {
      const advanced = await service.advanceAi({
        matchId: created.matchId,
        side: "runner",
        sessionToken: created.hostSessionToken,
        mode: "batch",
      });
      expect(advanced.ok).toBe(true);
      const record = (await service.loadForTest(created.matchId))!;
      const audit = record.aiDecisionTraces
        ?.map((trace) => historicalAuditFromTrace(trace.traceJson))
        .find((entry) => entry?.legalActions.actions.some(
          (action) => action.payload?.normalAdvanceSelectedSourceIds !== undefined,
        ));
      if (audit) {
        expect(audit.checkpointCapture?.validation.legalActionSetMatchesHistoricalAudit).toBe(true);
        const selected = audit.legalActions.actions.find(
          (action) => action.actionId === audit.legalActions.selectedActionId,
        );
        expect(selected).toBeDefined();
        expect(selected?.payload?.normalAdvanceSelectedSourceIds).toBeUndefined();
        found = true;
      }
    }
    expect(found).toBe(true);
    const saved = (await service.loadForTest(created.matchId))!;
    const proof = maintenancePrivateReplayProof(saved);
    if (proof.status !== "available") throw Error(proof.reason);
    expect(proof.creationConfig.rulesFormatId).toBe("revised_constructed");
    const initial = createGame(proof.creationConfig);
    expect(hashState(initial)).toBe(proof.initialStateHash);
    const replay = replayEvents(initial, proof.events);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(proof.finalStateHash);
  } finally {
    service.closeStorage();
  }
}, 60_000);
