import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const checkpoint: unknown = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-g17-d80.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

function inputWithCredits(credits: number) {
  const { input, runtime } = structuredClone(checkpoint) as unknown as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
  input.playerView.own.credits = credits;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  return input;
}

function expectPumpDecision(
  input: AiDecisionInputWithDeckCapabilities,
  pump: boolean,
) {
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

  if (pump) {
    const ice = run.encounteredIce!;
    expect(ice.definitionId).toBe(470);
    expect(chosen).toMatchObject({
      type: "pump_breaker",
      costs: [{ credits: 2 }],
      payload: {
        iceId: ice.instanceId,
        breakerId: chosen.source,
        pumpStrengthAmount: 1,
      },
    });
  } else
    expect(chosen).toMatchObject({
      type: "continue_run",
      source: "game_rule",
      costs: [],
      payload: { encounterContinue: true, encounterWillEndRun: false },
    });
}

it.each([8, 9])(
  "rejects four two-credit pumps when %i credits cannot also fund a break",
  (credits) => {
    expectPumpDecision(inputWithCredits(credits), false);
  },
);
it("retains a funded damage-mitigation pump under the same run owner", () => {
  expectPumpDecision(inputWithCredits(10), true);
});
it("includes a spendable run credit in the complete pump and break budget", () => {
  const input = inputWithCredits(9);
  input.playerView.run!.badPublicityCredits = 1;
  expectPumpDecision(input, true);
});
it.each([10, 11])(
  "charges the Engine's additional break fee after pumping with %i credits",
  (credits) => {
    const input = inputWithCredits(credits);
    const encountered = input.playerView.run!.encounteredIce!;
    encountered.effectiveRunQuote!.breakSubroutineAdditionalCostPerSubroutine = 1;
    const onServer = input.playerView.servers
      .flatMap((s) => s.ice)
      .find((c) => c.instanceId === encountered.instanceId)!;
    onServer.effectiveRunQuote!.breakSubroutineAdditionalCostPerSubroutine = 1;
    expectPumpDecision(input, credits === 11);
  },
);
