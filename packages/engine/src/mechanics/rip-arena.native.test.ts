import { getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { expect, it } from "vitest";
import { approachArena, arenaFixture, arenaReplacement, arenaReveal, enterArena, temporaryArenaFixture } from "../../../../tests/cards/arena/fixture";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import { projectLegalActionTransitionForQuote } from "../game/action-quote-projection";

const records = (s: ReturnType<typeof enterArena>) =>
  s.eventLog.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.reason === "corp_encounter_rd_exchange");

it("publicly replaces Arena at its exact slot and encounters the replacement with no extra cost", () => {
  const f = arenaFixture();
  const after = enterArena(approachArena(f.state));
  expect(after.corp.credits).toBe(f.state.corp.credits);
  expect(after.runner.credits).toBe(f.state.runner.credits);
  expect(after.corp.rd[0]).toBe(f.secret);
  expect(after.cardInstances[f.secret]?.faceup).toBe(false);
  expect(after.corp.archives).toContain(f.source);
  expect(after.run).toMatchObject({
    attackedServerId: "r1", approachedIceId: f.top, encounteredIceId: f.top,
    position: { kind: "ice", serverId: "r1", iceIndex: 1 },
  });
  expect(after.corp.servers.find((s) => s.id === "r1")?.ice).toEqual([f.inner, f.top]);
  expect(after.cardInstances[f.top]).toMatchObject({ faceup: true, rezzed: true, zone: { zone: "serverIce", serverId: "r1" } });
  expect(records(after)).toMatchObject([{ sourceDefinitionId: 1311, targetCardDefinitionId: arenaReplacement,
    icePosition: 2, sourceTrashed: true, paidCredits: 0 }]);
  for (const side of ["corp", "runner"] as const) {
    const publicEffects = getPlayerView(after, side).publicEvents
      .flatMap((e) => e.publicPayload.resolvedEffects ?? []).filter((e) => e.reason === "corp_encounter_rd_exchange");
    expect(publicEffects).toHaveLength(1);
    expect(JSON.stringify(publicEffects)).not.toContain(f.secret);
  }
  expect(validateGameState(after).ok).toBe(true);
  expect(replayEvents(f.state, after.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(after));
});

it("leaves a non-ICE face up on top without moving the next card or Arena", () => {
  const f = arenaFixture("other");
  const after = enterArena(approachArena(f.state));
  expect(after.corp.rd.slice(0, 2)).toEqual([f.top, f.secret]);
  expect(after.cardInstances[f.top]?.faceup).toBe(true);
  expect(after.cardInstances[f.secret]?.faceup).toBe(false);
  expect(after.run?.encounteredIceId).toBe(f.source);
  expect(after.corp.archives).not.toContain(f.source);
  expect(records(after)).toMatchObject([{ sourceDefinitionId: 1311, targetCardDefinitionId: arenaReveal }]);
  expect(records(after)[0]?.sourceTrashed).toBeUndefined();
});

it("does not read the top card during speculative transitions and does not trigger on an unrezzed pass", () => {
  const f = arenaFixture();
  const attempt = getLegalActions(f.state, "runner").find((a) => a.type === "start_run" && a.payload?.serverId === "r1")!;
  const projected = projectLegalActionTransitionForQuote(f.state, attempt);
  expect(projected.state.run?.encounterRdExchangeQuoteBoundary).toBe(true);
  expect(projected.state.corp.rd[0]).toBe(f.top);
  expect(projected.state.corp.archives).not.toContain(f.source);
  expect(projected.state.cardInstances[f.top]?.faceup).toBe(false);
  expect(projected.action.payload?.publicRevealDefinitionId).toBeUndefined();
  const unrezzed = arenaFixture("ice", false);
  const passed = enterArena(approachArena(unrezzed.state));
  expect(passed.run?.encounteredIceId).toBe(unrezzed.inner);
  expect(passed.corp.rd[0]).toBe(unrezzed.top);
  expect(records(passed)).toHaveLength(0);
});

it("handles an empty R&D and consecutive Arena replacements in one encounter entry", () => {
  const empty = arenaFixture("empty");
  const noTop = enterArena(approachArena(empty.state));
  expect(noTop.run?.encounteredIceId).toBe(empty.source);
  expect(noTop.winner).toBeNull();
  expect(records(noTop)[0]?.targetCardDefinitionId).toBeUndefined();
  const chained = arenaFixture("arena");
  const after = enterArena(approachArena(chained.state));
  expect(after.corp.archives).toEqual(expect.arrayContaining([chained.source, chained.top]));
  expect(after.run?.encounteredIceId).toBe(chained.second);
  expect(after.corp.credits).toBe(chained.state.corp.credits);
  expect(records(after).map((e) => e.targetCardDefinitionId)).toEqual([1311, arenaReplacement]);
});

it("reveals the top during Dr. Dreff's temporary Arena encounter without inventing an installed position", () => {
  const f = temporaryArenaFixture();
  expect(JSON.stringify(getPlayerView(f.offered, "runner"))).not.toContain(f.source);
  expect(f.during.run?.encounteredIceId).toBe(f.source);
  expect(f.during.cardInstances[f.source]).toMatchObject({ faceup: true, rezzed: false, zone: { zone: "set_aside" } });
  expect(f.during.corp.servers.find((s) => s.id === "r1")?.ice).toEqual([]);
  expect(f.during.cardInstances[f.top]).toMatchObject({ faceup: true, rezzed: false, zone: { zone: "rd" } });
  expect(records(f.during)).toMatchObject([{ sourceDefinitionId: 1311, targetCardDefinitionId: arenaReplacement }]);
  expect(records(f.during)[0]?.sourceTrashed).toBeUndefined();
  expect(JSON.stringify(getPlayerView(f.during, "runner"))).not.toContain(f.secret);
  const broken = apply(f.during, "runner", (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 0);
  const passed = apply(broken, "runner", (a) => a.type === "continue_run");
  expect(passed.corp.archives).toContain(f.source);
  expect(passed.corp.servers.find((s) => s.id === "r1")?.ice).toEqual([]);
  expect(passed.corp.rd.slice(0, 2)).toEqual([f.top, f.secret]);
  expect(passed.cardInstances[f.secret]?.faceup).toBe(false);
  expect(replayEvents(f.state, passed.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(passed));
});
