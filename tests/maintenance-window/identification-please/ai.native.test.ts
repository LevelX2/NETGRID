import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedRunnerOptionalRunChoice } from "../../../packages/ai/src/runner/run-window/run-window-optional-choices";
import { successfulRunTagTollSelection } from "../../../packages/ai/src/runner/run-window/successful-run-tag-toll";
import { getLegalActions } from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import { fixture, apply, offer, assertReplay } from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "identification-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
it.each([false, true])(
  "uses a real run owner and executes its bound toll decision (installed shield: %s)",
  (shield) => {
    const f = fixture(12, 1, "rd", shield, true, 373);
    // One executable run route; this scenario verifies continuation, not run strategy.
    f.state.runner.clicks = 1;
    const before = structuredClone(f.state);
    let state = before,
      root: string | undefined,
      executor: string | undefined,
      sawChoice = false;
    for (let n = 0; n < 15 && !state.run?.breach; n++) {
      if (
        getLegalActions(state, "corp").some((a) => a.type === "decline_rez")
      ) {
        state = apply(
          state,
          offer(state, "corp", (a) => a.type === "decline_rez"),
        );
        continue;
      }
      const i = input(state);
      if (!state.run)
        i.legalActions = i.legalActions.filter(
          (a) => a.type === "start_run" && a.payload?.serverId === "rd",
        );
      const d = chooseAiAction(i);
      expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
      const a = i.legalActions.find((a) => a.actionId === d.actionId)!;
      const debug = d.decisionDebug!.planFirstDecision!;
      if (!state.run) {
        expect(a.type).toBe("start_run");
        root = debug.rootPlanInstanceId;
        executor = debug.leafExecutorInstanceId;
      }
      if (state.pendingChoice?.source === "successful_run.tag_toll") {
        sawChoice = true;
        const c = i.playerView.pendingChoice!,
          p = residentPlanPortfolioSnapshot(i)!;
        expect(debug.lane).toBe("engine_window");
        expect(debug.rootPlanInstanceId).toBe(root);
        expect(debug.leafExecutorInstanceId).toBe(executor);
        expect(debug.selectedStep).toEqual({
          planInstanceId: executor,
          stepId: c.choiceId,
        });
        expect(debug.engineWindowAction).toMatchObject({
          actionId: a.actionId,
          actionType: "resolve_choice",
        });
        expect(debug.executionOrigin).toMatchObject({
          rootPlanInstanceId: root,
          leafPlanInstanceId: executor,
          windowId: c.choiceId,
          stateVersion: state.stateVersion,
        });
        expect(p.runnerOptionalRunChoice).toMatchObject({
          actionId: a.actionId,
          choiceId: c.choiceId,
          stateVersion: state.stateVersion,
          rootPlanInstanceId: root,
          executorInstanceId: executor,
        });
        expect(d.selectedChoices?.selectedOptionIds).toEqual([
          shield ? "take_tag" : "pay",
        ]);
        expect(() =>
          selectedRunnerOptionalRunChoice(i, a, c, undefined),
        ).toThrow();
        const stale = structuredClone(i);
        stale.playerView.pendingChoice!.options[0]!.metadata!.creditCost = 9;
        expect(() => successfulRunTagTollSelection(stale, a)).toThrow();
      } else if (state.run && !state.pendingChoice)
        executor = debug.leafExecutorInstanceId;
      state = apply(state, a, d.selectedChoices);
    }
    expect(sawChoice).toBe(true);
    expect(state.run?.breach).toBeDefined();
    expect(state.runner.tags).toBe(0);
    expect(state.runner.credits).toBe(shield ? 12 : 10);
    if (shield)
      expect(
        state.runner.heap.some(
          (id) => state.cardInstances[id]!.definitionId === 373,
        ),
      ).toBe(true);
    assertReplay(before, state);
  },
);
