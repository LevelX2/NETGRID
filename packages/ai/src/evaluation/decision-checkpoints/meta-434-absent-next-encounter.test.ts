import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { encounterHasImmediateUnbrokenThreat } from "../../runtime/current-encounter";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const checkpoint: unknown = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r3-g19-d87.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

function restoredInput() {
  const { input, runtime } = structuredClone(checkpoint) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  return input;
}

it("keeps six credits instead of pumping to break a lock with no following encounter", () => {
  const input = restoredInput();
  const continuation = input.legalActions.find(
    (a) => a.type === "continue_run",
  )!;
  expect(input.playerView.own.credits).toBe(8);
  const {
    root,
    executor,
    action: chosen,
    plan,
  } = expectCurrentPlanBinding(input, chooseAiAction(input), {
    root: "runner.pressure_central",
    target: { kind: "server", id: "hq" },
    executor: "runner.convert_run_window",
  });
  const run = input.playerView.run!;
  expect(run.attackedServerId).toBe("hq");
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "window", id: "run:" + run.runId },
  });
  expect(plan).toMatchObject({
    selectedStep: { parentInstanceId: root.instanceId },
    route: { capabilityId: "convert_active_run_window" },
  });
  expect(chosen).toMatchObject({
    actionId: continuation.actionId,
    type: "continue_run",
    costs: [],
    payload: { encounterContinue: true, encounterWillEndRun: false },
  });
});

it("does not report a next-encounter-only lock as a current threat on the last ICE", () => {
  expect(encounterHasImmediateUnbrokenThreat(restoredInput())).toBe(false);
});

it("retains the lock threat when a following ICE remains", () => {
  const input = restoredInput();
  if (input.playerView.run!.position!.kind !== "ice")
    throw Error("fixture position");
  input.playerView.run!.position!.iceIndex = 1;
  expect(encounterHasImmediateUnbrokenThreat(input)).toBe(true);
});

it("retains the lock threat when the encounter can redirect to another ICE", () => {
  const input = restoredInput();
  input.playerView.run!.encounteredIce!.effectiveRunQuote!.subroutines.push({
    id: "redirect-boundary",
    type: "deflect_run",
  });
  expect(encounterHasImmediateUnbrokenThreat(input)).toBe(true);
});

it("preserves an existing full-break obligation on the current ICE", () => {
  const input = restoredInput();
  input.legalActions.find(
    (a) => a.type === "continue_run",
  )!.payload!.encounterFullBreakDamage = 1;
  expect(encounterHasImmediateUnbrokenThreat(input)).toBe(true);
});

it("preserves current damage when only the next-encounter lock lacks a target", () => {
  const input = restoredInput();
  input.playerView.run!.encounteredIce!.effectiveRunQuote!.subroutines.push({
    id: "current-damage-boundary",
    type: "do_damage",
    amount: 1,
    damageType: "net",
  });
  const continuation = input.legalActions.find(
    (a) => a.type === "continue_run",
  )!;
  const ids = [
    ...continuation.encounterSubroutineIds!,
    "current-damage-boundary",
  ];
  continuation.encounterSubroutineIds = ids;
  continuation.payload!.unbrokenSubroutineCount = ids.length;
  expect(encounterHasImmediateUnbrokenThreat(input)).toBe(true);
});

it("does not treat a broken encounter subroutine as a reason to pump", () => {
  const input = restoredInput();
  const quote = input.playerView.run!.encounteredIce!.effectiveRunQuote!;
  quote.subroutines.push({
    id: "already-broken-damage",
    type: "do_damage",
    amount: 2,
    damageType: "net",
  });
  expect(encounterHasImmediateUnbrokenThreat(input)).toBe(false);
});
