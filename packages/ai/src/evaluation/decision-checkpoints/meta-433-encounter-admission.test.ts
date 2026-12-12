import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";

import { expect, it } from "vitest";
import zeroRemote from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-433-g8-d206.json";
import zeroCentral from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-433-g9-d535.json";
import subtype from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-433-g40-d171.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { isImmediateSafetyThreatSubroutine } from "../../runtime/encounter-subroutine";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function fixture(capture: unknown) {
  const { input, runtime } = structuredClone(capture) as {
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

function expectEncounter(
  input: AiDecisionInputWithDeckCapabilities,
  serverId: "hq" | "rd" | "r1",
) {
  const { root, executor, action, plan } = expectCurrentPlanBinding(
    input,
    chooseAiAction(input),
    {
      root:
        serverId === "r1" ? "runner.contest_remote" : "runner.pressure_central",
      target: { kind: "server", id: serverId },
      executor: "runner.convert_run_window",
    },
  );
  const run = input.playerView.run!;
  expect(run.attackedServerId).toBe(serverId);
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    target: { kind: "window", id: "run:" + run.runId },
  });
  expect(plan.route).toMatchObject({
    capabilityId: "convert_active_run_window",
  });
  return action;
}

it.each([
  ["r1", zeroRemote, 150, 2],
  ["rd", zeroCentral, 138, 1],
] as const)(
  "retains the paid ETR route beside certified zero Core damage on %s",
  (serverId, capture, breakerId, credits) => {
    const input = fixture(capture);
    const ice = input.playerView.run!.encounteredIce!;
    expect(ice.effectiveRunQuote!.subroutines).toMatchObject([
      { type: "do_damage", damageType: "core", amount: 0 },
      { type: "end_the_run" },
    ]);
    const breaker = input.playerView.own.rig!.find(
      (c) => c.definitionId === breakerId,
    )!;
    expect(expectEncounter(input, serverId)).toMatchObject({
      type: "break_subroutine",
      source: breaker.instanceId,
      costs: [{ credits }],
      payload: {
        breakerId: breaker.instanceId,
        iceId: ice.instanceId,
        subroutineIndex: 1,
      },
    });
  },
);

it.each([undefined, 1, 2])(
  "preserves immediate safety for unknown or positive Core damage %s",
  (amount) => {
    expect(
      isImmediateSafetyThreatSubroutine({
        id: "damage",
        type: "do_damage",
        damageType: "core",
        ...(amount === undefined ? {} : { amount }),
      }),
    ).toBe(true);
  },
);

it("configures a breaker using its available run credit without changing ownership", () => {
  const input = fixture(subtype);
  expect(input.playerView.own.credits).toBe(0);
  expect(input.playerView.run?.badPublicityCredits).toBe(1);
  const fubar = input.playerView.own.rig!.find((c) => c.definitionId === 146)!;
  expect(expectEncounter(input, "hq")).toMatchObject({
    type: "trigger_ability",
    source: fubar.instanceId,
    payload: {
      runnerAbility: "change_icebreaker_subtype",
      cardId: fubar.instanceId,
      selectedSubtype: "sentry",
    },
  });
});

it("does not promise a paid subtype continuation when the run pool is empty", () => {
  const input = fixture(subtype);
  input.playerView.run!.badPublicityCredits = 0;
  expect(expectEncounter(input, "hq")).toMatchObject({
    type: "continue_run",
    source: "game_rule",
    costs: [],
    payload: { encounterContinue: true, encounterWillEndRun: true },
  });
});
