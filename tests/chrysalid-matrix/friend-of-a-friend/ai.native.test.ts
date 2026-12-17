import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { apply, assertReplay, deck, play, ready } from "./fixture";

it("chooses and installs an exact private Connection option natively without fallback", () => {
  const f = ready(),
    opened = play(f.s, f.source);
  const input = buildAiDecisionInput(opened, "runner", {
    difficulty: "hard",
    decisionId: "cm-r036-native-contact",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "runner",
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const ai = chooseAiAction(input);
  expect(ai.fallbackUsed).toBe(false);
  const a = input.legalActions.find((c) => c.actionId === ai.actionId)!;
  expect(a.type).toBe("resolve_choice");
  const id = opened.pendingChoice?.options.find(
    (o) => o.id === ai.selectedChoices?.selectedOptionIds[0],
  )?.value;
  expect(typeof id).toBe("string");
  const result = apply(opened, a, ai.selectedChoices);
  expect(result.runner.rig.resources).toContain(id);
  assertReplay(f.s, result);
});
