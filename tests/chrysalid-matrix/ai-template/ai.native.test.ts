import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";
import { deck, encounterFixture, enter } from "./fixture";

it("Runner's native ICE decision uses AI Template with one exact payable resource", () => {
  const f = encounterFixture(true);
  const s = enter(f.initial, f.ice);
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    decisionId: "cm-r001-pay-to-pass-ice",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "runner",
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
  const result = chooseAiAction(input);
  const a = input.legalActions.find(
    (item) => item.actionId === result.actionId,
  );
  expect(result.fallbackUsed).toBe(false);
  expect(a?.source).toBe(f.program);
  const after = apply(s, a!, result.selectedChoices);
  expect(after.specialZones?.removedFromGame).toContain(f.program);
  expect(f.targets.filter((id) => after.runner.heap.includes(id))).toHaveLength(
    1,
  );
  assertReplay(s, after);
});
