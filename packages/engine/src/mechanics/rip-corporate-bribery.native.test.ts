import { agendaPoints } from "../game/win-conditions";
import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { scoreCorpAgendaForTest } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  bindExchangeTargets,
  chooseExchangeValue,
  corporateBribery,
  payoffFixture,
  playPayoff,
} from "../../../../tests/cards/negotiated-exchange/fixture";

it.each([0, 1, 2])(
  "commits one scored point and exactly %i installed targets before the response",
  (count) => {
    const f = payoffFixture(corporateBribery);
    const agenda = scoreCorpAgendaForTest(f.start, 588);
    expect(f.start.corp.scoreArea).toContain(agenda);
    const targets = [f.ownUnrezzed, f.hardware].slice(0, count);
    const opened = playPayoff(f);
    expect(opened.activeSide).toBe("corp");
    expect(opened.pendingChoice).toMatchObject({
      minSelections: 0,
      maxSelections: 2,
    });
    const offer = bindExchangeTargets(opened, targets);
    expect(offer.cardInstances[agenda]?.agendaPointsSpent ?? 0).toBe(0);
    expect(offer.runnerBonusAgendaPoints ?? 0).toBe(0);
    expect(offer.activeSide).toBe("runner");
    expect(agendaPoints(offer, "corp")).toBe(agendaPoints(f.start, "corp"));
    expect(agendaPoints(offer, "runner")).toBe(agendaPoints(f.start, "runner"));
    for (const view of [
      getPlayerView(offer, "runner"),
      buildMatchPlayerOffer(getPlayerView(offer, "runner")),
    ]) {
      expect(view.pendingChoice?.negotiatedAgendaOffer).toEqual({
        targetCount: count,
        knownTargets:
          count === 2 ? [{ definitionId: 668, controller: "runner" }] : [],
      });
      expect(JSON.stringify(view.pendingChoice)).not.toContain(f.ownUnrezzed);
      expect(JSON.stringify(view.pendingChoice)).not.toContain("635");
      expect(JSON.stringify(view.pendingChoice)).not.toContain("agendaFunding");
    }
    const declined = chooseExchangeValue(offer, "decline");
    expect(declined.cardInstances[agenda]?.agendaPointsSpent ?? 0).toBe(0);
    expect(declined.runnerBonusAgendaPoints ?? 0).toBe(0);
    expect(declined.corp.clicks).toBe(f.start.corp.clicks);
    expect(agendaPoints(declined, "corp")).toBe(agendaPoints(f.start, "corp"));
    expect(agendaPoints(declined, "runner")).toBe(agendaPoints(f.start, "runner"));
    expect(declined.specialZones?.removedFromGame ?? []).toEqual([]);
    const accepted = chooseExchangeValue(offer, "accept");
    expect(accepted.cardInstances[agenda]?.agendaPointsSpent).toBe(1);
    expect(accepted.corp.scoreArea).toContain(agenda);
    expect(accepted.runnerBonusAgendaPoints).toBe(1);
    expect(agendaPoints(accepted, "corp")).toBe(agendaPoints(f.start, "corp") - 1);
    expect(agendaPoints(accepted, "runner")).toBe(agendaPoints(f.start, "runner") + 1);
    expect(accepted.corp.credits).toBe(6);
    expect(accepted.runner.credits).toBe(2);
    expect(accepted.specialZones?.removedFromGame ?? []).toEqual(
      [...targets].sort(),
    );
    expect(validateGameState(accepted).ok).toBe(true);
    for (const side of ["corp", "runner"] as const) {
      const effects = getPlayerView(accepted, side).publicEvents.at(-1)
        ?.publicPayload.resolvedEffects;
      expect(effects).toContainEqual(
        expect.objectContaining({
          kind: "negotiated_exchange",
          negotiationUnit: "agenda_point",
          amount: 1,
          negotiationStage: "accepted",
          negotiationTargetCount: count,
          negotiationExposedDefinitionIds: [635, 668].slice(0, count),
        }),
      );
    }
    expect(
      replayEvents(f.start, accepted.eventLog.slice(f.start.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(accepted));
  },
);

it("settles both exposures before the winning Runner checkpoint; it never wins on the offer", () => {
  const f = payoffFixture(corporateBribery);
  f.start.corpBonusAgendaPoints = 1;
  f.start.runnerBonusAgendaPoints = f.start.agendaPointsToWin - 1;
  const offer = bindExchangeTargets(playPayoff(f), [f.ownUnrezzed, f.hardware]);
  expect(offer.winner ?? null).toBeNull();
  expect(agendaPoints(offer, "runner")).toBe(f.start.agendaPointsToWin - 1);
  const declined = chooseExchangeValue(offer, "decline");
  expect(declined.winner ?? null).toBeNull();
  expect(agendaPoints(declined, "runner")).toBe(f.start.agendaPointsToWin - 1);
  expect(declined.specialZones?.removedFromGame ?? []).toEqual([]);
  const accepted = chooseExchangeValue(offer, "accept");
  expect(accepted).toMatchObject({
    winner: "runner",
    phase: "game_over",
    gameEndReason: "agenda_points",
    runnerBonusAgendaPoints: f.start.agendaPointsToWin,
    corpBonusAgendaPoints: 0,
  });
  expect(accepted.specialZones?.removedFromGame).toEqual(
    [f.ownUnrezzed, f.hardware].sort(),
  );
  expect(accepted.pendingChoice).toBeUndefined();
});

it("has no deal without a point and neither switches to another payment source nor takes credits", () => {
  const f = payoffFixture(corporateBribery);
  const unavailable = playPayoff(f);
  expect(unavailable.pendingChoice).toBeUndefined();
  expect(unavailable.corp.clicks).toBe(f.start.corp.clicks);
  scoreCorpAgendaForTest(f.start, 588);
  f.start.corpBonusAgendaPoints = 1;
  const offer = bindExchangeTargets(playPayoff(f), []);
  const action = getLegalActions(offer, "runner").find(
    (item) => item.type === "resolve_choice",
  )!;
  offer.corpBonusAgendaPoints = 0;
  expect(
    applyAction(offer, {
      matchId: offer.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: offer.stateVersion,
      selectedChoices: {
        choiceId: offer.pendingChoice!.choiceId,
        selectedOptionIds: ["accept"],
      },
    }).ok,
  ).toBe(false);
  expect(offer.corp.credits).toBe(6);
  expect(offer.runnerBonusAgendaPoints).toBeUndefined();
});
