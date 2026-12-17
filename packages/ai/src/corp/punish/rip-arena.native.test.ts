import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { approachArena, arena, arenaFixture } from "../../../../../tests/cards/arena/fixture";
import { addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

function execute(state: GameState, actionId: string, selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"]) {
  const submitted = applyAction(state, {
    matchId: state.matchId, side: "corp", actionId, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "arena-native-" + state.stateVersion + "-" + actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  expect(replayEvents(state, submitted.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(submitted.state));
  return submitted.state;
}

it("rezzes Arena to defend the known Corp agenda without reading the unrevealed R&D top", () => {
  const f = arenaFixture("ice", false);
  const agenda = addRezzedCorpRootForTest(f.state, 8, "r1", "arena-ai-agenda");
  Object.assign(f.state.cardInstances[agenda]!, { rezzed: false, faceup: false, advancementCounters: 2 });
  const state = approachArena(f.state);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp", deckSnapshotId: "arena-native-rez",
      cards: [...DEMO_DECKS.demo_corp_001.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: arena, quantity: 1 }],
    },
  });
  const result = chooseAiAction(input);
  const choices = getLegalActions(state, "corp");
  const actual = choices.find((a) => a.actionId === result.actionId);
  expect(actual).toMatchObject({ type: "rez_ice", source: f.source });
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(JSON.stringify(actual)).not.toContain(f.top);
  const after = execute(state, actual!.actionId, result.selectedChoices);
  expect(after.corp.credits).toBe(state.corp.credits - 4);
  expect(after.run?.encounteredIceId).toBe(f.top);
  const pass = choices.find((a) => a.type === "decline_rez")!;
  const declined = execute(state, pass.actionId);
  expect(declined.corp.rd[0]).toBe(f.top);
  expect(declined.cardInstances[f.top]?.faceup).toBe(false);
  expect(declined.corp.credits).toBe(state.corp.credits);
});
