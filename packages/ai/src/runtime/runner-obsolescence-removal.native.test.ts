import { afterEach, expect, it } from "vitest";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import {
  counterBuffer577,
  decision577,
  native577Step,
  release577Fixtures,
  replay577,
} from "../test-fixtures/meta-577.native.test-support";

afterEach(release577Fixtures);

function frame(credits: number) {
  const state = counterBuffer577(5, 2);
  state.runner.tags = 0;
  state.runner.credits = credits;
  state.cardInstances[state.runner.identity]!.counters = { obsolescence: 2 };
  return state;
}
const isRemoval = (a: ReturnType<typeof getLegalActions>[number]) =>
  a.payload?.runnerAbility === "remove_runner_trace_counter" &&
  a.payload.counterType === "obsolescence";

it("binds the native Obsolescence removal to Defense and restores one MU", () => {
  const state = frame(4);
  const memoryBefore = getPlayerView(state, "runner").own.memoryLimit!;
  const offer = getLegalActions(state, "runner").find(isRemoval)!;
  expect(offer).toMatchObject({
    source: state.runner.identity,
    expiresAtStateVersion: state.stateVersion,
    costs: [{ clicks: 1, credits: 4 }],
    payload: { removeCounterAmount: 1 },
  });
  const result = decision577(state);
  expect(result.action.actionId).toBe(offer.actionId);
  expect(result.decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: {
      moduleId: "runner.defense_and_recovery",
      phase: "clear_persistent_hazard_counter",
    },
    route: { actionId: offer.actionId, stateVersion: state.stateVersion },
    turnPlanning: { coverage: { status: "pass" } },
  });
  const after = native577Step(state, result.action, result.decision.selectedChoices);
  expect(after.runner.credits).toBe(0);
  expect(after.runner.clicks).toBe(state.runner.clicks - 1);
  expect(getPlayerView(after, "runner").own.memoryLimit).toBe(memoryBefore + 1);
  expect(after.cardInstances[after.runner.identity]?.counters?.obsolescence).toBe(1);
  replay577(state, after);
});

it("does not invent a removal without the current native payment offer", () => {
  const state = frame(3);
  expect(getLegalActions(state, "runner").some(isRemoval)).toBe(false);
  const result = decision577(state);
  expect(isRemoval(result.action)).toBe(false);
  expect(result.decision.decisionDebug?.planFirstDecision?.turnPlanning?.coverage?.status).toBe("pass");
});
