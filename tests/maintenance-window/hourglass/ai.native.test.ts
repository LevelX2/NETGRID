import { afterEach, expect, it } from "vitest";
import { getPlayerView, hashState } from "../../../packages/engine/src/index";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { fixture, corpDeck, openModes, apply, assertReplay } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each([
  { clicks: 0, innerIce: false, mode: "maintenance" },
  { clicks: 3, innerIce: false, mode: "maintenance" },
  { clicks: 3, innerIce: true, mode: "normal" },
])(
  "native Defense chooses $mode with $clicks actions and inner stop $innerIce",
  ({ clicks, innerIce, mode }) => {
    const f = fixture(clicks, { innerIce });
    const state = openModes(f.state);
    const hash = hashState(state);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    expect(hashState(state)).toBe(hash);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(decision.selectedChoices).toMatchObject({
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [mode],
    });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan.selectedStep?.planInstanceId).toBe(
      plan.selectedPlan?.instanceId,
    );
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const after = apply(state, action, decision.selectedChoices);
    expect(!!after.run).toBe(mode === "normal");
    expect(after.cardInstances[f.source]!.maintenance === true).toBe(
      mode === "maintenance",
    );
    expect(after.runner.clicks).toBe(Math.max(0, clicks - 1));
    expect(after.runner.credits).toBe(
      state.runner.credits - (mode === "normal" ? 2 : 0),
    );
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
    assertReplay(f.before, after);
  },
);

it("the native Runner handles the single modal stop with the existing run-window owner", () => {
  const f = fixture(2, { breaker: true });
  let state = f.state;
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances).filter(
    (c) => c.owner === "runner",
  ))
    counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  for (const expected of ["pump_breaker", "break_subroutine"]) {
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "hourglass-runner",
        side: "runner",
        cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe(expected);
    state = apply(state, action, decision.selectedChoices);
  }
  expect(state.run?.brokenSubroutineIndexes).toEqual([0]);
  assertReplay(f.before, state);
});
