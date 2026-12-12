import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyAction } from "@netgrid/engine";
import { describe, expect, it } from "vitest";

import runningInterferenceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-414365-01-running-interference-not-economy-d32.json";
import immediateTagRemovalJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-414365-02-data-raven-immediate-tag-control-d52.json";
import dataRavenCounterRemovalJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-414365-03-data-raven-counter-removal-d54.json";
import knownDataRavenRunJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-414365-04-known-data-raven-run-denial-d59.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 414365 runner run-safety checkpoints", () => {
  it("does not score Running Interference as economy development", () => {
    expectCheckpointToPass(fixture(runningInterferenceJson));
  });

  it.each([
    ["immediate tag", immediateTagRemovalJson, "tag"],
    ["persistent counter", dataRavenCounterRemovalJson, "counter"],
    ["known unbreakable HQ", knownDataRavenRunJson, "counter-or-draw"],
  ] as const)("handles Data Raven at %s", (_label, json, goal) => {
    const cp = fixture(json);
    const { input, decision, selectedAction } = expectCheckpointToPass(cp);
    const before = cp.engine.testOnlyGameState;
    const state = structuredClone(before);
    state.eventLog = structuredClone(cp.engine.eventPrefix);
    const result = applyAction(state, {
      matchId: before.matchId,
      side: "runner",
      actionId: selectedAction!.actionId,
      clientKnownStateVersion: before.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    const after = result.state;
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    if (goal === "counter-or-draw") {
      const hq = input.playerView.servers.find((s) => s.id === "hq")!;
      expect(hq.ice).toContainEqual(
        expect.objectContaining({ definitionId: 448, rezzed: true }),
      );
      expect(input.legalActions).toContainEqual(
        expect.objectContaining({
          type: "start_run",
          payload: expect.objectContaining({ serverId: "hq" }),
        }),
      );
      expect(after.run).toBeUndefined();
      if (selectedAction!.type === "draw_card") {
        expect(selectedAction).toMatchObject({
          source: "basic_action",
          costs: [{ clicks: 1 }],
        });
        expect(after.runner.grip).toHaveLength(before.runner.grip.length + 1);
        return;
      }
    }
    const { root, executor, action, plan } = expectCurrentPlanBinding(
      input,
      decision!,
      {
        root: "runner.defense_and_recovery",
        target: { kind: "player", id: "runner" },
      },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    expect(plan.route).toMatchObject({
      capabilityId:
        goal === "tag"
          ? "remove_active_tags"
          : "remove_persistent_runner_hazard_counter",
    });
    const credits = goal === "tag" ? 2 : 1;
    expect(action.costs).toEqual([{ clicks: 1, credits }]);
    expect(after.runner.credits).toBe(before.runner.credits - credits);
    if (goal === "tag") {
      expect(action.source).toBe("basic_action");
      expect(before.runner.tags).toBe(1);
      expect(after.runner.tags).toBe(0);
    } else {
      const source = action.source!;
      expect(action.payload).toMatchObject({
        cardId: source,
        sourceDefinitionId: 448,
        counterType: "trace_tag_counter",
        removeCounterAmount: 1,
      });
      expect(before.cardInstances[source]!.counters?.trace_tag_counter).toBe(1);
      expect(
        after.cardInstances[source]!.counters?.trace_tag_counter ?? 0,
      ).toBe(0);
      expect(after.runner.tags).toBe(before.runner.tags);
    }
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1) {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
  return result;
}
