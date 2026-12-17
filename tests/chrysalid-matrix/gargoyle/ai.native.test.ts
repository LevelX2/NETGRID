import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  choose,
  corpDeck,
  gargoyle,
  moves,
  offer,
} from "./fixture";

it("binds the native defense choice to the attacked Fort and compares a real no-move alternative", () => {
  const f = gargoyle();
  const input = buildAiDecisionInput(f.started, "corp", {
    difficulty: "hard",
    decisionId: "cm-c028-native-move",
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
  expect(ai.fallbackUsed).toBe(false);
  expect(ai.selectedChoices?.selectedOptionIds).toEqual([
    moves(f.started)[0]!.id,
  ]);
  const pending = apply(
    f.started,
    offer(f.started, "corp", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  const pass = choose(f.started, "pass");
  expect(pending.run?.approachedIceId).toBe(f.source);
  expect(pass.run?.encounteredIceId ?? pass.run?.approachedIceId).toBe(f.wall);
  expect(pending.corp.credits).toBe(pass.corp.credits - 1);
  assertReplay(f.s, pending);
  assertReplay(f.s, pass);
});
