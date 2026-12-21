import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { expect, it } from "vitest";
import { ji3, ji3Fixture } from "../../../../../tests/cards/ji3/fixture";
import {
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it("chooses the single shared marker that prevents mandatory deck-out, not an irrelevant fort marker", () => {
  const { state, source } = ji3Fixture({ shortDeck: true });
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "ji3-corp-deck",
      side: "corp",
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: ji3, quantity: 1 }].map(
        ({ id, quantity }) => ({ cardId: id, quantity }),
      ),
    },
  });
  expect(input.playerView.corpMandatoryBaseDrawQuote).toMatchObject({
    baseCount: 3,
    virusDrawCount: 2,
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(chooseAiAction(input).actionId).toBe(decision.actionId);
  const removal = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(removal.source).toBe(source);
  expect(removal.payload).toMatchObject({
    virusCounterType: "skivviss",
    singleVirusCounterMandatoryDrawReduction: 1,
  });
  const alternative = input.legalActions.find(
    (a) =>
      a.source === source && a.payload?.virusCounterType === "socket_archives",
  )!;
  const execute = (actionId: string) => {
    const next = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "ji3-native-" + actionId,
    });
    if (!next.ok) throw Error(next.error.message);
    return next.state;
  };
  const safe = execute(removal.actionId);
  const doomed = execute(alternative.actionId);
  expect(safe.corp.credits).toBe(0);
  expect(doomed.corp.credits).toBe(0);
  expect(
    getPlayerView(safe, "corp").corpMandatoryBaseDrawQuote?.baseCount,
  ).toBe(2);
  expect(
    getPlayerView(doomed, "corp").corpMandatoryBaseDrawQuote?.baseCount,
  ).toBe(3);
  const survives = toCorpTurnFromRunnerMain(toRunnerTurnFromCorpMain(safe));
  const loses = toCorpTurnFromRunnerMain(toRunnerTurnFromCorpMain(doomed));
  expect(survives.winner).toBeNull();
  expect(loses.winner).toBe("runner");
  for (const result of [survives, loses])
    expect(
      replayEvents(state, result.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(result));
});
