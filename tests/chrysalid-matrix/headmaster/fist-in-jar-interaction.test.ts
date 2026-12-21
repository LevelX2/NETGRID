import { expect, it } from "vitest";
import { getLegalActions } from "../../../packages/engine/src/index";
import {
  fixture as fistPosition,
  finishRun as finishFistRun,
} from "../a-fist-in-the-jar/fixture";
import {
  ACADEMY,
  apply,
  assertReplay,
  beginProgramme,
  programmeOffer,
  resource,
  runOn,
} from "./fixture";

it("a real mid-programme Jar access forfeits unused actions without unlocking or spending the Runner's ordinary actions", () => {
  const f = fistPosition();
  resource(f.state, ACADEMY, "headmaster_against_jar");
  const purchased = beginProgramme(f.state);
  const started = runOn(purchased, "r1");
  const locked = finishFistRun(started, f.source);
  expect(locked.corp.archives).toContain(f.source);
  expect(locked.runnerRunDestinationLock?.serverId).toBe("r1");
  expect(
    locked.runnerTurnFlags?.distinctFortRunSequence?.usedServerIds,
  ).toEqual(["r1"]);
  const legal = getLegalActions(locked, "runner");
  expect(legal).toHaveLength(1);
  expect(legal[0]?.payload?.runnerAbility).toBe(
    "runner_distinct_fort_run_programme_forfeit",
  );
  const resolved = apply(locked, legal[0]!);
  expect(resolved.runner.clicks).toBe(purchased.runner.clicks);
  expect(resolved.runnerRunDestinationLock?.serverId).toBe("r1");
  expect(resolved.runnerTurnFlags?.distinctFortRunSequence).toBeUndefined();
  expect(resolved.eventLog.at(-1)?.publicPayload.distinctFortRunForfeited).toBe(
    2,
  );
  const ordinary = getLegalActions(resolved, "runner").filter(
    (a) => a.type === "start_run",
  );
  expect(ordinary.map((a) => a.payload?.serverId)).toEqual(["r1"]);
  assertReplay(f.state, resolved);
});

it("does not offer paid programme activation while an actual extant Jar marker admits only one fort", () => {
  const f = fistPosition();
  resource(f.state, ACADEMY, "headmaster_preexisting_jar");
  const locked = finishFistRun(runOn(f.state, "r1"), f.source);
  expect(locked.runnerRunDestinationLock?.serverId).toBe("r1");
  expect(locked.runner.clicks).toBeGreaterThanOrEqual(2);
  expect(programmeOffer(locked)).toBeUndefined();
});
