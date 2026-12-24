import { expect, it } from "vitest";
import { getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { RandomPurposeCode, type GameState } from "@netgrid/shared";
import { cyberPsychosisFixture, findCyberPsychosisRoll, startWithCyberPsychosis, attemptWithCyberPsychosis } from "../../../../tests/cards/cyber-psychosis/fixture";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import { projectLegalActionTransitionForQuote } from "../game/action-quote-projection";
const effect = (before: GameState, end: GameState) => end.eventLog.slice(before.eventLog.length)
  .flatMap((e) => e.publicPayload.resolvedEffects ?? []).filter((e) => e.reason === "cyber_psychosis_run_die");
const replay = (initial: GameState, result: GameState) => {
  expect(validateGameState(result).ok).toBe(true);
  expect(replayEvents(initial, result.eventLog.slice(initial.eventLog.length)).actualFinalStateHash).toBe(hashState(result));
};

it("needs both a tag and installed cybernetic hardware, not just ordinary hardware", () => {
  for (const [tagged, equipped] of [[false, true], [true, false]] as const) {
    const f = cyberPsychosisFixture(`restricted-${tagged}`, tagged, equipped);
    expect(getLegalActions(f.corp, "corp").some((a) => a.type === "play_operation" && a.source === f.source)).toBe(false);
  }
  const f = cyberPsychosisFixture();
  const ready = startWithCyberPsychosis(f);
  expect(ready.runnerCyberPsychosis?.markers).toBe(1);
  expect(getPlayerView(ready, "runner").own.runnerCyberPsychosis?.markers).toBe(1);
  expect(getPlayerView(ready, "corp").opponent.runnerCyberPsychosis?.markers).toBe(1);
  replay(f.corp, ready);
});

it.each([[1, "hq"], [2, "rd"], [4, "archives"], [5, "archives"], [6, "archives"]] as const)(
  "roll %i changes only the destination to %s before approach, once even with two markers",
  (roll, target) => {
    const { runner } = findCyberPsychosisRoll(roll, true);
    const ended = attemptWithCyberPsychosis(runner);
    expect(effect(runner, ended)).toMatchObject([{ dieRoll: roll, serverId: "archives", attackedServerId: target }]);
    if (target !== "archives") expect(ended.run?.attackedServerId).toBe(target);
    expect(ended.randomCounter - runner.randomCounter).toBe(1);
    expect(ended.randomDrawRecords.at(-1)?.purpose[0]).toBe(RandomPurposeCode.CyberPsychosisRunDie);
    expect(ended.runnerCyberPsychosis?.markers).toBe(2);
    expect(ended.runner.clicks).toBe(runner.runner.clicks - 1);
    replay(runner, ended);
  },
);
it("a 3 ends the paid attempt before any encounter, access, or successful-run flag", () => {
  const { runner } = findCyberPsychosisRoll(3);
  const action = getLegalActions(runner, "runner").find((a) => a.type === "start_run" && a.payload?.serverId === "archives")!;
  const quote = projectLegalActionTransitionForQuote(runner, action);
  expect(quote.state.randomCounter).toBe(runner.randomCounter);
  expect(quote.state.run?.cyberPsychosisQuoteBoundary).toBe(true);
  const ended = attemptWithCyberPsychosis(runner);
  expect(ended.run).toBeUndefined();
  expect(ended.runnerTurnFlags?.runAttemptsThisTurn).toBe(1);
  expect(ended.runnerTurnFlags?.successfulRunThisTurn).toBeFalsy();
  expect(effect(runner, ended)).toMatchObject([{ dieRoll: 3, randomEffectOutcome: "jack_out" }]);
  expect(ended.eventLog.slice(runner.eventLog.length).some((e) => e.type === "access_card")).toBe(false);
  replay(runner, ended);
});
it("removes exactly one marker per click and actually trashed cybernetic item; ordinary hardware is never offered", () => {
  const f = cyberPsychosisFixture();
  const runner = startWithCyberPsychosis(f, true);
  const choices = getLegalActions(runner, "runner").filter((a) => a.payload?.runnerAbility === "remove_runner_cyber_psychosis");
  expect(choices.map((a) => a.source)).toEqual(expect.arrayContaining([f.cyber, f.armored]));
  expect(choices.map((a) => a.source)).not.toContain(f.ordinary);
  const remove = (s: GameState, id?: string) => apply(s, "runner", (a) =>
    a.payload?.runnerAbility === "remove_runner_cyber_psychosis" && a.source === id,
  );
  const first = remove(runner, f.cyber);
  expect(first.runner.clicks).toBe(runner.runner.clicks - 1);
  expect(first.runner.heap).toContain(f.cyber);
  expect(first.runner.rig.hardware).not.toContain(f.cyber);
  expect(first.runner.rig.hardware).toContain(f.armored);
  expect(first.cardInstances[f.cyber!]!.zone).toEqual({ side: "runner", zone: "heap" });
  expect(first.runnerCyberPsychosis?.markers).toBe(1);
  const second = remove(first, f.armored);
  expect(second.runner.heap).toContain(f.armored);
  expect(second.runner.rig.hardware).toContain(f.ordinary);
  expect(second.runnerCyberPsychosis).toBeUndefined();
  replay(runner, second);
});
