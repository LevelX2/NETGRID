import { afterEach, expect, it } from "vitest";
import { applyAction } from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { selectedCorpStartOfTurnOrderChoiceOptionId } from "../../../packages/ai/src/runtime/corp-start-of-turn-order-choice";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  CARD,
  fixture,
  runnerTurn,
  endRunnerTurn,
  corpDeck,
  assertReplay,
} from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each([
  [CARD, CARD],
  [CARD, 637],
])("natively resolves the offered start income order for %j", (...ids) => {
  const f = fixture(ids);
  const before = runnerTurn(f.state);
  const state = endRunnerTurn(before);
  expect(state.pendingChoice?.source).toMatch(/^corp_start.order:/);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: "cycles-for-lease-order",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const unchanged = structuredClone(input);
  const d = chooseAiAction(input);
  expect(input).toEqual(unchanged);
  const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
  const choice = input.playerView.pendingChoice!;
  expect(
    selectedCorpStartOfTurnOrderChoiceOptionId(
      input,
      action,
      { ...choice, stateVersion: choice.stateVersion - 1 },
      choice.options,
    ),
  ).toBeUndefined();
  expect(
    selectedCorpStartOfTurnOrderChoiceOptionId(
      input,
      action,
      choice,
      choice.options.slice(1),
    ),
  ).toBeUndefined();
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(d.decisionDebug?.planFirstDecision?.selectedStep?.planInstanceId).toBe(
    "rules.window_resolution",
  );
  expect(d.selectedChoices?.choiceId).toBe(state.pendingChoice!.choiceId);
  const selectedIds = d.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(selectedIds) || selectedIds.length !== 1)
    throw Error("Expected one native option");
  expect(state.pendingChoice!.options.map((o) => o.id)).toContain(
    selectedIds[0],
  );
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: d.actionId!,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: d.selectedChoices!,
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(result.state.pendingChoice).toBeUndefined();
  expect(result.state.corp.credits).toBe(
    state.corp.credits + (ids[1] === CARD ? 4 : 3),
  );
  assertReplay(before, result.state);
});
