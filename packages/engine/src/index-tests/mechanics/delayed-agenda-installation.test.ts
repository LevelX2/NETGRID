import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  delayedAgendaInstallation,
  returnAndReinstall,
  reaccessEncryptedAgenda,
} from "../../test-fixtures/delayed-agenda-installation";
import {
  hiddenTwin,
  playerOutput,
} from "../../test-fixtures/hidden-information-twin";
import {
  findCard,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

function expectStable(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  const events = JSON.parse(
    JSON.stringify(after.eventLog.slice(before.eventLog.length)),
  );
  const replay = replayEvents(before, events);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
}

it.each([415, 8] as const)(
  "cancels the delayed score of %i even after reinstall in the same fort",
  (agenda) => {
    const { before, delayed, id } = delayedAgendaInstallation(agenda);
    expect(delayed.delayedAccessEffects).toMatchObject([
      { agendaId: id, serverId: "r1" },
    ]);
    const { returned, reinstalled, next } = returnAndReinstall(delayed, id);
    expect(returned.corp.hq).toContain(id);
    expect(returned.corp.credits).toBe(delayed.corp.credits - 1);
    expect(reinstalled.cardInstances[id]?.zone).toMatchObject({
      zone: "serverRoot",
      serverId: "r1",
    });
    expect(next.runner.scoreArea).not.toContain(id);
    expect(returned.delayedAccessEffects).toBeUndefined();
    expect(next.cardInstances[id]?.faceup).toBe(false);
    expect(JSON.stringify(getPlayerView(next, "runner"))).not.toContain(id);
    expectStable(before, next);
  },
);

it("requires a fresh access after reinstall and scores that new claim once", () => {
  const { before, delayed, id } = delayedAgendaInstallation();
  const { next } = returnAndReinstall(delayed, id);
  const fresh = reaccessEncryptedAgenda(next, false);
  expect(fresh.delayedAccessEffects).toMatchObject([{ agendaId: id }]);
  const scored = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(fresh));
  expect(scored.runner.scoreArea).toEqual([id]);
  expect(scored.delayedAccessEffects).toBeUndefined();
  expectStable(before, scored);
});

it("keeps a reinstalled agenda out of the Runner's private start order", () => {
  const { before, delayed, id } = delayedAgendaInstallation(415, true);
  const continuous = toRunnerTurnFromCorpMain(
    toCorpTurnFromRunnerMain(delayed),
  );
  expect(continuous.pendingChoice?.presentationKey).toBe("turn_start_order");
  expect(continuous.pendingChoice?.options).toHaveLength(2);
  const { reinstalled, next } = returnAndReinstall(delayed, id);
  const twin = hiddenTwin(reinstalled, id, findCard(reinstalled, 417));
  const other = toRunnerTurnFromCorpMain(twin);
  expect(playerOutput(next, "runner")).toEqual(playerOutput(other, "runner"));
  expect(next.pendingChoice?.presentationKey).toBe("runner_territory_upkeep");
  for (const side of ["runner", "corp"] as const) {
    const choice = getPlayerView(next, side).pendingChoice;
    expect(JSON.stringify(choice ?? {})).not.toContain("Hostile Takeover");
    expect(JSON.stringify(choice ?? {})).not.toContain(
      "runnerStartDelayedAgendaPoints",
    );
  }
  expectStable(before, next);
});

it.each([false, true])(
  "scores a continuous installation only once (trash upgrade on reaccess %s)",
  (trash) => {
    const { before, delayed, id, encryption } = delayedAgendaInstallation();
    const end = trash ? reaccessEncryptedAgenda(delayed, true) : delayed;
    if (trash) expect(end.corp.archives).toContain(encryption);
    expect(end.delayedAccessEffects).toHaveLength(1);
    const next = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(end));
    expect(next.runner.scoreArea).toEqual([id]);
    expect(next.delayedAccessEffects).toBeUndefined();
    expectStable(before, next);
  },
);
