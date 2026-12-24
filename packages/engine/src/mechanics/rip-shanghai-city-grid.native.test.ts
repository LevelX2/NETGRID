import { getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { RandomPurposeCode, type GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../test-fixtures/index-test-helpers";
import { projectLegalActionTransitionForQuote } from "../game/action-quote-projection";
import { attemptWithCyberPsychosis, findCyberPsychosisRoll } from "../../../../tests/cards/cyber-psychosis/fixture";
import { shanghai } from "../../../../tests/cards/shanghai-loop/fixture";

import { enterShanghai, reachShanghaiPass, shanghaiFixture, shanghaiRoll } from "../../../../tests/cards/shanghai-loop/fixture";
const dice = (s: GameState) => s.eventLog.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
  .filter((e) => e.reason === "corp_fort_last_ice_loop");
const replay = (initial: GameState, result: GameState) => {
  expect(validateGameState(result).ok).toBe(true);
  expect(replayEvents(initial, result.eventLog.slice(initial.eventLog.length)).actualFinalStateHash).toBe(hashState(result));
};

it("loops the existing run to its outermost ICE after the last actual pass on 1, adding a paid jack-out", () => {
  const f = shanghaiRoll(1);
  const started = enterShanghai(f.state);
  const first = reachShanghaiPass(started, 1);
  expect(dice(first)).toHaveLength(0);
  const after = reachShanghaiPass(first, 2);
  expect(after.run!.runId).toBe(started.run!.runId);
  expect(after.run!.position).toEqual({ kind: "ice", serverId: "r1", iceIndex: 1 });
  expect(after.run!.approachedIceId).toBe(f.ice[1]);
  expect(after.run!.successful).toBe(false);
  expect(after.runner.credits).toBe(first.runner.credits);
  expect(after.runnerTurnFlags?.runAttemptsThisTurn).toBe(1);
  expect(dice(after)).toMatchObject([{ dieRoll: 1, serverId: "r1", amount: 4, randomEffectOutcome: "restart_outermost" }]);
  expect(after.randomDrawRecords.at(-1)?.purpose).toEqual([RandomPurposeCode.FortLastIceLoopDie, f.region, started.run!.runId, 2]);
  const leave = getLegalActions(after, "runner").find((a) => a.type === "jack_out")!;
  expect(leave.costs).toEqual([{ credits: 4 }]);
  const ended = apply(after, "runner", (a) => a.actionId === leave.actionId);
  expect(ended.runner.credits).toBe(after.runner.credits - 4);
  expect(ended.run).toBeUndefined();
  expect(dice(ended)).toHaveLength(1);
  replay(f.state, ended);
});

it("rolls on a subsequent last pass too, without stacking the same region's surcharge or starting a new run", () => {
  const f = shanghaiRoll(1, true);
  const after = reachShanghaiPass(enterShanghai(f.state), 4);
  expect(after.run!.position).toMatchObject({ kind: "ice", iceIndex: 1 });
  expect(after.runnerTurnFlags?.runAttemptsThisTurn).toBe(1);
  expect(dice(after).map((e) => e.dieRoll)).toEqual([1, 1]);
  expect(after.run!.jackOutAdditionalCostForRun).toBe(4);
  expect(after.randomCounter - f.state.randomCounter).toBe(2);
  replay(f.state, after);
});
it("does not interrupt on a miss, an unrezzed region, or a run with no ICE", () => {
  const f = shanghaiRoll(2);
  const after = reachShanghaiPass(enterShanghai(f.state), 2);
  expect(dice(after)).toMatchObject([{ dieRoll: 2, randomEffectOutcome: "none" }]);
  expect(after.run!.position).toEqual({ kind: "server", serverId: "r1" });
  expect(after.run!.jackOutAdditionalCostForRun).toBeUndefined();
  const hidden = shanghaiFixture(0, 2, false);
  expect(dice(reachShanghaiPass(enterShanghai(hidden.state), 2))).toHaveLength(0);
  const empty = shanghaiFixture(0, 0);
  expect(dice(enterShanghai(empty.state))).toHaveLength(0);
  expect(getPlayerView(after, "corp").run!.attackedServerId).toBe("r1");
});


it("binds the pass after Cyber-Psychosis redirects the run, not to the initially declared Archives", () => {
  const { runner: initial } = findCyberPsychosisRoll(1);
  addRezzedCorpRootForTest(initial, shanghai, "hq", "shanghai-after-cyber");
  const hq = initial.corp.servers.find((s) => s.id === "hq")!;
  for (const id of hq.ice) {
    initial.cardInstances[id]!.rezzed = false;
    initial.cardInstances[id]!.faceup = false;
  }
  const redirected = attemptWithCyberPsychosis(initial);
  expect(redirected.run!.attackedServerId).toBe("hq");
  const passed = reachShanghaiPass(redirected, 1);
  expect(dice(passed)).toMatchObject([{ serverId: "hq" }]);
  expect(passed.randomDrawRecords.slice(initial.randomCounter).map((r) => r.purpose[0])).toEqual(
    [RandomPurposeCode.CyberPsychosisRunDie, RandomPurposeCode.FortLastIceLoopDie],
  );
  replay(initial, passed);
});

it("adds four to another run surcharge and does not roll during a private projection", () => {
  const f = shanghaiRoll(1);
  let before = reachShanghaiPass(enterShanghai(f.state), 1);
  for (let n = 0; before.timingPoint !== "run.approach_ice" && n < 8; n++) {
    before = apply(before, before.activeSide, (a) => a.type === "continue_run" || a.type === "decline_rez");
  }
  expect(before.timingPoint).toBe("run.approach_ice");
  before.run!.jackOutAdditionalCostForRun = 2;
  const pass = getLegalActions(before, before.activeSide).find((a) => a.type === "decline_rez")!;
  expect(pass).toBeDefined();
  const simulated = projectLegalActionTransitionForQuote(before, pass);
  expect(simulated.state.randomCounter).toBe(before.randomCounter);
  expect(simulated.state.run?.lastIceLoopQuoteBoundary).toBe(true);
  const actual = apply(before, pass.side, (a) => a.actionId === pass.actionId);
  expect(actual.run?.jackOutAdditionalCostForRun).toBe(6);
  expect(getLegalActions(actual, "runner").find((a) => a.type === "jack_out")?.costs).toEqual([{ credits: 6 }]);
  replay(before, actual);
});
