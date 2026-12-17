import { expect, it } from "vitest";
import {
  apply,
  assertReplay,
  offer,
} from "../../../../tests/chrysalid-matrix/lobe-yank/fixture";
import {
  encounter,
  runnerDeck,
} from "../../../../tests/chrysalid-matrix/infinity-jest/fixture";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";

it("spends the exact quoted price to use a real two-break activation; one credit less changes the decision", () => {
  const funded = encounter(1, 3, true);
  const short = encounter(1, 2, true);
  const decide = (f: typeof funded, suffix: string) => {
    const input = buildAiDecisionInput(f.current, "runner", {
      difficulty: "hard",
      decisionId: `cm-r003-${suffix}`,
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
    const action = offer(
      f.current,
      "runner",
      (a) => a.actionId === ai.actionId,
    );
    return { action, after: apply(f.current, action, ai.selectedChoices) };
  };
  const yes = decide(funded, "exact");
  expect(yes.action.type).toBe("break_subroutine");
  expect(yes.action.source).toBe(funded.breaker);
  expect(yes.action.subroutineIndexes).toHaveLength(2);
  expect(yes.after.runner.credits).toBe(0);
  expect(yes.after.run?.brokenSubroutineIndexes).toHaveLength(2);
  const no = decide(short, "short");
  expect(no.action.type).not.toBe("break_subroutine");
  expect(no.after.runner.credits).toBe(2);
  assertReplay(funded.initial, yes.after);
  assertReplay(short.initial, no.after);
});
