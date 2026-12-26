import { getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { RandomPurposeCode, type GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { rifleBoost, rifleFixture, riflePass, rifleRoll } from "../../../../tests/cards/rifle/fixture";
import { addCorpCardToHqForTest } from "../test-fixtures/index-test-helpers";
import { apply, scoreCorpAgendaForTest } from "../test-fixtures/mechanic-smoke-fixtures";
import { projectLegalActionTransitionForQuote } from "../game/action-quote-projection";

function dieEvents(s: GameState) {
  return s.eventLog.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.reason === "rifle_die_pass" || e.reason === "rifle_die_backfire");
}

it.each([1, 4, 5, 6] as const)("uses the actual die %s and drains each Stealth source on either outcome", (die) => {
  const f = rifleRoll(die);
  const before = f.encounter;
  const success = die <= 4;
  expect(before.run?.encounteredIceId).toBe(f.ice);
  expect(before.runner.rig.programs).toContain(f.breaker);
  expect(f.stealthSources.map((id) => before.cardInstances[id]?.counters?.bit ?? 0)).toEqual([3, 4]);
  const action = getLegalActions(before, "runner").find((a) => a.payload?.runnerAbility === riflePass)!;
  expect(action.costs).toEqual([{ credits: 2 }]);
  expect(getLegalActions(before, "runner").some((a) => a.type === "break_subroutine" && a.source === f.breaker)).toBe(false);
  const projected = projectLegalActionTransitionForQuote(before, action);
  expect(projected.state.run?.strengthBoundPassQuoteBoundary).toBe(true);
  expect(projected.state.randomCounter).toBe(before.randomCounter);
  expect(dieEvents(projected.state)).toHaveLength(0);
  expect(projected.state.runner.grip).toEqual(before.runner.grip);
  expect(projected.state.runner.coreDamage).toBe(before.runner.coreDamage);
  const after = apply(before, "runner", (a) => a.actionId === action.actionId);
  expect(after.runner.credits).toBe(before.runner.credits - 2);
  expect(f.stealthSources.map((id) => after.cardInstances[id]?.counters?.bit ?? 0)).toEqual([0, 0]);
  const draw = after.randomDrawRecords.slice(before.randomCounter)[0];
  expect(draw?.purpose).toEqual([
    RandomPurposeCode.RunnerStrengthBoundPassDie, f.breaker, before.run!.runId, f.ice, before.stateVersion,
  ]);
  expect(dieEvents(after)).toMatchObject([{ dieRoll: die, dieSize: 6, paidCredits: 2, amount: 7, sourceDefinitionId: 1313 }]);
  if (success) {
    expect(after.runner.coreDamage).toBe(before.runner.coreDamage);
    expect(after.runner.grip).toEqual(before.runner.grip);
    expect(after.run?.lastIcePassage).toMatchObject({ kind: "bypassed", iceId: f.ice, executedSubroutineCount: 0 });
    expect(after.run?.fullyBrokenIceIds ?? []).not.toContain(f.ice);
  } else {
    expect(after.runner.coreDamage).toBe(before.runner.coreDamage + 1);
    const lost = before.runner.grip.filter((id) => !after.runner.grip.includes(id));
    expect(lost).toHaveLength(1);
    expect(after.runner.heap.filter((id) => !before.runner.heap.includes(id))).toEqual(lost);
    expect(after.run?.encounteredIceId).toBe(f.ice);
    expect(after.run?.lastIcePassage).toEqual(before.run?.lastIcePassage);
  }
  for (const side of ["corp", "runner"] as const)
    expect(getPlayerView(after, side).publicEvents.some((e) => e.publicPayload.resolvedEffects?.some(
      (effect) => effect.reason === (success ? "rifle_die_pass" : "rifle_die_backfire"),
    ))).toBe(true);
  expect(validateGameState(after).ok).toBe(true);
  expect(replayEvents(before, after.eventLog.slice(before.eventLog.length)).actualFinalStateHash).toBe(hashState(after));
});

it("does not offer PDCA on the Runner's preventable Rifle backfire", () => {
  const { encounter } = rifleRoll(5);
  addCorpCardToHqForTest(encounter, 64, "pdca");
  const agenda = scoreCorpAgendaForTest(encounter, 64);
  const after = apply(encounter, "runner", a => a.payload?.runnerAbility === riflePass);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.runner.coreDamage).toBe(encounter.runner.coreDamage + 1);
  expect(after.cardInstances[agenda]!.counters?.pdca).toBeUndefined();
  expect(replayEvents(encounter, after.eventLog.slice(encounter.eventLog.length)).actualFinalStateHash)
    .toBe(hashState(after));
});

it("spends exactly three to boost above a stronger ICE without a die or Stealth loss", () => {
  const f = rifleFixture(0, true);
  expect(getLegalActions(f.encounter, "runner").some((a) => a.payload?.runnerAbility === riflePass)).toBe(false);
  const stronger = apply(f.encounter, "runner", (a) => a.payload?.runnerAbility === rifleBoost);
  expect(stronger.runner.credits).toBe(f.encounter.runner.credits - 3);
  expect(stronger.randomCounter).toBe(f.encounter.randomCounter);
  expect(f.stealthSources.map((id) => stronger.cardInstances[id]?.counters?.bit ?? 0)).toEqual([3, 4]);
  expect(getLegalActions(stronger, "runner").some((a) => a.payload?.runnerAbility === riflePass)).toBe(true);
  expect(replayEvents(f.encounter, stronger.eventLog.slice(f.encounter.eventLog.length)).actualFinalStateHash).toBe(hashState(stronger));
});
