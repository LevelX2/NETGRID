import { describe, expect, it } from "vitest";

import negativeInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c6-01-negative-install-seed001-d38.json";
import saturatedSearchJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c6-02-saturated-search-seed001-d63.json";
import richCreditRepeatJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c6-03-rich-credit-repeat-seed002-d300.json";
import overflowDrawJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c6-04-overflow-draw-seed005-d202.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { applyNativeDecision } from "./native-checkpoint-position.test-support";
import type { DevelopmentState } from "../../runner/hand-development/development-types";

const FIXTURES = [
  [
    "uses the exact program tutor instead of a negative persistent install",
    negativeInstallJson,
  ],
  [
    "installs the affordable Rent-I-Con for missing Sentry coverage after search saturation",
    saturatedSearchJson,
  ],
  [
    "fills current Sentry coverage before the optional Shell Traders engine",
    richCreditRepeatJson,
  ],
  ["funds Tycho without forcing an ordinary Archives run", overflowDrawJson],
] as const;

describe("Rent-I-Con versus CODE ROT cycle-six remediation checkpoints", () => {
  it.each(FIXTURES)("%s", (_label, checkpoint) => {
    const current = structuredClone(
      checkpoint,
    ) as unknown as AiDecisionCheckpointV1;
    const result = runAiDecisionCheckpoint(current);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const state = current.engine.testOnlyGameState;
    state.eventLog = structuredClone(current.engine.eventPrefix);
    const after = applyNativeDecision(state, "runner", result.decision!);
    expect(after.runner.clicks).toBe(state.runner.clicks - 1);
    if (checkpoint === overflowDrawJson) {
      const { root, executor, action, plan } = expectCurrentPlanBinding(
        result.input,
        result.decision!,
        {
          root: "runner.develop_board_and_hand",
          executor: "runner.economy",
        },
      );
      const cards = state.runner.grip.filter(
        (id) => state.cardInstances[id]!.definitionId === 356,
      );
      expect(cards).toHaveLength(1);
      const signal = (root.moduleState as DevelopmentState).signal;
      expect(signal).toMatchObject({
        developmentId: `card:${cards[0]}`,
        definitionId: 356,
        phase: "fund",
        fundingGap: 1,
      });
      expect(signal.supportNeedId).toBeDefined();
      expect(executor.parentNeedId).toBe(signal.supportNeedId);
      expect(signal.fundingRouteActionIds).toContain(action.actionId);
      expect(plan.assessmentEvidenceCodes).toContain(
        `runner_development_funding:${signal.developmentId}`,
      );
      expect(action).toMatchObject({
        source: "basic_action",
        costs: [{ clicks: 1 }],
      });
      expect(after.runner.credits).toBe(state.runner.credits + 1);
      return;
    }
    const role =
      checkpoint === negativeInstallJson ? "breaker_wall" : "breaker_sentry";
    const { root, executor, action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.rig_and_coverage",
        target: { kind: "capability", id: role },
      },
    );
    expect(root.instanceId).toBe(executor.instanceId);
    expect(executor.moduleState).toMatchObject({
      gap: { requiredRole: role, deckHasAnswer: true },
    });
    if (checkpoint === negativeInstallJson) {
      expect(action.costs).toEqual([{ clicks: 1, credits: 1 }]);
      expect(after.runner.credits).toBe(state.runner.credits - 1);
      expect(after.runner.heap).toContain(action.source);
      expect(after.pendingChoice).toMatchObject({
        kind: "select_cards",
        side: "runner",
        sourceCardInstanceId: action.source,
        sourceCardDefinitionId: 326,
      });
    } else if (checkpoint === saturatedSearchJson) {
      expect(action.costs).toEqual([{ clicks: 1, credits: 3 }]);
      expect(state.runner.grip).toContain(action.source);
      expect(after.runner.rig.programs).toContain(action.source);
      expect(after.runner.credits).toBe(state.runner.credits - 3);
    } else {
      expect(action).toMatchObject({
        source: "basic_action",
        costs: [{ clicks: 1 }],
      });
      expect(after.runner.grip).toHaveLength(state.runner.grip.length + 1);
      expect(after.runner.grip).toContain(state.runner.stack[0]);
      expect(after.runner.credits).toBe(state.runner.credits);
    }
  });
});
