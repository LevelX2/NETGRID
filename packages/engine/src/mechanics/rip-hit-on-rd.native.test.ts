import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  cyberpunkBreachFixture,
  hitOnRdId,
} from "../../../../tests/cards/cyberpunk-breach/fixture";

it.each([0, 1])(
  "does not count real Cops as Techs, and opens a real Solo trash on F&E only (%i Solo)",
  (solos) => {
    const f = cyberpunkBreachFixture({
      target: "rd",
      cardId: hitOnRdId,
      cops: 2,
      solos,
      seed: `real-rd-solo-${solos}`,
    });
    f.before.runner.credits = 0;
    const start = apply(
      f.before,
      "runner",
      (a) => a.type === "play_event" && a.source === f.source,
    );
    let breach = start;
    for (let i = 0; i < 12 && !breach.run?.breach; ++i)
      breach = apply(
        breach,
        breach.activeSide,
        (a) => a.type === "continue_run",
      );
    expect(breach.run?.breach?.queue.map((q) => q.cardInstanceId)).toEqual([
      f.targetIds[0],
    ]);
    expect(breach.run?.cyberpunkBreach).toMatchObject({
      sourceDefinitionId: hitOnRdId,
      serverId: "rd",
      accessSubtype: "tech",
      accessBonus: 0,
      freeTrashesRemaining: solos,
    });
    for (const side of ["runner", "corp"] as const) {
      const grant = getPlayerView(breach, side).publicEvents.find(
        (e) => e.publicPayload.cyberpunkBreachSource === hitOnRdId,
      )!;
      expect(grant).toBeDefined();
      for (const target of f.targetIds)
        expect(JSON.stringify(grant)).not.toContain(target);
    }
    const current = apply(breach, "runner", (a) => a.type === "access_card");
    const grantTrash = getLegalActions(current, "runner").find(
      (a) => a.payload?.cyberpunkBreachTrashSource === hitOnRdId,
    );
    expect(Boolean(grantTrash)).toBe(Boolean(solos));
    if (grantTrash) {
      const stale = applyAction(current, {
        matchId: current.matchId,
        side: "runner",
        actionId: grantTrash.actionId,
        clientKnownStateVersion: current.stateVersion - 1,
      });
      expect(stale.ok).toBe(false);
    }
    const after = grantTrash
      ? apply(current, "runner", (a) => a.actionId === grantTrash.actionId)
      : current;
    expect(after.run).toBeUndefined();
    expect(after.runner.credits).toBe(0);
    expect(after.corp.rd).toEqual(solos ? f.targetIds.slice(1) : f.targetIds);
    expect(after.corp.archives.includes(f.targetIds[0]!)).toBe(Boolean(solos));
    expect(after.cardInstances[f.targetIds[0]!]!.zone).toEqual({ side: "corp", zone: solos ? "archives" : "rd" });
    expect(
      replayEvents(f.before, after.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
  },
);

it("keeps the existing R&D Interface extra access and saves a real Solo for the second top card", () => {
  const f = cyberpunkBreachFixture({
    target: "rd",
    cardId: hitOnRdId,
    cops: 0,
    solos: 1,
    seed: "rd-interface-combo",
  });
  const iface = "rd-interface-from-existing-set";
  addRunnerHandCard(f.before, iface, 351);
  f.before.runner.clicks++;
  const equipped = apply(
    f.before,
    "runner",
    (a) => a.type === "install_card" && a.source === iface,
  );
  equipped.runner.credits = 0;
  let breach = apply(
    equipped,
    "runner",
    (a) => a.type === "play_event" && a.source === f.source,
  );
  for (let i = 0; i < 12 && !breach.run?.breach; ++i)
    breach = apply(breach, breach.activeSide, (a) => a.type === "continue_run");
  expect(breach.run?.breach?.queue.map((q) => q.cardInstanceId)).toEqual(
    f.targetIds.slice(0, 2),
  );
  let s = apply(breach, "runner", (a) => a.type === "access_card");
  expect(s.run?.accessedCardId).toBe(f.targetIds[0]);
  s = apply(s, "runner", (a) => a.type === "decline_trash");
  expect(s.run?.cyberpunkBreach?.freeTrashesRemaining).toBe(1);
  s = apply(s, "runner", (a) => a.type === "access_card");
  expect(s.run?.accessedCardId).toBe(f.targetIds[1]);
  s = apply(
    s,
    "runner",
    (a) => a.payload?.cyberpunkBreachTrashSource === hitOnRdId,
  );
  expect(s.corp.rd).toEqual([f.targetIds[0], ...f.targetIds.slice(2)]);
  expect(s.corp.archives).toContain(f.targetIds[1]);
  expect(s.run).toBeUndefined();
  expect(s.runner.credits).toBe(0);
  expect(
    replayEvents(equipped, s.eventLog.slice(equipped.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(s));
});
