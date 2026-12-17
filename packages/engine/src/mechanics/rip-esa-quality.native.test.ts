import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { apply, applyChoices } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  cashEsa,
  esaFixture,
  esaQuality,
  installEsa,
  nextEsaCorpTurn,
  rezEsa,
} from "../../../../tests/cards/esa-quality/fixture";
import { finishQuotaTurn } from "../../../../tests/cards/net-psychosis/fixture";

type State = ReturnType<typeof esaFixture>["state"];
const marker = (s: State, id: string) =>
  s.cardInstances[id]?.counters?.quality ?? 0;
const cash = (s: State, id: string) =>
  getLegalActions(s, "corp").find(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === id &&
      a.payload?.cardImplementationSourceCounterType === "quality",
  );
function replay(s: State, end: State) {
  expect(
    replayEvents(s, end.eventLog.slice(s.eventLog.length)).actualFinalStateHash,
  ).toBe(hashState(end));
}

it("exposes no counter before rez and cashes the real marker with no click at zero credits", () => {
  const f = esaFixture();
  const installed = installEsa(f.state, f.id);
  expect(marker(installed, f.id)).toBe(0);
  expect(cash(installed, f.id)).toBeUndefined();
  const opponentInstallation = getPlayerView(installed, "runner")
    .servers.flatMap((s) => s.root)
    .find((c) => c.instanceId === f.id);
  expect(opponentInstallation?.definitionId).toBeUndefined();
  const ready = rezEsa(installed, f.id);
  expect(marker(ready, f.id)).toBe(1);
  expect(cash(ready, f.id)?.costs).toEqual([]);
  const next = cashEsa(ready, f.id);
  expect(next.corp.credits).toBe(1);
  expect(next.corp.clicks).toBe(ready.corp.clicks);
  expect(marker(next, f.id)).toBe(0);
  expect(next.cardInstances[f.id]!.spentQualityCountersAwaitingRefresh).toBe(1);
  expect(cash(next, f.id)).toBeUndefined();
  const stale = applyAction(next, {
    matchId: next.matchId,
    side: "corp",
    actionId: cash(ready, f.id)!.actionId,
    clientKnownStateVersion: ready.stateVersion,
    idempotencyKey: "esa-stale",
  });
  expect(stale.ok).toBe(false);
  const restored = nextEsaCorpTurn(next);
  expect(marker(restored, f.id)).toBe(1);
  expect(
    restored.cardInstances[f.id]!.spentQualityCountersAwaitingRefresh,
  ).toBeUndefined();
  expect(restored.corp.credits).toBe(1);
  for (const side of ["corp", "runner"] as const) {
    expect(
      getPlayerView(restored, side)
        .servers.flatMap((s) => s.root)
        .find((c) => c.definitionId === esaQuality)?.counterDisplays,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ counterType: "quality", amount: 1 }),
      ]),
    );
  }
  replay(f.state, restored);
});

it("does not add a second marker to an unspent copy or replace an absent marker that was never used", () => {
  const f = esaFixture("esa-two-copies");
  let s = installEsa(f.state, f.id);
  s = installEsa(s, f.second);
  s = rezEsa(rezEsa(s, f.id), f.second);
  const two = s;
  s = cashEsa(s, f.id);
  expect(marker(s, f.second)).toBe(1);
  const notUsed = structuredClone(s);
  delete notUsed.cardInstances[f.second]!.counters?.quality;
  const ordinary = nextEsaCorpTurn(s);
  expect(marker(ordinary, f.id)).toBe(1);
  expect(marker(ordinary, f.second)).toBe(1);
  const noDebt = nextEsaCorpTurn(notUsed);
  expect(marker(noDebt, f.id)).toBe(1);
  expect(marker(noDebt, f.second)).toBe(0);
  const refills = ordinary.eventLog
    .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter(
      (e) =>
        e.kind === "counter_change" &&
        e.counterType === "quality" &&
        e.reason === "start_of_turn",
    );
  expect(refills).toHaveLength(1);
  replay(two, ordinary);
});

it("makes the same unrestricted credit while the Runner is in a run, before the next Corp turn", () => {
  const f = esaFixture("esa-run-window");
  const rezzed = rezEsa(installEsa(f.state, f.id), f.id);
  const runner = finishQuotaTurn(rezzed, "corp");
  let run = apply(
    runner,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  while (run.pendingChoice?.side === "runner") {
    const choice = run.pendingChoice;
    run = applyChoices(
      run,
      "runner",
      choice.options.slice(0, choice.minSelections).map((o) => o.id),
    );
  }
  expect(run.run?.attackedServerId).toBe("hq");
  expect(cash(run, f.id)).toBeDefined();
  const paid = cashEsa(run, f.id);
  expect(paid.corp.credits).toBe(1);
  expect(paid.run?.attackedServerId).toBe("hq");
  expect(marker(paid, f.id)).toBe(0);
  replay(runner, paid);
});

it("drops the replacement receipt when the card is actually overwritten", () => {
  const f = esaFixture("esa-overwrite");
  const ready = rezEsa(installEsa(f.state, f.id), f.id);
  const spent = cashEsa(ready, f.id);
  expect(spent.cardInstances[f.id]!.spentQualityCountersAwaitingRefresh).toBe(
    1,
  );
  const replaced = apply(
    spent,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === f.second &&
      a.payload?.replacedRootCardId === f.id,
  );
  expect(replaced.corp.archives).toContain(f.id);
  expect(
    replaced.cardInstances[f.id]!.spentQualityCountersAwaitingRefresh,
  ).toBeUndefined();
  expect(marker(replaced, f.second)).toBe(0);
  const finished = nextEsaCorpTurn(replaced);
  expect(marker(finished, f.id)).toBe(0);
  expect(marker(finished, f.second)).toBe(0);
  replay(ready, finished);
});
