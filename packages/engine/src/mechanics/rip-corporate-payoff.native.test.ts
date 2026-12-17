import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  applyMatchActionOffer,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { moveCorpCardToArchivesFaceup } from "../game/state/zone-mutation";
import {
  chooseExchangeValue,
  payoffFixture,
  playPayoff,
} from "../../../../tests/cards/negotiated-exchange/fixture";

it.each([0, 4, 6])(
  "locks %i of the Corp's credits and removes only the named card on acceptance",
  (amount) => {
    const f = payoffFixture();
    const paid = playPayoff(f);
    expect(paid.corp.clicks).toBe(f.start.corp.clicks);
    expect(paid.corp.credits).toBe(6);
    expect(paid.pendingChoice?.options.map((o) => o.value)).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
    const targeting = chooseExchangeValue(paid, amount);
    expect(
      targeting.pendingChoice?.options.some((o) => o.value === f.agenda),
    ).toBe(false);
    const offer = chooseExchangeValue(targeting, f.ownUnrezzed);
    expect(offer.corp.credits).toBe(6);
    expect(offer.runner.credits).toBe(2);
    expect(offer.activeSide).toBe("runner");
    const runner = getPlayerView(offer, "runner");
    const numbered = buildMatchPlayerOffer(runner);
    for (const view of [runner, numbered]) {
      expect(
        view.pendingChoice?.options.map((o) => o.metadata?.amount),
      ).toEqual([amount, amount]);
      expect(JSON.stringify(view.pendingChoice)).not.toContain(f.ownUnrezzed);
      expect(JSON.stringify(view.pendingChoice)).not.toContain("635");
    }
    expect(getPlayerView(targeting, "runner").pendingChoice).toBeUndefined();
    expect(
      runner.publicEvents.at(-1)?.publicPayload.resolvedEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "negotiated_exchange",
        negotiationStage: "offered",
        amount,
      }),
    );
    const outcome = chooseExchangeValue(offer, "accept");
    expect(outcome.corp.credits).toBe(6 - amount);
    expect(outcome.runner.credits).toBe(2 + amount);
    expect(outcome.specialZones?.removedFromGame).toEqual([f.ownUnrezzed]);
    expect(outcome.cardInstances[f.ownUnrezzed]?.faceup).toBe(true);
    expect(outcome.cardInstances[f.alternate]).toEqual(
      offer.cardInstances[f.alternate],
    );
    expect(outcome.activeSide).toBe("corp");
    expect(validateGameState(outcome).ok).toBe(true);
    for (const side of ["corp", "runner"] as const) {
      expect(
        getPlayerView(outcome, side).publicEvents.at(-1)?.publicPayload
          .resolvedEffects,
      ).toContainEqual(
        expect.objectContaining({
          kind: "negotiated_exchange",
          negotiationStage: "accepted",
          amount,
          targetCardDefinitionId: 635,
          negotiationPayerCreditsAfter: 6 - amount,
          negotiationPayeeCreditsAfter: 2 + amount,
        }),
      );
    }
    expect(
      replayEvents(f.start, outcome.eventLog.slice(f.start.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(outcome));
  },
);

it("preserves the gained action on decline and refuses stale or forged responses", () => {
  const f = payoffFixture();
  const paid = playPayoff(f);
  const targets = chooseExchangeValue(paid, 3);
  const offer = chooseExchangeValue(targets, f.hardware);
  const current = getLegalActions(offer, "runner").find(
    (a) => a.type === "resolve_choice",
  )!;
  const action = {
    matchId: offer.matchId,
    side: "runner" as const,
    actionId: current.actionId,
    clientKnownStateVersion: offer.stateVersion,
    selectedChoices: {
      choiceId: offer.pendingChoice!.choiceId,
      selectedOptionIds: ["accept"],
    },
  };
  expect(
    applyAction(offer, {
      ...action,
      clientKnownStateVersion: targets.stateVersion,
    }).ok,
  ).toBe(false);
  expect(
    applyAction(offer, {
      ...action,
      selectedChoices: {
        ...action.selectedChoices,
        selectedOptionIds: ["accept", "accept"],
      },
    }).ok,
  ).toBe(false);
  const declined = chooseExchangeValue(offer, "decline");
  expect(declined.corp.clicks).toBe(f.start.corp.clicks);
  expect(declined.corp.credits).toBe(6);
  expect(declined.runner.credits).toBe(2);
  expect(declined.runner.rig.hardware).toContain(f.hardware);
  expect(applyAction(declined, action).ok).toBe(false);
});

it("reconnects through numbered offers and revalidates the frozen terms on submission", () => {
  const f = payoffFixture();
  const offer = chooseExchangeValue(
    chooseExchangeValue(playPayoff(f), 4),
    f.ownUnrezzed,
  );
  const reconnect = buildMatchPlayerOffer(getPlayerView(offer, "runner"));
  const choice = reconnect.pendingChoice!;
  const action = reconnect.legalActions.find(
    (a) => a.type === "resolve_choice",
  )!;
  const accept = choice.options.find((item) => item.value === "accept")!;
  const request = {
    matchId: offer.matchId,
    side: "runner" as const,
    actionId: action.actionId,
    clientKnownStateVersion: offer.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: "payoff-after-reconnect",
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [accept.id],
    },
  };
  const wontPay = structuredClone(offer);
  wontPay.corp.credits = 3;
  expect(applyMatchActionOffer(wontPay, request).ok).toBe(false);
  const moved = structuredClone(offer);
  moveCorpCardToArchivesFaceup(moved, f.ownUnrezzed);
  expect(applyMatchActionOffer(moved, request).ok).toBe(false);
  const accepted = applyMatchActionOffer(offer, request);
  expect(accepted.ok).toBe(true);
  if (!accepted.ok) throw Error(accepted.error.message);
  expect(accepted.state.specialZones?.removedFromGame).toEqual([f.ownUnrezzed]);
  expect(accepted.state.corp.credits).toBe(2);
  expect(accepted.state.runner.credits).toBe(6);
  expect(applyMatchActionOffer(accepted.state, request).ok).toBe(false);
});
