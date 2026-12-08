import { afterEach, describe, expect, it } from "vitest";
import { getLegalActions, hashGameState } from "@netgrid/engine";
import {
  counterBuffer577,
  decision577,
  native577Step,
  release577Fixtures,
  replay577,
} from "../test-fixtures/meta-577.native.test-support";

afterEach(release577Fixtures);
describe("persistent counter deferral while the survival hand buffer is incomplete", () => {
  it.each([
    { hand: 1, tags: 2, restored: false },
    { hand: 2, tags: 5, restored: false },
    { hand: 2, tags: 5, restored: true },
  ])(
    "draws before removing the affordable counter with $hand cards and $tags tags (restored: $restored)",
    ({ hand, tags, restored }) => {
      const state = counterBuffer577(hand, tags),
        before = hashGameState(state);
      const removal = getLegalActions(state, "runner").find(
        (a) => a.payload?.runnerAbility === "remove_runner_trace_counter",
      );
      expect(removal).toBeDefined();
      const chosen = decision577(state, restored);
      expect(chosen.action).toMatchObject({
        type: "draw_card",
        source: "basic_action",
      });
      expect(
        chosen.decision.decisionDebug?.planFirstDecision?.selectedPlan?.phase,
      ).toBe("build_hand_buffer");
      expect(
        chosen.decision.decisionDebug?.planFirstDecision?.turnPlanning
          ?.coverage,
      ).toMatchObject({
        status: "pass",
        missingActionIds: [],
        conflictingActionIds: [],
      });
      const after = native577Step(
        state,
        chosen.action,
        chosen.decision.selectedChoices,
      );
      expect(after.runner.grip).toHaveLength(hand + 1);
      expect(after.runner.credits).toBe(state.runner.credits);
      expect(after.runner.clicks).toBe(state.runner.clicks - 1);
      expect(
        after.cardInstances[after.runner.identity]!.counters?.trace_tag_counter,
      ).toBe(1);
      expect(
        getLegalActions(after, "runner").some(
          (a) => a.payload?.runnerAbility === "remove_runner_trace_counter",
        ),
      ).toBe(true);
      expect(hashGameState(state)).toBe(before);
      replay577(state, after);
    },
  );
  it("uses the sufficient hand buffer for actual cleanup instead of more buffer draws", () => {
    const state = counterBuffer577(5, 2);
    let after = state;
    for (
      let steps = 0;
      steps < 4 &&
      after.runner.tags === state.runner.tags &&
      after.cardInstances[after.runner.identity]!.counters
        ?.trace_tag_counter === 1;
      steps++
    ) {
      const chosen = decision577(after);
      expect(
        chosen.decision.decisionDebug?.planFirstDecision?.selectedPlan?.phase,
      ).not.toBe("build_hand_buffer");
      after = native577Step(
        after,
        chosen.action,
        chosen.decision.selectedChoices,
      );
      expect(after.runner.grip).toEqual(state.runner.grip);
    }
    expect(
      after.runner.tags < state.runner.tags ||
        after.cardInstances[after.runner.identity]!.counters
          ?.trace_tag_counter !== 1,
    ).toBe(true);
    replay577(state, after);
  });
});
