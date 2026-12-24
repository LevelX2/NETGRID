import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGame,
  createGameAfterSetup,
  getLegalActions,
  hashState,
} from "@netgrid/engine";
import { probeHistoricalEngineState } from "./maintenance-engine-probe";

function checkpoint() {
  const state = createGameAfterSetup({ seed: "maintenance-engine-probe" });
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.activeSide = "corp";
  state.corp.clicks = 3;
  return state;
}

describe("read-only historical Engine probes", () => {
  it("returns the exact actor-safe successor actions for a completed branch", () => {
    const state = checkpoint();
    const before = hashState(state);
    const actionId = "cb";
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw new Error("fixture_action_rejected");
    const result = probeHistoricalEngineState({
      state,
      expectedStateHash: before,
      actor: "corp",
      actions: [{ actionId }],
    });
    expect(result.nextLegalActions).toEqual(
      getLegalActions(applied.state, "corp"),
    );
    expect(
      result.nextLegalActions!.every(
        (a) => a.expiresAtStateVersion === applied.state.stateVersion,
      ),
    ).toBe(true);
    for (const id of state.runner.grip)
      expect(JSON.stringify(result)).not.toContain(id);
    expect(hashState(state)).toBe(before);
  });
  it("requires complete Choice values and preserves the exact RNG checkpoint", () => {
    const state = createGame({ seed: "historical-probe-mulligan" });
    const action = getLegalActions(state, "runner").find(
      (candidate) => candidate.type === "resolve_choice",
    );
    if (!action) throw new Error("fixture_mulligan_offer_missing");
    const before = hashState(state);
    const request = {
      state,
      expectedStateHash: before,
      actor: "runner" as const,
      actions: [{ actionId: action.actionId }],
    };
    expect(probeHistoricalEngineState(request)).toMatchObject({
      status: "rejected",
      reason: "engine_rejected_invocation",
      rejectedStep: 1,
    });
    const complete = {
      ...request,
      actions: [
        {
          actionId: action.actionId,
          selectedChoices: {
            choiceId: state.pendingChoice!.choiceId,
            selectedOptionIds: ["mulligan"],
          },
        },
      ],
    };
    const direct = applyAction(structuredClone(state), {
      ...complete.actions[0]!,
      matchId: state.matchId,
      side: "runner",
      clientKnownStateVersion: state.stateVersion,
    });
    if (!direct.ok) throw new Error(direct.error.code);
    const result = probeHistoricalEngineState(complete);
    expect(result.status).toBe("completed");
    expect(result.steps).toHaveLength(1);
    expect(result.steps![0]).toMatchObject({
      actionId: action.actionId,
      randomCounter: direct.state.randomCounter,
      stateHash: hashState(direct.state),
    });
    // The next setup choice belongs to the opponent, whose offers stay hidden.
    expect(result.nextLegalActions).toEqual([]);
    expect(result.sourceRandomCounter).toBe(state.randomCounter);
    expect(result.steps![0]!.randomCounter).toBeGreaterThan(
      state.randomCounter,
    );
    expect(probeHistoricalEngineState(complete)).toEqual(result);
    expect(hashState(state)).toBe(before);
  });
  it("executes a legal alternative from the exact snapshot without changing the source", () => {
    const state = checkpoint(),
      before = hashState(state);
    const request = {
      state,
      expectedStateHash: before,
      actor: "corp" as const,
      actions: [
        { actionId: "cb" },
        { actionId: "cb" },
      ],
    };
    const result = probeHistoricalEngineState(request);
    expect(result.status).toBe("completed");
    expect(result.steps).toHaveLength(2);
    expect(result.steps?.at(-1)?.own).toMatchObject({
      credits: state.corp.credits + 2,
      clicks: 1,
    });
    expect(hashState(state)).toBe(before);
    expect(probeHistoricalEngineState(request)).toEqual(result);
    const serialized = JSON.stringify(result);
    for (const id of state.runner.grip) expect(serialized).not.toContain(id);
    expect(serialized).not.toContain("cardInstances");
    expect(serialized).not.toContain("gameState");
  });

  it("fails closed for a mismatched snapshot, illegal action or an excessive horizon", () => {
    const state = checkpoint(),
      before = hashState(state);
    const differentSnapshot = structuredClone(state);
    differentSnapshot.corp.credits += 1;
    expect(hashState(differentSnapshot)).not.toBe(before);
    expect(
      probeHistoricalEngineState({
        state,
        expectedStateHash: hashState(differentSnapshot),
        actor: "corp",
        actions: [{ actionId: "cb" }],
      }),
    ).toMatchObject({
      status: "unavailable",
      reason: "snapshot_binding_mismatch",
    });
    expect(
      probeHistoricalEngineState({
        state,
        expectedStateHash: before,
        actor: "corp",
        actions: [{ actionId: "rb" }],
      }),
    ).toMatchObject({
      status: "rejected",
      reason: "action_not_legal",
      rejectedStep: 1,
    });
    expect(
      probeHistoricalEngineState({
        state,
        expectedStateHash: before,
        actor: "corp",
        actions: Array.from({ length: 9 }, () => ({
          actionId: "cb",
        })),
      }),
    ).toMatchObject({ status: "rejected", reason: "invalid_probe_actions" });
    expect(hashState(state)).toBe(before);
  });
});
