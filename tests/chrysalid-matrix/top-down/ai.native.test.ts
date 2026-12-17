import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import type { GameState } from "../../../packages/shared/src/index";
import {
  apply,
  assertReplay,
  choose,
  corpDeck,
  offer,
  play,
  topDown,
} from "./fixture";
function native(s: GameState, stage: string) {
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    decisionId: `cm-c032-${stage}`,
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
  const a = input.legalActions.find((a) => a.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(a?.type).toBe("resolve_choice");
  return {
    ai,
    after: apply(
      s,
      offer(s, "corp", (a) => a.actionId === ai.actionId),
      ai.selectedChoices,
    ),
  };
}
it("takes the genuine native pair and picks a payable rez while a genuine decline preserves the same swap", () => {
  const f = topDown();
  const opened = play(f.s, f.operation);
  const swap = native(opened, "pair");
  expect(swap.ai.selectedChoices?.selectedOptionIds?.slice().sort()).toEqual(
    [f.a, f.b!].sort(),
  );
  expect(swap.after.corp.servers.find((s) => s.id === "hq")?.ice).toEqual([
    f.b,
  ]);
  const decision = native(swap.after, "rez");
  expect(decision.after.cardInstances[f.a]?.rezzed).toBe(true);
  expect(decision.after.corp.credits).toBe(swap.after.corp.credits - 1);
  const decline = choose(swap.after, ["done"]);
  expect(decline.cardInstances[f.a]?.rezzed).toBe(false);
  expect(decline.corp.servers.find((s) => s.id === "hq")?.ice).toEqual([f.b]);
  assertReplay(f.s, decision.after);
  assertReplay(f.s, decline);
});
