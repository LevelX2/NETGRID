import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  accessInfocompAgenda,
  infocompFixture,
  infocompRetarget,
} from "../../../../../tests/cards/infocomp-license/fixture";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";

it("binds each installation choice without an extra action and blocks another installed license", () => {
  const f = infocompFixture();
  const v = getPlayerView(f.ready, "runner");
  for (const offers of [
    v.legalActions,
    buildMatchPlayerOffer(v).legalActions,
  ]) {
    const options = offers.filter(
      (a) => a.type === "install_card" && a.source === f.source,
    );
    expect(new Set(options.map((a) => a.actionId)).size).toBe(3);
    expect(options.map((a) => a.payload?.selectedSubtype)).toEqual(
      expect.arrayContaining(["research", "gray_ops", "black_ops"]),
    );
    expect(
      options.every(
        (a) => a.costs[0]?.clicks === 1 && a.costs[0]?.credits === 5,
      ),
    ).toBe(true);
  }
  for (const topic of ["research", "gray_ops", "black_ops"] as const) {
    const n = apply(
      f.ready,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === f.source &&
        a.payload?.selectedSubtype === topic,
    );
    expect(n.runner.rig.resources).toContain(f.source);
    expect(n.runner.grip).not.toContain(f.source);
    expect(n.cardInstances[f.source]).toMatchObject({
      selectedSubtype: topic,
      zone: { side: "runner", zone: "rig" },
    });
    expect(n.runner).toMatchObject({ credits: 9, clicks: 3 });
    expect(n.pendingChoice).toBeUndefined();
    expect(
      getLegalActions(n, "runner").some(
        (a) => a.type === "install_card" && a.source === f.otherLicense,
      ),
    ).toBe(false);
  }
});

it.each(["research", "black_ops", "gray_ops"] as const)(
  "adds a persistent +1 only to an actually stolen %s agenda with a matched choice",
  (topic) => {
    const f = infocompFixture(`infocomp-real-${topic}`, topic, topic);
    const s = accessInfocompAgenda(f.state, f.target);
    expect(s.run?.accessedCardId).toBe(f.agenda);
    expect(s.cardInstances[f.agenda]?.counters?.agenda ?? 0).toBe(0);
    const n = apply(s, "runner", (a) => a.type === "steal_agenda");
    expect(n.cardInstances[f.agenda]?.counters?.agenda).toBe(1);
    expect(n.eventLog.at(-1)?.publicPayload).toMatchObject({
      licenseAgendaSubtype: topic,
      licenseAgendaBonusAmount: 1,
    });
    const before = getPlayerView(n, "runner").own.agendaPoints;
    const spend = getLegalActions(n, "runner").find(
      (a) => a.type === "gain_credit",
    );
    const after = structuredClone(n);
    trashRunnerInstalledCardToHeap(after, f.source, spend);
    expect(getPlayerView(after, "runner").own.agendaPoints).toBe(before);
    expect(after.cardInstances[f.agenda]?.counters?.agenda).toBe(1);
    expect(replayEvents(s, n.eventLog.slice(s.eventLog.length))).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(n),
    });
  },
);

it("retargets only for 2 clicks and 5 credits; the current type alone determines victory", () => {
  const f = infocompFixture("infocomp-changes-type", "gray_ops");
  f.state.agendaPointsToWin = 3;
  const before = infocompRetarget(f.state, f.source, "research")!;
  expect(before.costs).toEqual([{ clicks: 2, credits: 5 }]);
  const changed = apply(
    f.state,
    "runner",
    (a) => a.actionId === before.actionId,
  );
  expect(changed.runner).toMatchObject({ clicks: 1, credits: 4 });
  expect(changed.cardInstances[f.source]?.selectedSubtype).toBe("research");
  const win = apply(
    accessInfocompAgenda(changed, f.target),
    "runner",
    (a) => a.type === "steal_agenda",
  );
  expect(win.winner).toBe("runner");
  const no = apply(
    accessInfocompAgenda(f.state, f.target),
    "runner",
    (a) => a.type === "steal_agenda",
  );
  expect(no.winner).toBeNull();
  expect(no.cardInstances[f.agenda]?.counters?.agenda ?? 0).toBe(0);
  const poor = structuredClone(f.state);
  poor.runner.credits = 4;
  expect(infocompRetarget(poor, f.source, "research")).toBeUndefined();
  const poorHash = hashState(poor);
  expect(
    applyAction(poor, {
      matchId: poor.matchId,
      side: "runner",
      actionId: before.actionId,
      clientKnownStateVersion: poor.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(poor)).toBe(poorHash);
  expect(
    applyAction(changed, {
      matchId: changed.matchId,
      side: "runner",
      actionId: before.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    }).ok,
  ).toBe(false);
  expect(
    replayEvents(f.state, win.eventLog.slice(f.state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(win) });
});
