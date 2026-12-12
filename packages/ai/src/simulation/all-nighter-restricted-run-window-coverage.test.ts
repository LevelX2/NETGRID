import { describe, expect, it } from "vitest";

import allNighterJson from "../../../../data/scenarios/ai-decision-checkpoints/cp-82b2-01-all-nighter-rd-bonus-d5.json";
import type { AiDecisionCheckpointV1 } from "../evaluation/decision-checkpoints/checkpoint-types";
import { runAiDecisionCheckpoint } from "../evaluation/decision-checkpoints/checkpoint-runner";

describe("All-Nighter restricted run-window plan-first coverage", () => {
  it("keeps the captured Engine window bound to its exact profitable bonus-run target", () => {
    const checkpoint = structuredClone(
      allNighterJson,
    ) as unknown as AiDecisionCheckpointV1;

    const result = runAiDecisionCheckpoint(checkpoint);

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const bonus = result.input.legalActions.filter(
      (a) =>
        a.type === "start_run" &&
        a.payload?.bonusRunSource === 288 &&
        a.payload.bonusRunNoClick === true,
    );
    expect(bonus.map((a) => a.payload?.serverId)).toEqual(
      expect.arrayContaining(["archives", "rd"]),
    );
    expect(result.selectedAction).toMatchObject({
      type: "start_run",
      costs: [],
      payload: { serverId: "rd", bonusRunSource: 288, bonusRunNoClick: true },
    });
    expect(
      result.decision?.decisionDebug?.planFirstDecision?.route,
    ).toMatchObject({
      actionId: result.selectedAction!.actionId,
      capabilityId: "continue_engine_restricted_run_sequence",
    });
  });
});
