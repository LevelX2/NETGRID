import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";

import runStartJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5a14-089-visible-damage-floor-run-start.json";
import jackOutJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-5a14-096-visible-damage-floor-jack-out.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 5a14 runner visible damage hand floor checkpoints", () => {
  it("does not start the optional remote run below the confirmed damage floor", () => {
    const result = runAiDecisionCheckpoint(
      structuredClone(runStartJson) as unknown as AiDecisionCheckpointV1,
    );

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const input = result.input;
    const run = input.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    )!;
    expect(run).toMatchObject({
      source: "basic_action",
      expiresAtStateVersion: input.playerView.stateVersion,
    });
    expect(result.decision?.actionId).not.toBe(run.actionId);
    const { root, action } = expectCurrentPlanBinding(input, result.decision!, {
      root: "runner.defense_and_recovery",
    });
    expect(action).toMatchObject({
      type: "draw_card",
      source: "basic_action",
      costs: [{ clicks: 1 }],
    });
    expect(input.playerView.own.gripOrHq).toHaveLength(3);
    expect(root.moduleState).toMatchObject({
      phase: "build_hand_buffer",
      signals: {
        handSize: 3,
        minimumHandBuffer: 4,
        handBufferActionIds: expect.arrayContaining([action.actionId]),
      },
    });
  });

  it("jacks out under the existing run executor if the unsafe route was entered", () => {
    const result = runAiDecisionCheckpoint(
      structuredClone(jackOutJson) as unknown as AiDecisionCheckpointV1,
    );

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);

    const {
      root: parent,
      executor,
      action,
      plan,
    } = expectCurrentPlanBinding(result.input, result.decision!, {
      root: "runner.contest_remote",
      executor: "runner.convert_run_window",
      target: { kind: "server", id: "r1" },
    });
    const run = result.input.playerView.run!;
    expect(run.attackedServerId).toBe("r1");
    expect(executor).toMatchObject({
      parentInstanceId: parent.instanceId,
      target: { kind: "window", id: `run:${run.runId}` },
    });
    expect(plan.selectedStep?.parentInstanceId).toBe(parent.instanceId);
    expect(action).toMatchObject({
      type: "jack_out",
      source: "game_rule",
      costs: [],
    });
    expect(
      result.input.legalActions.some((a) => a.type === "continue_run"),
    ).toBe(true);
    const ice = result.input.playerView.servers.find(
      (s) => s.id === run.attackedServerId,
    )!.ice[0]!;
    expect(run.position).toMatchObject({ kind: "ice", iceIndex: 0 });
    expect(ice).toMatchObject({ definitionId: 446, rezzed: true });
    const reason = plan.assessmentEvidenceCodes.find((c) =>
      c.startsWith(
        "runner_visible_ice_damage_below_required_hand_floor_requires_jack_out|",
      ),
    );
    expect(reason?.split("|")).toEqual(
      expect.arrayContaining([
        `ice:${ice.instanceId}`,
        "subroutine:0",
        "damage_type:net",
        "damage:3",
        "hand:3",
        "required_floor:4",
        "affordable_break:false",
      ]),
    );
  });
});
