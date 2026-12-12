import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function checkpoint() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r15-information-continuation.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
}

function decide(cp: ReturnType<typeof checkpoint>) {
  restoreAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const result = chooseAiAction(cp.input);
  return {
    result,
    action: cp.input.legalActions.find(
      (action) => action.actionId === result.actionId,
    ),
  };
}

it("converts the exact information parent to access once the revealed path fits credits and hand", () => {
  const cp = checkpoint();
  const { result, action } = decide(cp);
  expect(action?.type).toBe("break_subroutine");
  const {
    root,
    executor,
    action: chosen,
    plan,
  } = expectCurrentPlanBinding(cp.input, result, {
    root: "runner.pressure_central",
    target: { kind: "server", id: "rd" },
    executor: "runner.convert_run_window",
  });
  const run = cp.input.playerView.run!;
  expect(run.attackedServerId).toBe("rd");
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "window", id: "run:" + run.runId },
  });
  expect(plan).toMatchObject({
    selectedStep: { parentInstanceId: root.instanceId },
    route: { capabilityId: "convert_active_run_window" },
  });
  const ice = run.encounteredIce!;
  expect(ice.definitionId).toBe(449);
  expect(chosen).toMatchObject({
    type: "break_subroutine",
    costs: [{ credits: 2 }],
    payload: {
      iceId: ice.instanceId,
      breakerId: chosen.source,
      subroutineIndex: 0,
    },
  });
});

it.each([0, 1])(
  "retains the information boundary when %i hand cards do not cover the inner damage floor",
  (handCount) => {
    const cp = checkpoint();
    cp.input.playerView.own.gripOrHq = cp.input.playerView.own.gripOrHq.slice(
      0,
      handCount,
    );
    expect(decide(cp).action?.type).not.toBe("break_subroutine");
  },
);

it("retains the information boundary when the full known path cannot be paid", () => {
  const cp = checkpoint();
  cp.input.playerView.own.credits = 5;
  expect(decide(cp).action?.type).not.toBe("break_subroutine");
});
