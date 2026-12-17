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
import {
  bindCounterOccurrences,
  chooseExchangeValue,
  playRunnerNegotiation,
  runnerNegotiationFixture,
} from "../../../../tests/cards/negotiated-exchange/fixture";

it("locks three precise virus occurrences across two concealed ICE and pays only on acceptance", () => {
  const f = runnerNegotiationFixture();
  const amount = playRunnerNegotiation(f);
  expect(amount.runner.clicks).toBe(f.start.runner.clicks);
  expect(amount.pendingChoice?.options.map((entry) => entry.value)).toEqual([
    0, 1, 2, 3, 4, 5, 6,
  ]);
  const targets = chooseExchangeValue(amount, 4);
  expect(targets.corp.credits).toBe(6);
  expect(targets.runner.credits).toBe(2);
  expect(targets.pendingChoice).toMatchObject({
    minSelections: 0,
    maxSelections: 3,
  });
  expect(
    targets.pendingChoice?.options.some((entry) =>
      String(entry.value).includes(f.hardware),
    ),
  ).toBe(false);
  const runner = getPlayerView(targets, "runner");
  for (const view of [runner, buildMatchPlayerOffer(runner)]) {
    const dto = JSON.stringify(view.pendingChoice);
    for (const id of [f.ownUnrezzed, f.alternate])
      expect(dto).not.toContain(id);
    expect(dto).not.toContain("635");
  }
  const offer = bindCounterOccurrences(targets, [
    `ice:${f.ownUnrezzed}:bug`,
    `ice:${f.ownUnrezzed}:bug`,
    `ice:${f.alternate}:bug`,
  ]);
  const corp = getPlayerView(offer, "corp");
  expect(corp.pendingChoice?.negotiatedVirusOffer?.price).toBe(4);
  expect(
    corp.pendingChoice?.negotiatedVirusOffer?.counters.map(
      (entry) => entry.type,
    ),
  ).toEqual(["bug", "bug", "bug"]);
  expect(
    JSON.stringify(buildMatchPlayerOffer(corp).pendingChoice),
  ).not.toContain(f.ownUnrezzed);
  expect(offer.cardInstances[f.ownUnrezzed]?.counters?.bug).toBe(2);
  const declined = chooseExchangeValue(offer, "decline");
  expect(declined.runner.clicks).toBe(f.start.runner.clicks);
  expect(declined.corp.credits).toBe(6);
  expect(declined.runner.credits).toBe(2);
  expect(declined.cardInstances[f.ownUnrezzed]?.counters?.bug).toBe(2);
  const accepted = chooseExchangeValue(offer, "accept");
  expect(accepted.corp.credits).toBe(2);
  expect(accepted.runner.credits).toBe(6);
  expect(accepted.cardInstances[f.ownUnrezzed]?.counters?.bug ?? 0).toBe(0);
  expect(accepted.cardInstances[f.alternate]?.counters?.bug).toBe(1);
  expect(accepted.cardInstances[f.ownUnrezzed]?.counters?.virus).toBe(1);
  expect(accepted.cardInstances[f.hardware]?.counters?.virus).toBe(1);
  expect(accepted.purgeableRunnerVirusCounters?.corp?.thought).toBe(2);
  expect(accepted.activeSide).toBe("runner");
  expect(validateGameState(accepted).ok).toBe(true);
  for (const side of ["corp", "runner"] as const) {
    const p = getPlayerView(accepted, side).publicEvents.at(-1)?.publicPayload;
    expect(p?.resolvedEffects).toContainEqual(
      expect.objectContaining({
        negotiationUnit: "virus",
        negotiationStage: "accepted",
        amount: 4,
        negotiationRemovedCounterCount: 3,
      }),
    );
    expect(p?.counterMutations).toHaveLength(2);
    expect(JSON.stringify(p)).not.toContain(f.ownUnrezzed);
  }
  expect(
    replayEvents(f.start, accepted.eventLog.slice(f.start.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(accepted));
});

it("does not settle a changed amount or stale counter bucket, and allows explicit zero", () => {
  const f = runnerNegotiationFixture();
  const amount = playRunnerNegotiation(f);
  const offer = bindCounterOccurrences(chooseExchangeValue(amount, 2), [
    `ice:${f.ownUnrezzed}:bug`,
  ]);
  const current = getLegalActions(offer, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  const submission = {
    matchId: offer.matchId,
    side: "corp" as const,
    actionId: current.actionId,
    clientKnownStateVersion: offer.stateVersion,
    selectedChoices: {
      choiceId: offer.pendingChoice!.choiceId,
      selectedOptionIds: ["accept"],
    },
  };
  const low = structuredClone(offer);
  low.corp.credits = 1;
  expect(applyAction(low, submission).ok).toBe(false);
  const missing = structuredClone(offer);
  delete missing.cardInstances[f.ownUnrezzed]!.counters?.bug;
  expect(applyAction(missing, submission).ok).toBe(false);
  const zero = chooseExchangeValue(
    bindCounterOccurrences(chooseExchangeValue(amount, 0), []),
    "accept",
  );
  expect(zero.runner.credits).toBe(2);
  expect(zero.corp.credits).toBe(6);
  expect(zero.cardInstances[f.ownUnrezzed]?.counters?.bug).toBe(2);
});

it("separates backing sources even when their virus type and public fort are identical", () => {
  const f = runnerNegotiationFixture();
  f.start.poxCountersByServer = { hq: 2 };
  f.start.serverAgendaCostCountersByServer = { hq: 2 };
  const addressed = bindCounterOccurrences(
    chooseExchangeValue(playRunnerNegotiation(f), 0),
    ["hq:pox", "hq:pox", "hq:agenda-cost"],
  );
  const accepted = chooseExchangeValue(addressed, "accept");
  expect(accepted.poxCountersByServer?.hq).toBeUndefined();
  expect(accepted.serverAgendaCostCountersByServer?.hq).toBe(1);
  const event = getPlayerView(accepted, "corp").publicEvents.at(
    -1,
  )?.publicPayload;
  expect(event?.counterMutations).toContainEqual(
    expect.objectContaining({
      counterType: "virus",
      scope: { kind: "server", serverId: "hq" },
      before: 4,
      amount: 3,
      after: 1,
    }),
  );
  expect(event?.resolvedEffects).toContainEqual(
    expect.objectContaining({ negotiationRemovedCounterCount: 3 }),
  );
});
