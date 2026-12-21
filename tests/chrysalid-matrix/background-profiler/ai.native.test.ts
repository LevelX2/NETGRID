import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  abilities,
  apply,
  assertReplay,
  corpDeck,
  profile,
  rez,
} from "./fixture";

it("uses a native legal action without receiving either concealed instance identity", () => {
  const f = profile();
  const s = rez(f.state, f.source);
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    decisionId: "cm-c007-native",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const offered = input.legalActions.filter(
    (a) => a.source === f.source && a.type === "activated_card_ability",
  );
  expect(
    offered.map((a) => a.payload?.hiddenResourceSlotId).filter(Boolean),
  ).toEqual(["s0", "s1"]);
  for (const id of [f.a, f.b]) expect(JSON.stringify(input)).not.toContain(id);
  const selected = chooseAiAction(input);
  expect(selected.fallbackUsed).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === selected.actionId,
  )!;
  expect(action).toBeDefined();
  const after = apply(s, action, selected.selectedChoices);
  assertReplay(f.state, after);
  const expose = abilities(s, f.source).find(
    (a) => a.payload?.hiddenResourceSlotId === "s0",
  )!;
  assertReplay(f.state, apply(s, expose));
});
