import { expect, it } from "vitest";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { apply, approach, assertReplay, offer, taxFixture } from "./fixture";

it("Runner's native AI picks an actual tax-aware access decision and the legal opposite produces the alternate outcome", () => {
  const { s, source } = approach(taxFixture(2, true), "own", 2);
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    decisionId: "cm-c009-native-trash-cost",
    ownDeckSnapshot: {
      deckSnapshotId: DEMO_DECKS.demo_runner_001.id,
      side: "runner",
      cards: [...DEMO_DECKS.demo_runner_001.cards].map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const ai = chooseAiAction(input);
  const action = input.legalActions.find((a) => a.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(["trash_accessed_card", "decline_trash"]).toContain(action?.type);
  const didTrash = action?.type === "trash_accessed_card";
  const selected = apply(
    s,
    offer(s, "runner", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  const alternate = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === (didTrash ? "decline_trash" : "trash_accessed_card"),
    ),
  );
  expect(selected.corp.archives.includes(source)).toBe(didTrash);
  expect(alternate.corp.archives.includes(source)).toBe(!didTrash);
  expect(selected.runner.credits).toBe(didTrash ? 0 : 2);
  expect(alternate.runner.credits).toBe(didTrash ? 2 : 0);
  assertReplay(s, selected);
  assertReplay(s, alternate);
});
