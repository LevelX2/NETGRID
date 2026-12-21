import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import { mirrors, mirrorsFixture } from "../../../../../tests/cards/house-of-mirrors/fixture";
import { applyChoice } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it("uses the live public copy decision and pays its actual quoted amount", () => {
  const f = mirrorsFixture(true);
  const state = f.offered;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp", deckSnapshotId: "mirrors-native-temporary",
      cards: [...DEMO_DECKS.demo_corp_001.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: mirrors, quantity: 1 }],
    },
  });
  const result = chooseAiAction(input);
  const action = getLegalActions(state, "corp").find((a) => a.actionId === result.actionId)!;
  expect(action.type).toBe("resolve_choice");
  expect(result.fallbackUsed).toBe(false);
  const selectedChoices = result.selectedChoices;
  if (!selectedChoices) throw Error("Native copy choice selection missing");
  const submitted = applyAction(state, {
    matchId: state.matchId, side: "corp", actionId: action.actionId, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "mirrors-native-paid-choice", selectedChoices,
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  const next = submitted.state;
  const target = next.run?.encounterIceProfileCopy?.targetDefinitionId;
  expect([440, 457]).toContain(target);
  const quote = state.pendingChoice?.options.find((o) => o.metadata?.targetDefinitionId === target);
  expect(next.corp.credits).toBe(state.corp.credits - Number(quote?.metadata?.creditCost));
  expect(replayEvents(state, next.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(next));
  const declined = applyChoice(state, "corp", "decline");
  expect(declined.corp.credits).toBe(state.corp.credits);
  expect(declined.run?.encounterIceProfileCopy).toBeUndefined();
});
