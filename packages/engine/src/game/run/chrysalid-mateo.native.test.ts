import { expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView, hashState } from "../../index";
import { nontraceSubroutineDealsDamage, type LegalAction, type SubroutineDefinition } from "@netgrid/shared";
import { toRunnerTurnFromCorpMain } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  apply, assertReplay, bank, bankOffers, choose, damageReceipts, enterEncounter, finishRun,
  mateoId, offer, position, run, settleNormalPrevention, trashByCorp,
} from "../../../../../tests/chrysalid-matrix/mateo-apprentice-incompetent/fixture";

it("pays actual installed hardware, banks the action, and spends it with zero ordinary actions", () => {
  const f = position();
  f.state.runner.clicks = 0;
  const before = f.state.runner.credits;
  const ready = bank(f.state, f.hardware);
  expect(ready.runner.heap).toEqual([...f.state.runner.heap, f.hardware]);
  expect(ready.runner.rig.hardware).toEqual(
    f.state.runner.rig.hardware.filter((id) => id !== f.hardware),
  );
  expect(ready.runner.clicks).toBe(0);
  expect(ready.run).toBeUndefined();
  expect(ready.runner.credits).toBe(before);
  expect(ready.runnerTurnFlags?.restrictedRunGrants).toMatchObject([{
    sourceCardId: f.source, sourceDefinitionId: mateoId,
    target: { kind: "any_fort" }, effect: { kind: "cannot_break_nontrace_damage_subroutines" },
  }]);
  expect(bankOffers(ready)).toHaveLength(0);
  expect(getLegalActions(ready, "runner").filter((a) =>
    a.payload?.runnerAbility === "spend_hardware_trash_restricted_run")
    .map((a) => a.payload?.serverId)).toEqual(["hq", "rd", "archives"]);
  const launched = run(ready, "archives");
  // An empty Archives can resolve within the actual start action.
  expect(launched.eventLog.slice(ready.eventLog.length).flatMap((e) => e.publicPayload.resolvedEffects ?? []))
    .toContainEqual(expect.objectContaining({ reason: "restricted_run_nontrace_damage_started", serverId: "archives", amount: 1 }));
  expect(launched.runner.clicks).toBe(0);
  expect(launched.runner.credits).toBe(before);
  expect(launched.runnerTurnFlags?.restrictedRunGrants).toBeUndefined();
  const done = finishRun(launched);
  expect(done.runner.clicks).toBe(0);
  expect(done.runnerTurnFlags?.restrictedRunGrants).toBeUndefined();
  expect(done.eventLog.slice(ready.eventLog.length).flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.reason === "restricted_run_nontrace_damage_started"))
    .toEqual([expect.objectContaining({ amount: 1, sourceDefinitionId: mateoId, serverId: "archives" })]);
  assertReplay(f.state, done);
});

it("does not offer an uninstalled or stale hardware payment and never banks twice", () => {
  const f = position({ brainPrevention: true });
  const old = bankOffers(f.state).find((a) => a.payload?.targetCardId === f.lifeSaver)!;
  const ready = bank(f.state, f.hardware);
  expect(bankOffers(ready)).toEqual([]);
  const before = hashState(ready);
  const illegal = applyAction(ready, {
    matchId: ready.matchId, side: "runner", actionId: old.actionId, clientKnownStateVersion: ready.stateVersion,
  });
  expect(illegal.ok).toBe(false);
  expect(hashState(ready)).toBe(before);
  expect(ready.runner.rig.hardware).toContain(f.lifeSaver);
});

it("restricts effective damage subroutines, leaves trace and ETR breakable, and leaves ordinary runs intact", () => {
  const f = position({ damagingIce: true });
  const ready = bank(f.state, f.hardware);
  const restricted = enterEncounter(run(ready));
  const baseline = enterEncounter(run(f.state, "hq", false));
  const currentIndexes = (s: typeof restricted) => getLegalActions(s, "runner")
    .filter((a) => a.type === "break_subroutine")
    .map((a) => a.payload?.subroutineIndex);
  let live = restricted;
  let normal = baseline;
  for (let i = 0; i < 6 && currentIndexes(normal).length === 0; i++) {
    live = apply(live, offer(live, "runner", (a) => a.type === "pump_breaker" && a.source === f.breaker));
    normal = apply(normal, offer(normal, "runner", (a) => a.type === "pump_breaker" && a.source === f.breaker));
  }
  expect(currentIndexes(normal)).toEqual(expect.arrayContaining([0, 1, 2]));
  expect(currentIndexes(live)).toEqual(expect.arrayContaining([1, 2]));
  expect(currentIndexes(live)).not.toContain(0);
  expect(getPlayerView(live, "runner").run?.encounteredIce?.effectiveRunQuote?.subroutines
    .map((s) => s.runnerBreakProhibited ?? false)).toEqual([true, false, false]);
  const stale = getLegalActions(normal, "runner").find((a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 0)!;
  expect(applyAction(live, { matchId: live.matchId, side: "runner", actionId: stale.actionId,
    clientKnownStateVersion: live.stateVersion }).ok).toBe(false);
  const brokenTrace = apply(live, offer(live, "runner", (a) =>
    a.type === "break_subroutine" && a.payload?.subroutineIndex === 1));
  expect(brokenTrace.run?.brokenSubroutineIndexes).toContain(1);
  assertReplay(f.state, brokenTrace);
});

it("can bank in an own-run paid window without restricting that already-started run", () => {
  const f = position({ damagingIce: true });
  const active = enterEncounter(run(f.state, "hq", false));
  const ready = bank(active, f.hardware);
  expect(ready.run?.runId).toBe(active.run?.runId);
  expect(ready.run?.nontraceDamageBreakRestriction).toBeUndefined();
  expect(ready.runnerTurnFlags?.restrictedRunGrants?.[0]?.sourceCardId).toBe(f.source);
  expect(ready.runner.clicks).toBe(active.runner.clicks);
  assertReplay(f.state, ready);
});

it("enforces the same restriction for actual temporary uninstalled ICE without exposing another HQ card", () => {
  const f = position({ temporaryIce: true });
  const launched = run(bank(f.state, f.hardware), "r1");
  const option = launched.pendingChoice?.options.find((c) => c.value === f.ice);
  expect(option).toBeDefined();
  const runnerDuringChoice = getPlayerView(launched, "runner");
  expect(JSON.stringify(runnerDuringChoice)).not.toContain(f.ice!);
  const entered = choose(launched, option!.id);
  expect(entered.cardInstances[f.ice!]).toMatchObject({
    rezzed: false, zone: { zone: "set_aside" },
  });
  expect(entered.corp.servers.find((s) => s.id === "r1")?.ice).toEqual([]);
  const quote = getPlayerView(entered, "runner").run?.encounteredIce?.effectiveRunQuote;
  expect(quote?.iceGeometry).toEqual({ kind: "temporary" });
  expect(quote?.subroutines.map((s) => [s.type, s.runnerBreakProhibited ?? false])).toEqual([
    ["do_damage", true], ["initiate_trace", false], ["end_the_run", false],
  ]);
  assertReplay(f.state, entered);
});

it("classifies mixed and delayed damage semantically without treating traces or ETR as damage", () => {
  const dealsDamage = (s: SubroutineDefinition) => nontraceSubroutineDealsDamage(s);
  expect(dealsDamage({ id: "direct", type: "do_damage", amount: 0, endRunAfterDamage: true })).toBe(true);
  expect(dealsDamage({ id: "trace", type: "initiate_trace", traceSuccessEffect: { type: "net_damage", amount: 3 } })).toBe(false);
  expect(dealsDamage({ id: "following", type: "do_damage", requiresSuccessfulTraceSubroutineIndex: 0 })).toBe(true);
  expect(dealsDamage({ id: "future", type: "set_next_encounter_unless_fully_break_damage" })).toBe(true);
  expect(dealsDamage({ id: "modes", type: "choose_mode", modes: [
    { id: "safe", costs: [], subroutine: { id: "etr", type: "end_the_run" } },
    { id: "damage", costs: [], subroutine: { id: "die", type: "random_damage" } },
  ] })).toBe(true);
  expect(dealsDamage({ id: "etr", type: "end_the_run" })).toBe(false);
});

it("gain one actual start credit and clear any unused prior-turn grant", () => {
  const f = position();
  let state = bank(f.state, f.hardware);
  const credits = state.runner.credits;
  expect(getLegalActions(state, "runner").some((a) => a.type === "end_turn")).toBe(false);
  // Controlled position: a separately established credit lock makes every
  // destination illegal, so the banked action can no longer be used.
  state.runnerTurnFlags!.runnerRunLockCreditCost = 99;
  const beforeClose = state;
  state = apply(state, offer(state, "runner", (a) => a.type === "end_turn"));
  const mandatory = apply(state, offer(state, "corp", (a) => a.type === "mandatory_draw"));
  expect(bankOffers(mandatory)).toHaveLength(0);
  state = toRunnerTurnFromCorpMain(mandatory);
  expect(state.runner.credits).toBe(credits + 1);
  expect(state.runnerTurnFlags?.restrictedRunGrants).toBeUndefined();
  expect(state.eventLog.flatMap((e) => e.publicPayload.resolvedEffects ?? []))
    .toContainEqual(expect.objectContaining({ kind: "gain_credits", sourceDefinitionId: mateoId, amount: 1 }));
  assertReplay(beforeClose, state);
});

it("physical departure delivers ordered brain and meat damage exactly once", () => {
  const f = position();
  const { before, next } = trashByCorp(f.state, f.source);
  expect(next.runner.rig.resources).not.toContain(f.source);
  expect(next.runner.heap).toContain(f.source);
  expect(next.runner.coreDamage).toBe(before.runner.coreDamage + 1);
  expect(next.runner.grip).toHaveLength(before.runner.grip.length - 2);
  expect(damageReceipts(next).map(({ damageType, amount }) => [damageType, amount]))
    .toEqual([["core", 1], ["meat", 1]]);
  const action = next.eventLog.at(-1)!.privatePayload?.corp?.legalAction as LegalAction;
  const packets = action.resolvedEffects!.filter((e) => e.reason === "runner_own_departure_damage");
  expect(new Set(packets.map((e) => e.effectId)).size).toBe(2);
  expect(next.pendingRunnerOwnDepartureDamage).toBeUndefined();
  assertReplay(before, next);
});

it("opens and resolves both independent prevention windows in printed order", () => {
  const f = position({ brainPrevention: true, meatPrevention: true });
  const { before, next } = trashByCorp(f.state, f.source);
  expect(next.imminentEvent?.payload.damageType).toBe("core");
  expect(next.pendingRunnerOwnDepartureDamage).toMatchObject([
    { sourceCardId: f.source, nextPacket: 1 },
  ]);
  const meat = settleNormalPrevention(JSON.parse(JSON.stringify(next)), true);
  expect(meat.pendingRunnerOwnDepartureDamage).toBeUndefined();
  expect(meat.imminentEvent?.source).toMatchObject({ instanceId: f.source });
  expect(meat.imminentEvent?.payload.damageType).toBe("meat");
  expect(next.imminentEvent?.eventId).toBe(`imminent_damage_${next.stateVersion}`);
  expect(meat.imminentEvent?.eventId).toBe(`imminent_damage_${meat.stateVersion}`);
  expect(meat.imminentEvent?.eventId).not.toBe(next.imminentEvent?.eventId);
  const done = settleNormalPrevention(meat, true);
  expect(done.runner.heap).toEqual(expect.arrayContaining([f.source, f.lifeSaver, f.meatSource]));
  expect(done.runner.coreDamage).toBe(before.runner.coreDamage);
  expect(damageReceipts(done).map(({ damageType, amount }) => [damageType, amount]))
    .toEqual([["core", 0], ["meat", 0]]);
  expect(done.pendingRunnerOwnDepartureDamage).toBeUndefined();
  assertReplay(before, done);
});

it("does not start the meat packet after the prior brain packet flatlines Runner", () => {
  const f = position({ emptyGrip: true });
  const { before, next } = trashByCorp(f.state, f.source);
  expect(next.winner).toBe("corp");
  expect(next.pendingRunnerOwnDepartureDamage).toBeUndefined();
  expect(damageReceipts(next)).toMatchObject([{ damageType: "core", amount: 1, flatline: true }]);
  assertReplay(before, next);
});
