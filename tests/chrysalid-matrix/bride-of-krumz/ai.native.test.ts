import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  apply,
  assertReplay,
  corpDeck,
  choose,
  finishTrace,
  reachTrace,
  ready,
} from "./fixture";
import { cardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";

it("makes a native live Corp trace decision with the actual one-bit reserve and accepts zero as a legal alternative", () => {
  const f = ready();
  const live = reachTrace(f.rezzed, f.trace);
  const input = buildAiDecisionInput(live, "corp", {
    difficulty: "hard",
    decisionId: "cm-c012-native-trace",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  expect(
    input.playerView.pendingChoice?.options.some((o) => o.id === "bid_1"),
  ).toBe(true);
  expect(getPlayerView(live, "runner").pendingChoice).toBeUndefined();
  const ai = chooseAiAction(input);
  expect(ai.fallbackUsed).toBe(false);
  const action = input.legalActions.find((a) => a.actionId === ai.actionId)!;
  expect(action.type).toBe("resolve_choice");
  const bidding = apply(live, action, ai.selectedChoices);
  const alternative = finishTrace(choose(live, "corp", ["bid_0"]));
  expect(cardCounter(alternative, f.bride, "bit")).toBe(1);
  assertReplay(f.s, bidding);
  assertReplay(f.s, alternative);
});
