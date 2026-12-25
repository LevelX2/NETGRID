import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { selectedChoiceIds } from "../../../../engine/src/game/choices/choice-validation";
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
  expect(state.pendingChoice?.sourceCardInstanceId).toBe(f.source);
  const ids = selectedChoiceIds(selectedChoices);
  expect(ids).toHaveLength(1);
  const option = state.pendingChoice!.options.find((o) => o.id === ids[0])!;
  if (typeof option?.value !== "string") throw Error("No bound native ICE choice");
  const targetId = option.value;
  expect([f.trace, f.traceTwin, f.wall]).toContain(targetId);
  const selected = state.cardInstances[targetId]!;
  expect(selected.rezzed).toBe(true);
  const expectedCost = Math.floor(printedRez(selected.definitionId) / 2);
  expect(option.metadata?.creditCost).toBe(expectedCost);
  const submitted = applyAction(state, {
    matchId: state.matchId, side: "corp", actionId: action.actionId, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "mirrors-native-paid-choice", selectedChoices,
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  const next = submitted.state;
  expect(next.run?.encounterIceProfileCopy).toMatchObject({
    sourceIceId: f.source,
    targetDefinitionId: selected.definitionId,
  });
  expect(next.corp.credits).toBe(state.corp.credits - expectedCost);
  expect(replayEvents(state, next.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(next));
  const declined = applyChoice(state, "corp", "decline");
  expect(declined.corp.credits).toBe(state.corp.credits);
  expect(declined.run?.encounterIceProfileCopy).toBeUndefined();
});
