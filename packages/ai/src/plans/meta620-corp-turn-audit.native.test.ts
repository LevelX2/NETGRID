import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "./resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

it("records the real Corp candidate and end-state audit without changing its selected route", () => {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../data/scenarios/ai-decision-checkpoints/cp-meta620-corp-turn-audit.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(Object.values(cp.validation).every(Boolean)).toBe(true);
  const dto = buildAiDecisionInputDto(cp.input);
  const input = { ...cp.input, ...dto };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  const before = JSON.stringify(input.playerView);
  const result = chooseAiAction(input);
  expect(result.actionId).toBe(cp.expectedSelection.actionId);
  expect(
    dto.legalActions.find((action) => action.actionId === result.actionId),
  ).toMatchObject({
    type: "install_card",
    source: cp.expectedSelection.sourceCardInstanceId,
    payload: {
      cardId: cp.expectedSelection.sourceCardInstanceId,
      serverId: "rd",
      placement: "ice",
    },
  });
  expect(
    dto.playerView.own.gripOrHq.find(
      (card) => card.instanceId === cp.expectedSelection.sourceCardInstanceId,
    ),
  ).toMatchObject({ definitionId: 15, title: "Glacier" });
  expect(result.fallbackUsed).toBe(false);
  expect(result.timeoutUsed).toBe(false);
  const plan = result.decisionDebug!.planFirstDecision!;
  expect(plan.rootPlanInstanceId).toBe(cp.expectedSelection.root);
  expect(plan.leafExecutorInstanceId).toBe(cp.expectedSelection.executor);
  expect(plan.route).toMatchObject({
    actionId: result.actionId,
    stateVersion: 3,
  });
  const audit = plan.turnPlanning!;
  expect(audit.candidateAudit).toEqual({
    schemaVersion: "ai-turn-planning-candidate-audit-v1",
    provenance: "persisted_at_decision",
  });
  expect(audit.heads.length).toBeGreaterThan(1);
  expect(audit.heads.every((head) => head.assessment !== undefined)).toBe(true);
  expect(
    audit.heads.find((head) => head.actionId === result.actionId),
  ).toMatchObject({
    selectedInLine: true,
    assessment: {
      readiness: "executable_now",
      effectivePriorityClass: expect.stringMatching(/^P[1-6]$/),
      resourceGaps: expect.any(Array),
      blockers: expect.any(Array),
    },
  });
  // The P6 residual-credit head remains in the audit, but depends on the P3
  // installation and cannot start another line before its projection boundary.
  const residualCredit = dto.legalActions.find(
    (action) =>
      action.type === "gain_credit" && action.source === "basic_action",
  );
  expect(residualCredit).toBeDefined();
  expect(audit.heads).toContainEqual(
    expect.objectContaining({
      actionId: residualCredit!.actionId,
      selectedInLine: false,
      assessment: expect.objectContaining({
        readiness: "executable_now",
        effectivePriorityClass: "P6",
        evidenceCodes: expect.arrayContaining([
          "corp_non_strategic_residual_capacity_use",
        ]),
      }),
    }),
  );
  const selectedLine = audit.consideredLines!.find(
    (line) => line.firstActionId === result.actionId,
  )!;
  expect(selectedLine).toMatchObject({
    priorityClass: "P3",
    projectedEndState: {
      creditMinimum: expect.any(Number),
      creditMaximum: expect.any(Number),
      unrestrictedActionMinimum: expect.any(Number),
      unrestrictedActionMaximum: expect.any(Number),
      handMinimum: expect.any(Number),
      handMaximum: expect.any(Number),
    },
  });
  expect(selectedLine.projectedEndState!.creditMinimum).toBeLessThanOrEqual(
    selectedLine.projectedEndState!.creditMaximum,
  );
  expect(
    selectedLine.projectedEndState!.unrestrictedActionMinimum,
  ).toBeGreaterThanOrEqual(0);
  expect(
    selectedLine.projectedEndState!.unrestrictedActionMaximum,
  ).toBeLessThan(input.playerView.own.clicks);
  expect(selectedLine.projectedEndState!.handMinimum).toBeLessThan(
    input.playerView.own.gripOrHq.length,
  );
  for (const line of audit.consideredLines!) {
    expect(line.projectedEndState).toMatchObject({
      creditMinimum: expect.any(Number),
      creditMaximum: expect.any(Number),
      unrestrictedActionMinimum: expect.any(Number),
      unrestrictedActionMaximum: expect.any(Number),
      handMinimum: expect.any(Number),
      handMaximum: expect.any(Number),
    });
    expect(line.priorityClass).toMatch(/^P[1-6]$/);
    expect(line.partitionKey).toEqual(expect.any(String));
  }
  expect(JSON.stringify(input.playerView)).toBe(before);
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
});
