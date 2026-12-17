import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  corpDeck,
  offer,
  perpetual,
  resolve,
  start,
} from "./fixture";

it("chooses the true paid agenda advancement in the private Corp offer and the alternate decline leaves it unchanged", () => {
  const f = perpetual();
  const opened = start(f.s);
  const input = buildAiDecisionInput(opened, "corp", {
    difficulty: "hard",
    decisionId: "cm-c030-native-payment",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const ai = chooseAiAction(input);
  const action = input.legalActions.find((a) => a.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(action?.type).toBe("resolve_choice");
  expect(ai.selectedChoices?.selectedOptionIds).toEqual([f.target]);
  const paid = apply(
    opened,
    offer(opened, "corp", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  const declined = resolve(opened, "decline");
  expect(paid.cardInstances[f.target]!.advancementCounters).toBe(1);
  expect(declined.cardInstances[f.target]!.advancementCounters).toBe(0);
  expect(declined.corp.credits - paid.corp.credits).toBe(1);
  assertReplay(f.s, paid);
  assertReplay(f.s, declined);
});
