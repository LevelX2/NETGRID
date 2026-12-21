import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  enter,
  turnstile,
  offer,
  runnerDeck,
} from "./fixture";

it("Runner's native AI uses the cheapest eligible breaker and the same-state unbroken alternative ends the run", () => {
  const f = turnstile();
  const s = enter(f.s, f.ice);
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    decisionId: "cm-c022-native-three-breakers",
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
  const a = input.legalActions.find((a) => a.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(a?.type).toBe("break_subroutine");
  expect(a?.source).toBe(f.breakers.code_gate);
  const broken = apply(
    s,
    offer(s, "runner", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  expect(broken.run?.brokenSubroutineIndexes).toEqual([0]);
  const ended = apply(
    s,
    offer(s, "runner", (a) => a.type === "continue_run"),
  );
  expect(ended.run).toBeUndefined();
  expect(ended.runner.credits).toBe(s.runner.credits);
  assertReplay(s, broken);
  assertReplay(s, ended);
});
