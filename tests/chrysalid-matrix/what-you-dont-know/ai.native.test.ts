import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  choose,
  exposure,
  offer,
  runnerDeck,
} from "./fixture";
it("natively chooses the one Fort with two unknown ICE and has a legal empty-Fort alternative", () => {
  const f = exposure();
  const input = buildAiDecisionInput(f.opened, "runner", {
    difficulty: "hard",
    decisionId: "cm-r034-native-fort",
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
  expect(ai.selectedChoices?.selectedOptionIds).toEqual(["fort_r1"]);
  const selected = apply(
    f.opened,
    offer(f.opened, "runner", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  const empty = choose(f.opened, "runner", "fort_archives");
  expect(
    getPlayerView(selected, "runner").publicEvents.at(-1)?.publicPayload
      .publicRevealDefinitionIds,
  ).toBe("449,435");
  expect(
    getPlayerView(empty, "runner").publicEvents.at(-1)?.publicPayload
      .scopedFortExposureCount,
  ).toBe(0);
  assertReplay(f.s, selected);
  assertReplay(f.s, empty);
});
