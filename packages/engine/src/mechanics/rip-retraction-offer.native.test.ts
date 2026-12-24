import { expect, it } from "vitest";
import {
  applyAction,
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  chooseExchangeValue,
  payoffFixture,
  playPayoff,
  playRunnerNegotiation,
  retractionOffer,
  runnerNegotiationFixture,
} from "../../../../tests/cards/negotiated-exchange/fixture";

it.each([0, 2, 6])(
  "fixes %i Corp credits and exactly one Bad Publicity point with no settlement on decline",
  (price) => {
    const f = runnerNegotiationFixture(retractionOffer);
    f.start.corp.badPublicity = 3;
    const amount = playRunnerNegotiation(f);
    expect(amount.runner.clicks).toBe(f.start.runner.clicks);
    expect(amount.pendingChoice?.options.map((entry) => entry.value)).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
    const offer = chooseExchangeValue(amount, price);
    expect(offer.activeSide).toBe("corp");
    expect(offer.pendingChoice?.negotiatedExchange).toMatchObject({
      stage: "response",
      amount: price,
      badPublicityBefore: 3,
    });
    expect(offer.corp.badPublicity).toBe(3);
    expect(offer.corp.credits).toBe(amount.corp.credits);
    expect(offer.runner.credits).toBe(amount.runner.credits);
    const declined = chooseExchangeValue(offer, "decline");
    expect(declined).toMatchObject({
      corp: { credits: 6, badPublicity: 3 },
      runner: { credits: 2, clicks: f.start.runner.clicks },
    });
    const accepted = chooseExchangeValue(offer, "accept");
    expect(accepted).toMatchObject({
      activeSide: "runner",
      corp: { credits: 6 - price, badPublicity: 2 },
      runner: { credits: 2 + price, clicks: f.start.runner.clicks },
    });
    expect(validateGameState(accepted).ok).toBe(true);
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(accepted, side);
      expect(
        view.publicEvents.at(-1)?.publicPayload.resolvedEffects,
      ).toContainEqual(
        expect.objectContaining({
          negotiationStage: "accepted",
          amount: price,
          negotiationUnit: "publicity",
          negotiationRemovedBadPublicity: 1,
          corpBadPublicityAfter: 2,
        }),
      );
    }
    expect(
      replayEvents(f.start, accepted.eventLog.slice(f.start.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(accepted));
  },
);

it("retains the gained click with zero Bad Publicity and rejects stale balances, points and repeated replies", () => {
  const f = runnerNegotiationFixture(retractionOffer);
  const noOffer = playRunnerNegotiation(f);
  expect(noOffer.runner.clicks).toBe(f.start.runner.clicks);
  expect(noOffer.pendingChoice).toBeUndefined();
  f.start.corp.badPublicity = 2;
  const pending = chooseExchangeValue(playRunnerNegotiation(f), 4);
  const offer = buildMatchPlayerOffer(getPlayerView(pending, "corp"));
  const c = offer.pendingChoice!;
  const a = offer.legalActions.find((item) => item.type === "resolve_choice")!;
  const respond = {
    matchId: pending.matchId,
    side: "corp" as const,
    actionId: a.actionId,
    clientKnownStateVersion: pending.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: "retraction-after-reconnect",
    selectedChoices: {
      choiceId: c.choiceId,
      selectedOptionIds: [
        c.options.find((item) => item.value === "accept")!.id,
      ],
    },
  };
  const altered = structuredClone(pending);
  altered.corp.badPublicity = 1;
  expect(applyMatchActionOffer(altered, respond).ok).toBe(false);
  altered.corp.badPublicity = 2;
  altered.corp.credits = 3;
  expect(applyMatchActionOffer(altered, respond).ok).toBe(false);
  const accepted = applyMatchActionOffer(pending, respond);
  if (!accepted.ok) throw Error(accepted.error.message);
  expect(accepted.state.corp.badPublicity).toBe(1);
  expect(applyMatchActionOffer(accepted.state, respond).ok).toBe(false);
});

it("plays a Corp offer then a Runner offer on their own turns in the same game", () => {
  const f = payoffFixture(undefined, retractionOffer);
  f.start.corp.badPublicity = 3;
  f.start.corp.maxHandSize = f.start.corp.hq.length + 1;
  const corpTerms = chooseExchangeValue(
    chooseExchangeValue(playPayoff(f), 1),
    f.ownUnrezzed,
  );
  expect(corpTerms.activeSide).toBe("runner");
  const paidByCorp = chooseExchangeValue(corpTerms, "accept");
  expect(paidByCorp.corp.credits).toBe(5);
  expect(paidByCorp.runner.credits).toBe(3);
  const runnerStart = toRunnerTurnFromCorpMain(paidByCorp);
  const source = moveRunnerCardCopyToGrip(runnerStart, retractionOffer);
  const origin = getLegalActions(runnerStart, "runner").find(
    (item) => item.type === "play_event" && item.source === source,
  )!;
  const played = applyAction(runnerStart, {
    matchId: runnerStart.matchId,
    side: "runner",
    actionId: origin.actionId,
    clientKnownStateVersion: runnerStart.stateVersion,
  });
  if (!played.ok) throw Error(played.error.message);
  const runnerTerms = chooseExchangeValue(played.state, 2);
  expect(runnerTerms.activeSide).toBe("corp");
  const next = chooseExchangeValue(runnerTerms, "accept");
  expect(next.corp.badPublicity).toBe(2);
  expect(next.corp.credits).toBe(3);
  expect(next.runner.credits).toBe(5);
  expect(next.specialZones?.removedFromGame).toEqual([f.ownUnrezzed]);
});
