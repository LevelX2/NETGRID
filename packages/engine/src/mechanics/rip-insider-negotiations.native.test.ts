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
import { agendaPoints } from "../game/win-conditions";
import { trashCorpRdTopFacedown } from "../game/hidden-zone/corp-rd-trash";
import {
  installRunnerProgramCopyForTest,
  scoreRunnerAgendaForTest,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  chooseExchangeValue,
  insiderNegotiations,
  playRunnerNegotiation,
  runnerNegotiationFixture,
} from "../../../../tests/cards/negotiated-exchange/fixture";

const setRdLength = (
  f: ReturnType<typeof runnerNegotiationFixture>,
  count: number,
) => {
  trashCorpRdTopFacedown(f.start, f.start.corp.rd.length - count, "system");
  return f.start.corp.rd.slice(0, 6);
};

it.each([0, 3])(
  "respects the Runner trash prohibition with %i cards left in R&D",
  (count) => {
    const f = runnerNegotiationFixture(insiderNegotiations, [1040]);
    const agenda = scoreRunnerAgendaForTest(f.start, 588);
    installRunnerProgramCopyForTest(f.start, 1040);
    setRdLength(f, count);
    const offer = chooseExchangeValue(playRunnerNegotiation(f), 1);
    expect(offer.pendingChoice?.options.map((o) => o.value)).toEqual(
      count ? ["decline"] : ["accept", "decline"],
    );
    const done = chooseExchangeValue(offer, count ? "decline" : "accept");
    expect(done.corp.rd).toEqual(f.start.corp.rd);
    expect(done.cardInstances[agenda]?.agendaPointsSpent ?? 0).toBe(
      count ? 0 : 1,
    );
    expect(agendaPoints(done, "corp")).toBe(count ? 0 : 1);
  },
);

it.each([3, 6, 9])(
  "uses only scored points and trashes up to six face-down cards from an R&D of %i",
  (length) => {
    const f = runnerNegotiationFixture(insiderNegotiations);
    const target = scoreRunnerAgendaForTest(f.start, 588);
    const physical = agendaPoints(f.start, "runner");
    f.start.runnerBonusAgendaPoints = 1;
    const ids = setRdLength(f, length);
    const started = playRunnerNegotiation(f);
    expect(started.runner.clicks).toBe(f.start.runner.clicks);
    expect(started.pendingChoice?.options.map((entry) => entry.value)).toEqual(
      Array.from({ length: physical + 1 }, (_, x) => x),
    );
    const offer = chooseExchangeValue(started, 1);
    expect(offer.activeSide).toBe("corp");
    expect(agendaPoints(offer, "runner")).toBe(physical + 1);
    expect(
      offer.pendingChoice?.negotiatedExchange?.scoredPointShares,
    ).toMatchObject([{ sourceId: target, paid: 1 }]);
    for (const view of [
      getPlayerView(offer, "corp"),
      buildMatchPlayerOffer(getPlayerView(offer, "corp")),
    ])
      expect(JSON.stringify(view.pendingChoice)).not.toContain(
        "scoredPointShares",
      );
    const declined = chooseExchangeValue(offer, "decline");
    expect(declined.corp.rd).toEqual(offer.corp.rd);
    expect(declined.runner.clicks).toBe(f.start.runner.clicks);
    expect(declined.runnerBonusAgendaPoints).toBe(1);
    expect(agendaPoints(declined, "runner")).toBe(physical + 1);
    const accepted = chooseExchangeValue(offer, "accept");
    expect(agendaPoints(accepted, "runner")).toBe(physical);
    expect(accepted.runnerBonusAgendaPoints).toBe(1);
    expect(accepted.cardInstances[target]?.agendaPointsSpent).toBe(1);
    expect(agendaPoints(accepted, "corp")).toBe(1);
    expect(accepted.corp.rd).toHaveLength(Math.max(0, length - 6));
    expect(accepted.corp.archives.slice(-ids.length)).toEqual(ids);
    for (const id of ids)
      expect(accepted.cardInstances[id]).toMatchObject({
        faceup: false,
        zone: { side: "corp", zone: "archives" },
      });
    const result = getPlayerView(accepted, "runner").publicEvents.at(
      -1,
    )?.publicPayload;
    expect(result?.resolvedEffects).toContainEqual(
      expect.objectContaining({
        negotiationUnit: "scored_point",
        negotiationFacedownTrashCount: ids.length,
        amount: 1,
      }),
    );
    expect(result?.publicRevealDefinitionIds).toBeUndefined();
    for (const side of ["corp", "runner"] as const) {
      const publicResult = getPlayerView(accepted, side).publicEvents.at(-1)?.publicPayload;
      for (const id of ids) expect(JSON.stringify(publicResult)).not.toContain(id);
    }
    expect(accepted.randomCounter).toBe(f.start.randomCounter);
    expect(validateGameState(accepted).ok).toBe(true);
    expect(
      replayEvents(f.start, accepted.eventLog.slice(f.start.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(accepted));
  },
);

it("settles the hidden trash before the Corp wins on the transferred agenda point", () => {
  const f = runnerNegotiationFixture(insiderNegotiations);
  scoreRunnerAgendaForTest(f.start, 588);
  f.start.corpBonusAgendaPoints = f.start.agendaPointsToWin - 1;
  setRdLength(f, 4);
  const offer = chooseExchangeValue(playRunnerNegotiation(f), 1);
  expect(offer.winner ?? null).toBeNull();
  const accepted = chooseExchangeValue(offer, "accept");
  expect(accepted.corp.rd).toEqual([]);
  expect(accepted.winner).toBe("corp");
  expect(accepted.gameEndReason).toBe("agenda_points");
  expect(accepted.pendingChoice).toBeUndefined();
});

it("allows a zero offer but never substitutes lost scored funding with received bonus points", () => {
  const f = runnerNegotiationFixture(insiderNegotiations);
  f.start.runnerBonusAgendaPoints = 2;
  const target = scoreRunnerAgendaForTest(f.start, 588);
  const started = playRunnerNegotiation(f);
  const offer = chooseExchangeValue(started, 1);
  const action = getLegalActions(offer, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  offer.cardInstances[target]!.agendaPointsSpent =
    agendaPoints(offer, "runner") - 2;
  expect(
    applyAction(offer, {
      matchId: offer.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: offer.stateVersion,
      selectedChoices: {
        choiceId: offer.pendingChoice!.choiceId,
        selectedOptionIds: ["accept"],
      },
    }).ok,
  ).toBe(false);
  const zero = chooseExchangeValue(chooseExchangeValue(started, 0), "accept");
  expect(zero.runnerBonusAgendaPoints).toBe(2);
  expect(agendaPoints(zero, "corp")).toBe(0);
  expect(zero.corp.rd.length).toBe(started.corp.rd.length - 6);
});
