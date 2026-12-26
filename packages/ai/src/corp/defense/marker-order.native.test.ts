import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { setCardCounterForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  markerFixture,
  start,
  packets,
} from "../../../../../tests/project-lion/marker-fixture";
import { nativeInput } from "../../../../../tests/maintenance-window/final-support/fixture";
import { boundMarkerOrder } from "./marker-order";
import { chooseCorpAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  [1, "cerberus", 439],
  [4, "mastiff", 467],
] as const)(
  "binds the Defense packet before the first damage reaction with %i visible cards",
  (hand, type, definition) => {
    const initial = markerFixture({ count: 1, hand });
    setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
    const state = start(initial);
    const input = nativeInput(state, "corp");
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    const d = chooseCorpAction(input);
    const pf = d.decisionDebug?.planFirstDecision;
    expect(pf?.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(pf?.route).toMatchObject({
      actionId: input.legalActions[0]!.actionId,
      planInstanceId: pf?.selectedStep?.planInstanceId,
      stepId: pf?.selectedStep?.stepId,
      stateVersion: state.stateVersion,
    });
    expect(d.selectedChoices).toMatchObject({
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [`marker_${type}`],
    });
    if (!d.actionId || !d.selectedChoices)
      throw Error("missing Defense choice");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: d.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: d.selectedChoices,
    });
    if (!result.ok) throw Error(result.error.message);
    const next = result.state;
    expect(packets(next)).toMatchObject([{ sourceDefinitionId: definition }]);
    if (hand === 1) expect(next.winner).toBe("corp");
    else expect(next.pendingChoice?.source).toBe("damage.first_suffered_draw");
    expect(
      replayEvents(initial, next.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  },
);

it("rejects missing Defense ownership and a different packet on the same action", () => {
  const initial = markerFixture({ count: 1, hand: 3 });
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  const input = nativeInput(start(initial), "corp");
  const action = input.legalActions[0]!;
  const choice = input.playerView.pendingChoice!;
  expect(() => boundMarkerOrder(input, action, choice, undefined)).toThrow();
  const altered = structuredClone(choice);
  altered.options[0]!.metadata!.amount = 99;
  expect(() => boundMarkerOrder(input, action, altered, undefined)).toThrow();
});
