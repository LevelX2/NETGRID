import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { apply, assertReplay, runnerDeck, paid, pick } from "./fixture";

it("selects an exact publicly payable removal natively and can replay the zero alternative", () => {
  const f = paid();
  const input = buildAiDecisionInput(f.opened, "runner", {
    difficulty: "hard",
    decisionId: "cm-r032-native-payment",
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
  const action = input.legalActions.find((a) => a.actionId === ai.actionId)!;
  expect(action.type).toBe("resolve_choice");
  const selected = ai.selectedChoices?.selectedOptionIds[0];
  const spent = Number(selected?.replace("amount_", ""));
  expect(spent).toBe(3);
  const actual = apply(f.opened, action, ai.selectedChoices);
  expect(actual.corp.badPublicity).toBe(f.state.corp.badPublicity - spent);
  expect(actual.runner.credits).toBe(f.state.runner.credits + 3 * spent);
  assertReplay(f.state, actual);
  assertReplay(f.state, pick(f.opened, 0));
});
