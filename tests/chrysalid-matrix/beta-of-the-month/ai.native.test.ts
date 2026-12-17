import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import type { GameState } from "../../../packages/shared/src/index";
import {
  apply,
  assertReplay,
  buy,
  club,
  rolledOne,
  runnerDeck,
} from "./fixture";

function decision(s: GameState, id: string) {
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    decisionId: id,
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const ai = chooseAiAction(input);
  const action = input.legalActions.find((a) => a.actionId === ai.actionId)!;
  expect(ai.fallbackUsed).toBe(false);
  expect(action).toBeDefined();
  return { action, ai };
}

it("natively chooses a legal program installation in the paid sequence and a real program after the independent roll", () => {
  const f = club(),
    restricted = buy(f.runner, f.source);
  const first = decision(restricted, "cm-r020-install-native");
  expect(first.action.type).toBe("install_card");
  expect(f.sample).toContain(first.action.source);
  const installed = apply(restricted, first.action, first.ai.selectedChoices);
  expect(installed.runner.rig.programs).toContain(first.action.source);
  assertReplay(f.before, installed);

  const result = rolledOne();
  const returned = decision(result.rolled, "cm-r020-return-native");
  expect(returned.ai.selectedChoices?.selectedOptionIds).toEqual([
    result.sample[0],
  ]);
  const end = apply(
    result.rolled,
    returned.action,
    returned.ai.selectedChoices,
  );
  expect(end.runner.grip).toContain(result.sample[0]);
  assertReplay(result.before, end);
});
