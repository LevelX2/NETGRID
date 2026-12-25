import { expect, it } from "vitest";
import { publicInstallationOf } from "../../game/state/public-installation";
import {
  hashState,
  replayEvents,
  getPlayerView,
  validateGameState,
} from "../../index";
import {
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
  toCorpTurnFromRunnerMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  installThreeBridges,
  finishThreeBridgesRun,
  bridgeId,
} from "../../../../../tests/maintenance-window/three-bridges/fixture";

it("starts empty, fills each fort on the next own turn, pays only once per fort, expires and deterministically refills", () => {
  const { installed, start, source } = startGame();
  expect(
    installed.cardInstances[source]!.runnerCentralRunCreditBanks,
  ).toBeUndefined();
  const earlyRun = finishThreeBridgesRun(installed);
  expect(earlyRun.runner.credits).toBe(5);

  const full = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(earlyRun));
  expect(full.cardInstances[source]!.runnerCentralRunCreditBanks).toEqual({
    hq: 2,
    rd: 2,
    archives: 2,
  });
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(full, side);
    const card = (side === "runner" ? view.own : view.opponent).rig?.find(
      (c) => c.instanceId === (side === "runner" ? source : publicInstallationOf(full, source)),
    );
    expect(card?.definitionId).toBe(bridgeId);
    expect(card?.runnerCentralRunCreditBanks).toEqual({
      hq: 2,
      rd: 2,
      archives: 2,
    });
    expect(
      card?.counterDisplays?.filter((item) =>
        item.id.startsWith("run-success-bank-"),
      ),
    ).toHaveLength(3);
    const fill = view.publicEvents
      .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
      .filter((e) => e.reason === "central_run_credit_bank_filled");
    expect(fill).toMatchObject([
      { serverId: "hq", amount: 2 },
      { serverId: "rd", amount: 2 },
      { serverId: "archives", amount: 2 },
    ]);
  }
  const paid = finishThreeBridgesRun(full);
  expect(paid.runner.credits).toBe(full.runner.credits + 2);
  expect(paid.cardInstances[source]!.runnerCentralRunCreditBanks).toEqual({
    hq: 2,
    rd: 2,
  });
  expect(
    paid.eventLog.find(
      (e) =>
        typeof e.publicPayload.runnerCentralRunCreditBanksPaidJson === "string",
    )?.publicPayload.runnerCentralRunCreditBanksPaidJson,
  ).toBe(
    JSON.stringify([
      { sourceDefinitionId: bridgeId, serverId: "archives", amount: 2 },
    ]),
  );
  const repeat = finishThreeBridgesRun(paid);
  expect(repeat.runner.credits).toBe(paid.runner.credits);
  expect(repeat.cardInstances[source]!.runnerCentralRunCreditBanks).toEqual({ hq: 2, rd: 2 });
  expect(repeat.eventLog.slice(paid.eventLog.length).some(
    (event) => typeof event.publicPayload.runnerCentralRunCreditBanksPaidJson === "string",
  )).toBe(false);
  const hq = finishThreeBridgesRun(repeat, "hq");
  expect(hq.runner.credits).toBe(repeat.runner.credits + 2);
  expect(hq.cardInstances[source]!.runnerCentralRunCreditBanks).toEqual({
    rd: 2,
  });
  const expired = toCorpTurnFromRunnerMain(hq);
  expect(
    expired.cardInstances[source]!.runnerCentralRunCreditBanks,
  ).toBeUndefined();
  expect(
    expired.eventLog.find(
      (e) =>
        typeof e.publicPayload.runnerCentralRunCreditBanksExpiredJson ===
        "string",
    )?.publicPayload.runnerCentralRunCreditBanksExpiredJson,
  ).toBe(
    JSON.stringify([
      { sourceDefinitionId: bridgeId, serverId: "rd", amount: 2 },
    ]),
  );
  const again = toRunnerTurnFromCorpMain(expired);
  expect(again.cardInstances[source]!.runnerCentralRunCreditBanks).toEqual({
    hq: 2,
    rd: 2,
    archives: 2,
  });
  expect(validateGameState(again).ok).toBe(true);
  const replay = replayEvents(
    start,
    again.eventLog.slice(start.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(again));
});

function startGame() {
  return installThreeBridges("three-bridges-native");
}

it("an empty or occupied remote does not release a central bank", () => {
  const { installed, source } = installThreeBridges("three-bridges-remote");
  const ready = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(installed));
  const remoteCard = ready.corp.rd.find(
    (id) => ready.cardInstances[id]!.definitionId === 419,
  );
  // A neutral guarded setup is not needed: the defined empty remote is legal to attack.
  ready.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [],
  });
  if (remoteCard)
    putCorpRootInRemote(ready, ready.cardInstances[remoteCard]!.definitionId);
  const after = finishThreeBridgesRun(ready, "r1");
  expect(after.runner.credits).toBe(ready.runner.credits);
  expect(after.cardInstances[source]!.runnerCentralRunCreditBanks).toEqual({
    hq: 2,
    rd: 2,
    archives: 2,
  });
  expect(
    after.eventLog
      .slice(ready.eventLog.length)
      .some(
        (event) =>
          typeof event.publicPayload.runnerCentralRunCreditBanksPaidJson ===
          "string",
      ),
  ).toBe(false);
});
