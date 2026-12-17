import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  choose,
  opened,
  offer,
  runnerDeck,
} from "./fixture";

it("natively chooses exactly five different Forts with an exact replayable receipt", () => {
  const f = opened();
  const input = buildAiDecisionInput(f.opened, "runner", {
    difficulty: "hard",
    decisionId: "cm-r035-native",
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
  const pick = ai.selectedChoices?.selectedOptionIds ?? [];
  expect(pick).toHaveLength(5);
  const options = getPlayerView(f.opened, "runner").pendingChoice!.options;
  expect(
    new Set(
      pick.map(
        (id) => options.find((o) => o.id === id)?.metadata?.targetServerId,
      ),
    ).size,
  ).toBe(5);
  const state = apply(
    f.opened,
    offer(f.opened, "runner", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  expect(
    getPlayerView(state, "runner").publicEvents.at(-1)?.publicPayload
      .scopedFortExposureCount,
  ).toBe(5);
  assertReplay(f.state, state);
  assertReplay(f.state, choose(f.opened, []));
});
