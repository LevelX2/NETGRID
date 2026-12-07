import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "../../../packages/ai/src/runtime/match-runtime-memory";
import { runnerTagCreditSelection } from "../../../packages/ai/src/runner/run-window/run-window-tag-credits";
import { fixture, advance, apply, assertReplay, runnerDeck } from "./fixture";

function inputFor(state: ReturnType<typeof fixture>) {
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
  Object.assign(input, buildAiDecisionInputDto(input));
  return input;
}
afterEach(() => {
  resetResidentPlanPortfolioMemory();
  releaseAiMatchRuntime("an-open-tab-native");
});
it.each([true, false])(
  "natively resolves the source-bound exchange with cleanup capacity %s",
  (recoverable) => {
    const before = fixture(2);
    before.runner.clicks = recoverable ? 4 : 1;
    const input = inputFor(before);
    input.legalActions = input.legalActions.filter(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const start = chooseAiAction(input);
    const root = start.decisionDebug!.planFirstDecision!.rootPlanInstanceId;
    let state = advance(
      apply(
        before,
        input.legalActions.find((a) => a.actionId === start.actionId)!,
        start.selectedChoices,
      ),
    );
    const choiceInput = inputFor(state);
    const decision = chooseAiAction(choiceInput);
    const action = choiceInput.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([
      recoverable ? "take_tags" : "decline",
    ]);
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.rootPlanInstanceId).toBe(root);
    expect(debug.lane).toBe("engine_window");
    // The exclusive Engine window continues the selected run route.
    // It has an execution origin and no second, independently selected route.
    expect(debug.route).toBeUndefined();
    expect(start.decisionDebug!.planFirstDecision!.route).toMatchObject({
      planInstanceId: debug.leafExecutorInstanceId,
      actionId: start.actionId,
      stateVersion: before.stateVersion,
    });
    expect(debug.executionOrigin).toMatchObject({
      rootPlanInstanceId: root,
      leafPlanInstanceId: debug.leafExecutorInstanceId,
      windowId: state.pendingChoice!.choiceId,
      stateVersion: state.stateVersion,
    });
    expect(decision.selectedChoices?.choiceId).toBe(
      state.pendingChoice!.choiceId,
    );
    expect(debug.selectedStep).toEqual({
      planInstanceId: debug.leafExecutorInstanceId,
      stepId: state.pendingChoice!.choiceId,
    });
    expect(
      residentPlanPortfolioSnapshot(choiceInput)?.runnerOptionalRunChoice,
    ).toMatchObject({
      actionId: action.actionId,
      stateVersion: state.stateVersion,
      choiceId: state.pendingChoice!.choiceId,
      rootPlanInstanceId: root,
      executorInstanceId: debug.leafExecutorInstanceId,
    });
    const tampered = structuredClone(choiceInput);
    tampered.playerView.pendingChoice!.options[0]!.metadata!.creditAmount = 999;
    expect(() => runnerTagCreditSelection(tampered, action)).toThrow();
    state = apply(state, action, decision.selectedChoices);
    expect(state.runner.tags).toBe(recoverable ? 1 : 0);
    expect(state.runner.credits).toBe(
      before.runner.credits + (recoverable ? 4 : 0),
    );
    expect(state.pendingChoice?.source).toBe("successful_run.tags_for_credits");
    const secondInput = inputFor(state);
    const second = chooseAiAction(secondInput);
    expect(second.selectedChoices?.selectedOptionIds).toEqual([
      recoverable ? "take_tags" : "decline",
    ]);
    expect(second.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      root,
    );
    state = apply(
      state,
      secondInput.legalActions.find((a) => a.actionId === second.actionId)!,
      second.selectedChoices,
    );
    expect(state.runner.tags).toBe(recoverable ? 2 : 0);
    expect(state.runner.credits).toBe(
      before.runner.credits + (recoverable ? 8 : 0),
    );
    expect(state.run?.breach).toBeDefined();
    assertReplay(before, state);
  },
);
