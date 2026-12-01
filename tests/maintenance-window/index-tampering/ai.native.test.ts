import { afterEach, expect, it } from "vitest";
import { getLegalActions } from "../../../packages/engine/src/index";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedRunnerOptionalRunChoice } from "../../../packages/ai/src/runner/run-window/run-window-optional-choices";
import { runnerRdReorderOptions } from "../../../packages/ai/src/runner/run-window/run-window-rd-reorder";
import type { GameState } from "../../../packages/shared/src/index";
import { fixture, play, toAccess, apply, offer, assertReplay } from "./fixture";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";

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
      deckSnapshotId: "index-tampering-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
it.each([false, true])(
  "uses the normal central run route and preserves its root, executor, step and exact private permutation (ICE: %s)",
  (guarded) => {
    const f = fixture();
    if (guarded) {
      const ice = addRezzedCorpIceForTest(
        f.state,
        443,
        "rd",
        "index_unrezzed_guard",
      );
      f.state.cardInstances[ice]!.rezzed = false;
      f.state.cardInstances[ice]!.faceup = false;
    }
    for (const id of f.state.runner.grip.filter((id) => id !== f.id)) {
      f.state.runner.stack.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
    f.state.runner.grip = [f.id];
    f.state.runner.clicks = 1;
    f.state.corp.credits = 0;
    const before = structuredClone(f.state);
    let state = before,
      root: string | undefined,
      executor: string | undefined;
    let sawChoice = false;
    for (let n = 0; n < 10 && (!sawChoice || state.pendingChoice); n++) {
      if (
        getLegalActions(state, "corp").some((a) => a.type === "decline_rez")
      ) {
        state = apply(
          state,
          offer(state, "corp", (a) => a.type === "decline_rez"),
        );
        continue;
      }
      const i = input(state),
        d = chooseAiAction(i);
      expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
      const action = i.legalActions.find((a) => a.actionId === d.actionId)!;
      const debug = d.decisionDebug!.planFirstDecision!;
      if (n === 0) {
        expect(action.type).toBe("play_event");
        expect(action.source).toBe(f.id);
        expect(debug.selectedPlan?.moduleId).toBe("runner.pressure_central");
        root = debug.rootPlanInstanceId;
        executor = debug.leafExecutorInstanceId;
      }
      if (state.pendingChoice) {
        sawChoice = true;
        const c = i.playerView.pendingChoice!,
          p = residentPlanPortfolioSnapshot(i)!;
        expect(debug.rootPlanInstanceId).toBe(root);
        expect(debug.leafExecutorInstanceId).toBe(executor);
        expect(debug.lane).toBe("engine_window");
        expect(debug.selectedStep).toEqual({
          planInstanceId: executor,
          stepId: c.choiceId,
        });
        expect(debug.engineWindowAction).toMatchObject({
          actionId: action.actionId,
          actionType: "resolve_choice",
        });
        expect(debug.executionOrigin).toMatchObject({
          rootPlanInstanceId: root,
          leafPlanInstanceId: executor,
          windowId: c.choiceId,
          stateVersion: state.stateVersion,
        });
        expect(p.runnerOptionalRunChoice).toMatchObject({
          actionId: action.actionId,
          choiceId: c.choiceId,
          stateVersion: state.stateVersion,
          rootPlanInstanceId: root,
          executorInstanceId: executor,
        });
        const ids = d.selectedChoices!.selectedOptionIds;
        expect(Array.isArray(ids)).toBe(true);
        if (!Array.isArray(ids)) throw Error("Ordered option array required");
        expect(new Set(ids)).toEqual(new Set(c.options.map((o) => o.id)));
        expect(c.options.find((o) => o.id === ids[0])?.card?.type).toBe(
          "agenda",
        );
        expect(() =>
          selectedRunnerOptionalRunChoice(i, action, c, undefined),
        ).toThrow();
        const stale = structuredClone(i);
        stale.playerView.pendingChoice!.sourceCardInstanceId = "foreign";
        expect(() =>
          runnerRdReorderOptions(
            stale,
            stale.legalActions.find((a) => a.actionId === action.actionId)!,
          ),
        ).toThrow();
      } else if (state.run) executor = debug.leafExecutorInstanceId;
      state = apply(state, action, d.selectedChoices);
    }
    expect(sawChoice).toBe(true);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.run?.breach?.queue[0]?.cardInstanceId).toBe(state.corp.rd[0]);
    assertReplay(before, state);
  },
);

it("fails closed when the private choice has no initiating run owner", () => {
  const state = toAccess(play(fixture().state));
  expect(() => chooseAiAction(input(state))).toThrow(
    expect.objectContaining({ code: "window_origin_missing" }),
  );
});
