import { expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import {
  fixture,
  hunter,
  runnerDeck,
} from "../../../../../tests/maintenance-window/not-my-address/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

it.each([0, 1])(
  "binds a post-receipt choice from the actual tag count and retains the run (prior tags=%s)",
  (prior) => {
    resetResidentPlanPortfolioMemory();
    const f = fixture(1, false, 678);
    f.state.runner.tags = prior;
    const state = hunter(f.state);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "post-run-tag-receipt",
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const result = chooseAiAction(input);
    expect(result.fallbackUsed || result.timeoutUsed).toBe(false);
    expect(
      result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.defense_and_recovery");
    expect(result.selectedChoices?.selectedOptionIds).toEqual([
      prior ? "remove_0" : "remove_1",
    ]);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: result.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: result.selectedChoices!,
    });
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.run?.runId).toBe(state.run?.runId);
    expect(applied.state.runnerTurnFlags?.runnerReceivedTagThisTurn).toBe(true);
  },
);
