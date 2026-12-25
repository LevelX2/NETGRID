import { expect, it } from "vitest";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  breaks,
  choice,
  enter,
  offer,
  rainmaker,
  runnerDeck,
} from "./fixture";

it("chooses the matching visible keyword and a legal off-target choice still cannot break this ICE", () => {
  const f = rainmaker();
  const encounter = enter(f.s, f.ice);
  const input = buildAiDecisionInput(encounter, "runner", {
    difficulty: "hard",
    decisionId: "cm-r006-native-killer",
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
  expect(a?.payload?.runnerAbility).toBe("change_icebreaker_subtype");
  expect(a?.payload?.selectedSubtype).toBe("killer");
  const encounteredRef = publicInstallationOf(encounter, f.ice);
  expect(a?.source).toBe(f.source);
  expect(a?.payload?.targetCardId).toBe(encounteredRef);
  expect(input.playerView.run?.encounteredIce).toMatchObject({ instanceId: encounteredRef, definitionId: 435 });
  const nativeOffer = offer(encounter, "runner", (a) => a.actionId === ai.actionId);
  expect(nativeOffer.payload?.targetCardId).toBe(f.ice);
  const matching = apply(encounter, nativeOffer, ai.selectedChoices);
  expect(breaks(matching, f.source)).toHaveLength(2);
  const alternative = apply(
    encounter,
    choice(encounter, f.source, f.other, "ap"),
  );
  expect(breaks(alternative, f.source)).toHaveLength(0);
  assertReplay(f.s, matching);
  assertReplay(f.s, alternative);
});
