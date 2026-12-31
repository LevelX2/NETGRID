import { createGameAfterSetup, replayEvents, hashState } from "@netgrid/engine";
import { expect } from "vitest";
import type {
  CardInstanceId,
  CardDefinitionId,
  GameState,
  Side,
} from "@netgrid/shared";
import { CURRENT_RULES_BASELINE } from "@netgrid/shared";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoices,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { projectEngineEventToServerRecord } from "./event-projection";
import type { StoredMatch } from "./multiplayer";
export function viacoxFixture(matchId?: string) {
  const seed = "pro017-viacox-6-1";
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed,
      ...(matchId ? { matchId } : {}),
      baseline: CURRENT_RULES_BASELINE,
      agendaPointsToWin: 7,
      runnerDeck: { ...ONR_V1_1_2K_RUNNER_DECK, id: `${seed}_runner` },
      corpDeck: { ...ONR_V1_1_2K_CORP_DECK, id: `${seed}_corp` },
    }),
  );
  for (const id of state.runner.grip) delete state.cardInstances[id];
  state.runner.grip = [];
  const source = "viacox_1" as CardInstanceId;
  const target = "runner_grip_1" as CardInstanceId;
  const add = (
    id: CardInstanceId,
    definitionId: CardDefinitionId,
    installed: boolean,
  ) => {
    state.cardInstances[id] = {
      instanceId: id,
      definitionId,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: installed ? "rig" : "grip" },
      faceup: installed,
      rezzed: installed,
      advancementCounters: 0,
      strengthModifier: 0,
    };
  };
  add(source, 189, true);
  state.runner.rig.resources.push(source);
  add(target, 356, false);
  state.runner.grip.push(target);
  state.corp.credits = 30;
  state.corp.clicks = 3;
  state.runner.credits = 0;
  state.runner.clicks = 4;
  state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [],
  });
  addRezzedCorpIceForTest(state, 491, "r1", "viacox_1_r1");
  const initial = structuredClone(state);
  const discard = (side: Side) => {
    if (
      state.pendingChoice?.source === "discard_phase" &&
      state.pendingChoice.side === side
    )
      state = applyChoices(
        state,
        side,
        state.pendingChoice.options
          .slice(0, state.pendingChoice.maxSelections)
          .map((option) => String(option.id)),
      );
  };
  state = apply(state, "runner", (a) => a.type === "end_turn");
  discard("runner");
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = apply(state, "corp", (a) => a.type === "end_turn");
  discard("corp");
  const grant = state.actionEconomy?.grants?.find(
    (g) => g.sourceDefinitionId === 189,
  );
  expect(grant?.dieRoll).toBe(6);
  expect(grant?.targetCardInstanceId).toBe(target);
  const event = state.eventLog.at(-1)!;
  const after = apply(
    state,
    "runner",
    (a) => a.payload?.actionEconomyAbility === "forced_action_not_possible",
  );
  const replay = replayEvents(
    initial,
    after.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw Error("native Viacox replay failed");
  expect(hashState(replay.state)).toBe(hashState(after));
  return { initial, state, after, replay: replay.state, event, target };
}

export function storedViacox(state: GameState): StoredMatch {
  const now = "2026-12-31T15:50:00.000Z";
  return {
    match: {
      matchId: state.matchId,
      status: "active",
      mode: "human_vs_human",
      matchVersion: 1,
      isPublic: true,
      baseline: CURRENT_RULES_BASELINE,
      settings: {
        rulesFormatId: "unlimited",
        agendaPointsToWin: 7,
        matchFormat: "single_game",
      },
      deckSetup: {
        runnerSnapshotId: "runner_snapshot",
        corpSnapshotId: "corp_snapshot",
        runner: state.deckMetadata!.runner,
        corp: state.deckMetadata!.corp,
      },
      createdAt: now,
      updatedAt: now,
    },
    sessions: [],
    tokens: [],
    gameState: state,
    eventLog: state.eventLog.map((event) =>
      projectEngineEventToServerRecord(state.matchId, event, false, 0),
    ),
    actionReceipts: [],
    undoSnapshots: [],
    stateSnapshots: [],
  };
}
export const payloadDeps = {
  isAiSide: () => false,
  safeDisplayNameFor: () => undefined,
  aiTurnPresentationFor: () => undefined,
  resultSummaryFor: () => undefined,
  retentionProtectionPayload: { retentionProtected: false },
};
