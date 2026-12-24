import { RUNNER_DRAW_PROJECTION_SCHEMA_VERSION } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGame } from "../create-game";
import { createGameAfterSetup, getLegalActions, applyAction } from "../../index";
import { toRunnerTurn } from "../../test-fixtures/mechanic-smoke-fixtures";
import { buildRunnerDrawCardActions } from "./runner-draw-actions";
import { runnerDrawProjectionPayload } from "../../ability-engine/runner-draw-projection";

describe("runner draw main actions", () => {
  it("does not certify later gross draws across an unresolved return-to-stack choice", () => {
    expect(() => runnerDrawProjectionPayload(1, [1, 1], true, 1)).toThrow(
      "intervening disposition",
    );
    expect(runnerDrawProjectionPayload(1, [1, 1], false, 1)).toMatchObject({
      projectedGrossDrawCount: 1,
      projectedPostDrawDispositionCount: 0,
      projectedNetHandDelta: 1,
    });
  });
  it("projects a normal Runner draw as gross and net +1", () => {
    const state = toRunnerTurn(createGameAfterSetup({ seed: "arch-5-runner-draw-normal" }));

    const actions = buildRunnerDrawCardActions(state, {
      drawTaxSourceCount: 0,
      projectedDrawCount: 1,
    });

    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      actionId: "r8",
      side: "runner",
      type: "draw_card",
      label: "Karte ziehen",
      source: "basic_action",
      timingPoint: state.timingPoint,
      costs: [{ clicks: 1 }],
      targetRequirements: [],
      visibility: "private_to_actor",
      expiresAtStateVersion: state.stateVersion,
      payload: {
        runnerDrawProjectionSchemaVersion:
          RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
        projectedGrossDrawCount: 1,
        projectedPostDrawDispositionCount: 0,
        projectedNetHandDelta: 1,
        visibleDrawTaxSourceCount: 0,
      },
    });
    const actual = getLegalActions(state, "runner").find((a) => a.type === "draw_card");
    expect(actual).toEqual(actions[0]);
    const drawn = state.runner.stack[0]!;
    if (!actual) throw new Error("Missing native draw");
    const result = applyAction(state, {
      matchId: state.matchId, side: "runner", actionId: actual.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.code);
    expect(result.state.runner.clicks).toBe(state.runner.clicks - 1);
    expect(result.state.runner.grip).toEqual([...state.runner.grip, drawn]);
    expect(result.state.runner.stack).toEqual(state.runner.stack.slice(1));
  });

  it("defers City Surveillance decisions until each card is drawn", () => {
    const state = createGame({
      seed: "arch-5-runner-draw-city-surveillance",
      setupMode: "completed",
    });
    state.runner.credits = 3;

    const actions = buildRunnerDrawCardActions(state, {
      drawTaxSourceCount: 1,
      projectedDrawCount: 2,
    });

    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      actionId: "r8",
      type: "draw_card",
      label: "Karte ziehen",
      costs: [{ clicks: 1 }],
      payload: {
        projectedGrossDrawCount: 2,
        projectedPostDrawDispositionCount: 1,
        projectedNetHandDelta: 1,
        visibleDrawTaxSourceCount: 1,
      },
    });
  });

  it("still offers the draw action when City Surveillance cannot be paid", () => {
    const state = createGame({
      seed: "arch-5-runner-draw-city-surveillance-no-credit",
      setupMode: "completed",
    });
    state.runner.credits = 1;

    const actions = buildRunnerDrawCardActions(state, {
      drawTaxSourceCount: 2,
      projectedDrawCount: 1,
    });

    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      actionId: "r8",
      label: "Karte ziehen",
      costs: [{ clicks: 1 }],
      payload: {
        projectedGrossDrawCount: 1,
        projectedPostDrawDispositionCount: 0,
        projectedNetHandDelta: 1,
        visibleDrawTaxSourceCount: 2,
      },
    });
  });

  it("caps Crash Everett at one remaining stack card and projects no net hand growth", () => {
    const state = createGame({
      seed: "arch-5-runner-draw-one-card-stack",
      setupMode: "completed",
    });
    state.runner.stack = state.runner.stack.slice(0, 1);

    const [action] = buildRunnerDrawCardActions(state, {
      drawTaxSourceCount: 0,
      projectedDrawCount: 2,
    });

    expect(action?.payload).toMatchObject({
      projectedGrossDrawCount: 1,
      projectedPostDrawDispositionCount: 1,
      projectedNetHandDelta: 0,
    });
  });

  it("keeps stack-empty draw eligibility in runnerMainActions", () => {
    const state = createGame({
      seed: "arch-5-runner-draw-empty-stack",
      setupMode: "completed",
    });
    state.activeSide = "runner";
    state.runner.clicks = 4;
    state.runner.stack = [];

    expect(
      getLegalActions(state, "runner").some(
        (action) => action.type === "draw_card",
      ),
    ).toBe(false);
  });
});
