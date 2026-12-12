import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyNativeDecision } from "./native-checkpoint-position.test-support";
import { describe, expect, it } from "vitest";

import advanceOverPassiveSupportJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c5-01-advance-over-passive-support-seed002-d177.json";
import fundUnsafeWindowJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c5-02-fund-unsafe-window-seed005-d295.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

const FIXTURES = [
  [
    "converts exact burst economy before the committed scoreline draw",
    advanceOverPassiveSupportJson,
  ],
  [
    "converts exact economy before advancing into a known protection gap",
    fundUnsafeWindowJson,
  ],
] as const;

describe("Rent-I-Con versus CODE ROT cycle-five remediation checkpoints", () => {
  it.each(FIXTURES)("%s", (_label, checkpoint) => {
    const current = structuredClone(
      checkpoint,
    ) as unknown as AiDecisionCheckpointV1;
    const result = runAiDecisionCheckpoint(current);

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const state = current.engine.testOnlyGameState;
    state.eventLog = structuredClone(current.engine.eventPrefix);
    const source = result.selectedAction!.source!;
    const { root, executor, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "corp.economy",
        target: { kind: "card", id: source },
      },
    );
    expect(executor.instanceId).toBe(root.instanceId);
    expect(state.corp.hq).toContain(source);
    const gain = checkpoint === advanceOverPassiveSupportJson ? 3 : 2;
    expect(action).toMatchObject({
      costs: [{ clicks: 1, credits: 0 }],
      payload: { gainCreditsAmount: gain },
    });
    const after = applyNativeDecision(state, "corp", result.decision!);
    expect(after.corp.clicks).toBe(state.corp.clicks - 1);
    expect(after.corp.credits).toBe(state.corp.credits + gain);
    expect(after.cardInstances[source]!.zone.zone).toBe("archives");
  });
});
