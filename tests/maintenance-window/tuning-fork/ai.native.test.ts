import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { getLegalActions, hashState } from "../../../packages/engine/src/index";
import { apply, assertReplay, fixture, runnerDeck } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  {
    ice: 442,
    actions: ["pump_breaker", "break_subroutine", "break_subroutine"],
    credits: 4,
    indexes: [0, 1, 2],
  },
  {
    ice: 17,
    actions: [
      "pump_breaker",
      "pump_breaker",
      "pump_breaker",
      "break_subroutine",
    ],
    credits: 7,
    indexes: [0, 1],
  },
])(
  "natively resolves the paid encounter against ICE $ice through the run-window owner",
  ({ ice, actions, credits, indexes }) => {
    const f = fixture(ice);
    let state = f.state;
    for (const expected of actions) {
      const input = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: runnerDeck.id,
          side: "runner",
          cards: runnerDeck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      const before = hashState(state);
      const decision = chooseAiAction(input);
      expect(hashState(state)).toBe(before);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action).toBeDefined();
      expect(action.type).toBe(expected);
      expect(action.source).toBe(f.source);
      const plan = decision.decisionDebug!.planFirstDecision!;
      expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
      expect(plan.selectedStep?.planInstanceId).toBe(
        plan.selectedPlan?.instanceId,
      );
      expect(plan.route).toMatchObject({
        actionId: decision.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: plan.selectedStep!.planInstanceId,
        stepId: plan.selectedStep!.stepId,
      });
      state = apply(state, action, decision.selectedChoices);
    }
    expect(
      state.run?.brokenSubroutineIndexes.slice().sort((a, b) => a - b),
    ).toEqual(indexes);
    expect(state.runner.credits).toBe(f.state.runner.credits - credits);
    assertReplay(f.beforeRun, state);
  },
);

it.each(["off_type", "fully_broken", "unbreakable"] as const)(
  "does not spend credits on an unhelpful legal pump: %s",
  (condition) => {
    const f = fixture(condition === "off_type" ? 449 : 613);
    if (condition === "fully_broken")
      f.state = apply(
        f.state,
        getLegalActions(f.state, "runner").find(
          (a) => a.type === "pump_breaker",
        )!,
      );
    let state =
      condition === "fully_broken"
        ? apply(
            f.state,
            getLegalActions(f.state, "runner").find(
              (a) =>
                a.type === "break_subroutine" &&
                a.subroutineIndexes?.length === 2,
            )!,
          )
        : f.state;
    if (condition === "unbreakable") state.run!.noBreakSubroutinesActive = true;
    const before = structuredClone(state);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    expect(input.legalActions.some((a) => a.type === "pump_breaker")).toBe(
      true,
    );
    const hash = hashState(state);
    const decision = chooseAiAction(input);
    expect(hashState(state)).toBe(hash);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("continue_run");
    state = apply(state, action, decision.selectedChoices);
    expect(state.runner.credits).toBe(before.runner.credits);
    assertReplay(before, state);
  },
);
