import { expect, it } from "vitest";
import { getLegalActions, hashState, replayEvents } from "../../index";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { addInstalledRunnerProgramForTest } from "../../test-fixtures/index-test-helpers";
import { gravekeeperFixture } from "../../../../../tests/cards/gravekeeper/fixture";

it("Gravekeeper's three newly placed RIP markers become Signal Lock's actual paid choice on a later run", () => {
  const f = gravekeeperFixture({ signalLock: true, copies: 1 });
  f.state.runner.credits = 7;
  f.state.corp.credits = 4;
  const raptor = addInstalledRunnerProgramForTest(
    f.state,
    266,
    "group_two_raptor",
  );
  const marked = applyChoice(f.access(), "corp", `card_${f.targets[0]}`);
  expect(marked.cardInstances[f.targets[0]!]!.counters?.rip).toBe((f.state.cardInstances[f.targets[0]!]!.counters?.rip ?? 0) + 3);
  const finished = apply(marked, "runner", (a) => a.type === "decline_trash");
  const approached = apply(
    finished,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const signalIce = f.state.corp.servers
    .find((s) => s.id === "hq")!
    .ice.find((id) => f.state.cardInstances[id]!.definitionId === 1140)!;
  const encountered = apply(
    approached,
    "corp",
    (a) => a.type === "rez_ice" && a.source === signalIce,
  );
  expect(
    encountered.cardInstances[encountered.run!.encounteredIceId!]!.definitionId,
  ).toBe(1140);
  const broken = apply(
    encountered,
    "runner",
    (a) =>
      a.type === "break_subroutine" &&
      a.source === raptor &&
      a.payload?.subroutineIndex === 1,
  );
  const passed = apply(broken, "runner", (a) => a.type === "continue_run");
  const fee = getLegalActions(passed, "runner").find(
    (a) => a.type === "jack_out",
  )!;
  expect(fee?.costs).toEqual([{ credits: 5 }]);
  const stopped = apply(passed, "runner", (a) => a.type === "jack_out");
  expect(stopped.run).toBeUndefined();
  expect(stopped.runner.credits).toBe(0);
  expect(
    replayEvents(f.state, stopped.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(stopped));
});
