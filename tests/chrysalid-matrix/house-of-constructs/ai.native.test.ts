import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  avoidBid,
  avoided,
  pick,
  runnerDeck,
  settle,
} from "./fixture";

it("binds the native AI decision to the actual roll offer, not to a guessed numeric factor", () => {
  const f = avoided();
  const input = buildAiDecisionInput(f.offered, "runner", {
    difficulty: "hard",
    decisionId: "cm-r026-live-native",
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
  expect(ai.selectedChoices?.selectedOptionIds).toEqual([
    `trace_base_link_roll_${f.source}`,
  ]);
  const offer = input.legalActions.find((a) => a.actionId === ai.actionId)!;
  const rolled = apply(f.offered, offer, ai.selectedChoices);
  expect(rolled.trace?.baseLinkValue).toBe(f.rolled.trace?.baseLinkValue);
  expect(settle(rolled, avoidBid(rolled)).runner.credits).toBe(
    rolled.runner.credits - avoidBid(rolled) + 1,
  );
  const pass = pick(f.offered, "runner", ["pass"]);
  expect(pass.randomCounter).toBe(f.offered.randomCounter);
  assertReplay(f.state, rolled);
  assertReplay(f.state, pass);
});
