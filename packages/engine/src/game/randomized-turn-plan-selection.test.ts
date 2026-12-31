import {
  ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
  type EngineRandomizedTurnPlanCandidate,
  type GameState,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { reorderObjectKeys } from "../test-fixtures/reorder-object-keys.test-support";

import {
  applyAction,
  applyRandomizedTurnPlanSelection,
  createGame,
  getLegalActions,
  quoteRandomizedTurnPlanSelection,
  replayGameEvents,
} from "../index";

describe("Engine-randomized TurnPlan selection", () => {
  it("uses a separate replayable RNG domain and atomically applies one family head", () => {
    const initial = corpActionState();
    const snapshot = structuredClone(initial);
    const candidates = turnPlanCandidates(initial);
    const quoted = quoteRandomizedTurnPlanSelection(initial, {
      schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
      matchId: initial.matchId,
      side: "corp",
      stateVersion: initial.stateVersion,
      timingPoint: initial.timingPoint,
      opportunityKey: "opening-rush:test",
      candidates: [...candidates].reverse(),
    });

    expect(quoted.ok).toBe(true);
    expect(initial).toEqual(snapshot);
    if (!quoted.ok) return;
    expect(quoted.quote).not.toHaveProperty("legalActions");
    expect(quoted.quote.candidates).toEqual(expect.arrayContaining(candidates));
    const applied = applyRandomizedTurnPlanSelection(initial, {
      kind: "engine_randomized_turn_plan_selection",
      quote: quoted.quote,
    });

    expect(applied.ok).toBe(true);
    expect(initial).toEqual(snapshot);
    if (!applied.ok) return;
    expect(applied.state.randomCounter).toBe(initial.randomCounter);
    expect(applied.state.randomDrawRecords).toEqual(initial.randomDrawRecords);
    expect(applied.state.aiTurnPlanRandomCounter).toBe(1);
    expect(applied.receipt.randomDraw).toMatchObject({
      domain: "ai_turn_plan_selection",
      counter: 0,
    });
    expect(applied.receipt.selectedCandidate.actionId).toBe(
      applied.receipt.selectedLegalAction.actionId,
    );
    const selected = getLegalActions(initial, "corp").find(
      (action) =>
        action.actionId === applied.receipt.selectedCandidate.actionId,
    );
    expect(selected).toBeDefined();
    const direct = applyAction(initial, {
      matchId: initial.matchId,
      side: "corp",
      actionId: selected!.actionId,
      clientKnownStateVersion: initial.stateVersion,
    });
    expect(direct.ok).toBe(true);
    if (!direct.ok) throw new Error(direct.error.message);
    // The chosen legal action must have the same gameplay effect without AI RNG.
    expect(applied.state.corp).toEqual(direct.state.corp);
    expect(applied.state.runner).toEqual(direct.state.runner);
    expect(applied.state.cardInstances).toEqual(direct.state.cardInstances);
    expect(applied.state.stateVersion).toBe(direct.state.stateVersion);
    expect(JSON.stringify(applied.publicEvents.at(-1))).not.toContain(
      "opening-rush:test",
    );

    const reordered = applyRandomizedTurnPlanSelection(initial, {
      kind: "engine_randomized_turn_plan_selection",
      quote: reorderObjectKeys(quoted.quote),
    });
    expect(reordered).toEqual(applied);
    const replay = replayGameEvents(initial, [applied.event]);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(applied.stateHash);
    expect(replay.state.aiTurnPlanRandomDrawRecords?.at(-1)).toEqual(
      applied.receipt.randomDraw,
    );
    const recorded = structuredClone(applied.state.aiTurnPlanRandomDrawRecords);
    const privateReceipt = structuredClone(
      applied.event.privatePayload?.corp?.randomizedTurnPlanSelectionReceipt,
    );
    Reflect.set(applied.receipt.randomDraw.purpose, 3, 0);
    expect(applied.state.aiTurnPlanRandomDrawRecords).toEqual(recorded);
    expect(
      applied.event.privatePayload?.corp?.randomizedTurnPlanSelectionReceipt,
    ).toEqual(privateReceipt);
  });

  it("rejects unbound heads, duplicate actions and changed quotes before the draw", () => {
    const state = corpActionState();
    const snapshot = structuredClone(state);
    const candidates = turnPlanCandidates(state);
    const request = {
      schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
      matchId: state.matchId,
      side: state.activeSide,
      stateVersion: state.stateVersion,
      timingPoint: state.timingPoint,
      opportunityKey: "opening-rush",
      candidates,
    };
    const quoted = quoteRandomizedTurnPlanSelection(state, request);
    if (!quoted.ok) throw Error(quoted.error.message);
    for (const actionId of [candidates[1]!.actionId, "not-offered"]) {
      expect(
        quoteRandomizedTurnPlanSelection(state, {
          ...request,
          candidates: [{ ...candidates[0]!, actionId }, candidates[1]!],
        }).ok,
      ).toBe(false);
    }
    const altered = structuredClone(quoted.quote);
    altered.candidates[0]!.weight++;
    for (const quote of [
      altered,
      { ...quoted.quote, candidates: [...quoted.quote.candidates].reverse() },
      { ...quoted.quote, stateVersion: state.stateVersion - 1 },
      { ...quoted.quote, legalActions: getLegalActions(state, "corp") },
    ]) {
      const result = applyRandomizedTurnPlanSelection(state, {
        kind: "engine_randomized_turn_plan_selection",
        quote,
      });
      expect(result.ok).toBe(false);
      expect(result.state).toBe(state);
      expect(result.state).toEqual(snapshot);
      expect(state).toEqual(snapshot);
    }
    expect(state).toEqual(snapshot);
  });

  it("rejects an unsafe aggregate candidate weight", () => {
    const initial = corpActionState();
    const candidates = turnPlanCandidates(initial).map((candidate, index) => ({
      ...candidate,
      weight: index === 0 ? Number.MAX_SAFE_INTEGER : candidate.weight,
    }));

    const quoted = quoteRandomizedTurnPlanSelection(initial, {
      schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
      matchId: initial.matchId,
      side: "corp",
      stateVersion: initial.stateVersion,
      timingPoint: initial.timingPoint,
      opportunityKey: "opening-rush:unsafe-total-weight",
      candidates,
    });

    expect(quoted.ok).toBe(false);
    if (!quoted.ok) expect(quoted.error.code).toBe("ERR_INVALID_TARGET");
  });

  it("rejects a missing TurnPlan RNG record before consuming randomness", () => {
    const initial = corpActionState();
    const quoted = quoteRandomizedTurnPlanSelection(initial, {
      schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
      matchId: initial.matchId,
      side: "corp",
      stateVersion: initial.stateVersion,
      timingPoint: initial.timingPoint,
      opportunityKey: "opening-rush:missing-record",
      candidates: turnPlanCandidates(initial),
    });
    expect(quoted.ok).toBe(true);
    if (!quoted.ok) return;
    const corrupted = structuredClone(initial);
    corrupted.aiTurnPlanRandomCounter = 1;
    corrupted.aiTurnPlanRandomDrawRecords = new Array(1);
    const before = structuredClone(corrupted);

    const applied = applyRandomizedTurnPlanSelection(corrupted, {
      kind: "engine_randomized_turn_plan_selection",
      quote: quoted.quote,
    });

    expect(applied.ok).toBe(false);
    if (!applied.ok) expect(applied.error.code).toBe("ERR_INVARIANT_FAILED");
    expect(applied.state).toBe(corrupted);
    expect(corrupted).toEqual(before);
  });

  it("fails closed for a corrupted TurnPlan RNG counter", () => {
    const initial = corpActionState();
    const quoted = quoteRandomizedTurnPlanSelection(initial, {
      schemaVersion: ENGINE_RANDOMIZED_TURN_PLAN_SELECTION_SCHEMA_VERSION,
      matchId: initial.matchId,
      side: "corp",
      stateVersion: initial.stateVersion,
      timingPoint: initial.timingPoint,
      opportunityKey: "opening-rush:invalid-counter",
      candidates: turnPlanCandidates(initial),
    });
    expect(quoted.ok).toBe(true);
    if (!quoted.ok) return;

    const corrupted = structuredClone(initial);
    corrupted.aiTurnPlanRandomCounter = Number.NaN;
    const applied = applyRandomizedTurnPlanSelection(corrupted, {
      kind: "engine_randomized_turn_plan_selection",
      quote: quoted.quote,
    });

    expect(applied.ok).toBe(false);
    if (!applied.ok) expect(applied.error.code).toBe("ERR_INVARIANT_FAILED");
    expect(applied.state).toBe(corrupted);
    expect(Number.isNaN(corrupted.aiTurnPlanRandomCounter)).toBe(true);
    expect(corrupted.aiTurnPlanRandomDrawRecords).toEqual(
      initial.aiTurnPlanRandomDrawRecords,
    );
  });
});

function corpActionState(): GameState {
  const initial = createGame({
    seed: "turn-plan-rng",
    setupMode: "completed",
  });
  const mandatoryDraw = getLegalActions(initial, "corp").find(
    (action) => action.type === "mandatory_draw",
  );
  if (!mandatoryDraw) throw new Error("Mandatory draw action missing.");
  const result = applyAction(initial, {
    matchId: initial.matchId,
    side: "corp",
    actionId: mandatoryDraw.actionId,
    clientKnownStateVersion: initial.stateVersion,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function turnPlanCandidates(
  state: GameState,
): EngineRandomizedTurnPlanCandidate[] {
  const actions = getLegalActions(state, "corp");
  const credit = actions.find((action) => action.type === "gain_credit");
  const install = actions.find(
    (action) =>
      action.type === "install_card" &&
      action.payload?.placement === "ice" &&
      action.payload?.serverId === "rd",
  );
  if (!credit || !install) throw new Error("TurnPlan heads missing.");
  return [
    {
      familyKey: "safe_setup",
      lineId: "line:safe",
      actionId: credit.actionId,
      weight: 1,
    },
    {
      familyKey: "pure_rush",
      lineId: "line:rush",
      actionId: install.actionId,
      weight: 1,
    },
  ];
}
