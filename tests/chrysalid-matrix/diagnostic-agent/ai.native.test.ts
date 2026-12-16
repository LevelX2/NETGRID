import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { cardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";
import { apply, assertReplay, choose, runnerDeck, start } from "./fixture";

it("chooses the free actual roll natively and keeps the offered decline as a nonrandom alternative", () => {
  const f = start("cm-r002-native");
  const input = buildAiDecisionInput(f.awaiting, "runner", {
    difficulty: "hard",
    decisionId: "cm-r002-native",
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
  expect(ai.fallbackUsed).toBe(false);
  expect(ai.selectedChoices?.selectedOptionIds).toEqual(["roll"]);
  const option = input.legalActions.find((a) => a.actionId === ai.actionId)!;
  const rolled = apply(f.awaiting, option, ai.selectedChoices);
  expect(cardCounter(rolled, f.source, "bit")).toBeGreaterThan(0);
  const decline = choose(f.awaiting, "decline");
  expect(decline.randomCounter).toBe(f.awaiting.randomCounter);
  assertReplay(f.before, rolled);
  assertReplay(f.before, decline);
});
