import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  continueRun,
  conversions,
  offer,
  puzzle,
  runnerDeck,
} from "./fixture";

it("chooses the native generic break with the bound conversion and a real no-conversion alternative", () => {
  const f = puzzle();
  const input = buildAiDecisionInput(f.encounter, "runner", {
    difficulty: "hard",
    decisionId: "cm-r005-break-data-wall",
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
  expect(a?.source).toBe(f.source);
  const broken = apply(
    f.encounter,
    offer(f.encounter, "runner", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  const passed = continueRun(broken);
  const converted = apply(passed, conversions(passed)[0]!);
  const normal = continueRun(passed);
  expect(normal.runner.heap).not.toContain(f.source);
  expect(converted.runner.heap).toContain(f.source);
  expect(
    normal.cardInstances[f.ice]?.installedIceSubtypeConversions,
  ).toBeUndefined();
  expect(
    converted.cardInstances[f.ice]?.installedIceSubtypeConversions,
  ).toEqual(["wall"]);
  assertReplay(f.s, converted);
  assertReplay(f.s, normal);
});
