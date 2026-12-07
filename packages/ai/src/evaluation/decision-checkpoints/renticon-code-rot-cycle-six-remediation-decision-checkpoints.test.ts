import { describe, expect, it } from "vitest";

import negativeInstallJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c6-01-negative-install-seed001-d38.json";
import saturatedSearchJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c6-02-saturated-search-seed001-d63.json";
import richCreditRepeatJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c6-03-rich-credit-repeat-seed002-d300.json";
import overflowDrawJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-renticon-code-rot-c6-04-overflow-draw-seed005-d202.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";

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
    const current = structuredClone(checkpoint) as unknown as AiDecisionCheckpointV1;
    if (checkpoint === negativeInstallJson) current.expectation.planExecution!.acceptableCapabilities = ["search_answer_breaker_wall"];
    if (checkpoint === saturatedSearchJson) current.expectation.planExecution!.acceptableCapabilities = ["install_breaker_sentry"];
    if (checkpoint === richCreditRepeatJson) current.expectation = {
      acceptableActions: [{ type: "draw_card" }], forbiddenActions: [{ type: "gain_credit" }],
      planExecution: { acceptablePlanKinds: ["runner.rig_and_coverage"], acceptableCapabilities: ["draw_for_answer_breaker_sentry"] },
    };
    const result = runAiDecisionCheckpoint(current);

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    if (checkpoint === negativeInstallJson || checkpoint === richCreditRepeatJson) {
      const leaf = result.decision!.decisionDebug!.planFirstDecision!.leafExecutorInstanceId;
      expect(residentPlanPortfolioSnapshot(result.input)!.instances.find(p => p.instanceId === leaf)!.moduleState)
        .toMatchObject({ gap: { requiredRole: checkpoint === negativeInstallJson ? "breaker_wall" : "breaker_sentry", deckHasAnswer: true } });
    }
  });
});
