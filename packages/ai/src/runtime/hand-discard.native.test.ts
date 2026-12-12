import { describe, expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import {
  activateHandDiscard,
  handDiscardFixture,
  HAND_DISCARD_RUNNER_DECK,
  setHandAndStackSize,
} from "../../../engine/src/test-fixtures/hand-discard-fixture";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";

function input(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    decisionId: `hand-discard:${state.stateVersion}`,
    profileId: "hand-discard-native",
    ownDeckSnapshot: {
      deckSnapshotId: "hand-discard-snapshot",
      side: "runner",
      cards: HAND_DISCARD_RUNNER_DECK.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
function decide(state: GameState) {
  const view = input(state);
  const decision = chooseAiAction(view);
  if (!decision.actionId) throw Error("missing native AI action");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(result.ok, JSON.stringify(result.ok ? decision : result.error)).toBe(
    true,
  );
  if (!result.ok) throw Error(result.error.message);
  return { state: result.state, decision, input: view };
}

describe("native hand-development discard", () => {
  it.each([false, true])(
    "chooses and executes the installed head and both choices (Crash %s)",
    (crash) => {
      resetResidentPlanPortfolioMemory();
      let { state, sourceId } = handDiscardFixture(crash);
      setHandAndStackSize(state, 0, 10);
      for (const [server, ice] of [
        ["hq", 442],
        ["rd", 444],
        ["archives", 449],
      ] as const) {
        const id = putCorpIceOnServer(state, server, ice);
        Object.assign(state.cardInstances[id]!, { rezzed: true, faceup: true });
      }
      const credits = state.runner.credits;
      const start = decide(state);
      expect(start.decision.actionId).toBe(
        getLegalActions(state, "runner").find(
          (a) => a.source === sourceId && a.type === "activated_card_ability",
        )?.actionId,
      );
      let pending = start.state;
      if (crash) {
        expect(pending.pendingChoice?.continuation?.family).toBe(
          "runner_hidden_draw_keep_or_top_replacement",
        );
        pending = decide(pending).state;
      }
      expect(pending.pendingChoice?.source).toBe(
        "card_effect.discard_from_grip",
      );
      const end = decide(pending);
      expect(end.decision.reasonCode).toBe(
        "plan_first.runner.develop_board_and_hand",
      );
      expect(end.state.runner.grip).toHaveLength(1);
      expect(end.state.runner.credits).toBe(credits + 1);
      expect(end.state.pendingChoice).toBeUndefined();
    },
  );

  it("keeps immediately usable funding at zero credits in a controlled continuation regardless of option order", () => {
    const selectedDefinitions: number[] = [];
    for (const reverse of [false, true]) {
      resetResidentPlanPortfolioMemory();
      let { state, sourceId } = handDiscardFixture();
      setHandAndStackSize(state, 0, 0);
      state.runner.credits = 0;
      moveRunnerCardToGrip(state, 391);
      moveRunnerCardToGrip(state, 595);
      if (reverse) state.runner.grip.reverse();
      state = activateHandDiscard(state, sourceId);
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      const resolved = decide(state);
      const optionId = (
        resolved.decision.selectedChoices?.selectedOptionIds as string[]
      )[0];
      const id = state.pendingChoice!.options.find((o) => o.id === optionId)!
        .value as string;
      selectedDefinitions.push(state.cardInstances[id]!.definitionId);
      expect(resolved.decision.reasonCode).toBe(
        "plan_first.runner.develop_board_and_hand",
      );
      expect(resolved.state.runner.heap).toContain(id);
      expect(
        residentPlanPortfolioSnapshot(resolved.input)?.executorInstanceId,
      ).toBeDefined();
    }
    expect(selectedDefinitions).toEqual([391, 391]);
  });
});
