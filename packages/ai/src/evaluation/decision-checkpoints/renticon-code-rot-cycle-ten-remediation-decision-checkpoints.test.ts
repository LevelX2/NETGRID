import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";

import fundExposedRemoteJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c10-01-fund-exposed-remote-seed003-d117.json";
import safeLowCreditAdvanceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c10-02-safe-low-credit-advance-seed004-d120.json";
import safeAdvanceControlJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c5-01-advance-over-passive-support-seed002-d177.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("Rent-I-Con versus CODE ROT cycle-ten remediation checkpoints", () => {
  it.each([
    [
      "funds the first exact Corporate Coup score parent instead of drawing redundant ICE",
      fundExposedRemoteJson,
      true,
      "P3",
    ],
    [
      "converts exact burst economy before the reused Corporate Coup defense draw",
      safeAdvanceControlJson,
      false,
      "P4",
    ],
    [
      "converts exact burst economy before the second Corporate Coup defense draw",
      safeLowCreditAdvanceJson,
      true,
      "P3",
    ],
  ] as const)(
    "%s",
    (_label, json, expectsDelegation, expectedPriorityClass) => {
      const checkpoint = structuredClone(
        json,
      ) as unknown as AiDecisionCheckpointV1;
      if (json === safeLowCreditAdvanceJson)
        checkpoint.expectation = {
          acceptableActions: [
            { type: "play_operation", sourceDefinitionId: 502 },
          ],
          planExecution: {
            acceptablePlanKinds: ["corp.economy"],
            acceptableCapabilities: ["develop_or_convert_corp_economy"],
          },
        };
      const result = runAiDecisionCheckpoint(checkpoint);

      expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
      expect(result.decision?.evidence).toContain(
        `plan_priority_class:${expectedPriorityClass}`,
      );
      if (expectsDelegation) {
        const { root, plan } = expectCurrentPlanBinding(
          result.input,
          result.decision!,
          {
            root: "corp.score_agenda",
            executor: "corp.economy",
          },
        );
        expect(plan.priority?.delegatedFromPlanInstanceId).toBe(
          root.instanceId,
        );
        expect(plan.priority?.parentNeedId).toBeDefined();
        const signal = (root.moduleState as { signal: { fundingGap?: number } })
          .signal;
        expect(signal.fundingGap).toBeGreaterThan(0);
      }
    },
  );
});
