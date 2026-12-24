import { describe, expect, it } from "vitest";

import { serializeAiPlanFirstDecisionVisibleJsonExport } from "../../app/ai-plan-first-decision-export";
import type { AiDecisionDebugTrace } from "../../app/maintenance";

describe("AI plan-first decision export", () => {
  it("exports the structured authority contract without legacy score semantics", () => {
    const output = serializeAiPlanFirstDecisionVisibleJsonExport(
      trace(),
      "2026-07-26T12:00:00.000Z",
    );
    const parsed = JSON.parse(output) as { display: Record<string, unknown> };

    expect(parsed).toMatchObject({
      mode: "trace",
      source: { matchId: "match-plan-first", side: "corp", stateVersion: 7 },
    });
    expect(parsed.display).toMatchObject({
      contractStatus: "plan_first",
      selectedLegalAction: { actionId: "corp.draw", actionType: "draw_card", label: "Karte ziehen" },
      whyNot: [expect.objectContaining({ actionId: "corp.install", reason: "not_selected" })],
      planFirstDecision: {
        selectionAuthority: "resident_plan_instance",
        rootPlanInstanceId: "plan:corp.score_agenda:general",
        leafExecutorInstanceId: "plan:corp.economy:score-material",
        executionOrigin: { commitmentId: "commitment:corp:turn:2" },
        selectedStep: { stepId: "draw_score_material" },
        route: { actionId: "corp.draw" },
      },
    });
    expect(output).not.toContain("Synthetic Hidden Opponent Card");
    expect(output).not.toContain("fixture-secret-token");
    expect(output).not.toMatch(
      /actionRanking|semanticActionRanking|Plan-Zuschlag|TacticalPlan|rawScoreWinner/,
    );
  });
});

function trace(): AiDecisionDebugTrace {
  return {
    matchId: "match-plan-first",
    eventId: 8,
    stateVersion: 7,
    matchVersion: 8,
    side: "corp",
    turn: 2,
    decisionIndex: 3,
    selectedActionId: "corp.draw",
    selectedActionType: "draw_card",
    planKind: "corp.economy",
    confidence: 1,
    createdAt: "2026-07-26T11:59:00.000Z",
    schemaVersion: "ai-decision-trace-v1",
    meta: {},
    detail: {
      privatePayload: { title: "Synthetic Hidden Opponent Card", sessionToken: "fixture-secret-token" },
      selectedActionId: "corp.draw",
      selectedActionType: "draw_card",
      actionAlternatives: [
        {
          rank: 1,
          actionId: "corp.draw",
          actionType: "draw_card",
          label: "Karte ziehen",
          selected: true,
        },
        { actionId: "corp.install", actionType: "install_card", label: "Alternative installieren", selected: false, whyNot: ["not_selected"] },
      ],
      planFirstDecision: {
        schemaVersion: "ai-plan-first-decision-debug-v1",
        stateVersion: 7,
        lane: "plan",
        selectionAuthority: "resident_plan_instance",
        rootPlanInstanceId: "plan:corp.score_agenda:general",
        leafExecutorInstanceId: "plan:corp.economy:score-material",
        executionOrigin: {
          rootPlanInstanceId: "plan:corp.score_agenda:general",
          leafPlanInstanceId: "plan:corp.economy:score-material",
          commitmentId: "commitment:corp:turn:2",
          side: "corp",
          windowKind: "main_action",
          windowId: "corp_action:7",
          stateVersion: 7,
          timingPoint: "corp_action",
        },
        selectedStep: {
          planInstanceId: "plan:corp.economy:score-material",
          stepId: "draw_score_material",
          parentInstanceId: "plan:corp.score_agenda:general",
          needId: "score-material:general",
        },
        selectedPlan: {
          instanceId: "plan:corp.economy:score-material",
          dedupeKey: "score-material:general",
          moduleId: "corp.economy",
          moduleVersion: "1",
          viability: "ready",
          portfolioRole: "foreground",
          executionState: "executor",
          persistencePolicy: "flexible_support",
          phase: "draw_for_parent",
          milestone: "open",
          parentInstanceId: "plan:corp.score_agenda:general",
          parentNeedId: "score-material:general",
          openNeedIds: [],
          blockers: [],
          evidenceCodes: ["exact_parent_need"],
        },
        priority: {
          requestedClass: "P5",
          effectiveClass: "P5",
          reasonCode: "required_parent_support",
          horizon: "current_turn",
          readiness: "executable_now",
          intentFit: "aligned",
          validationReasonCodes: ["priority_claim_accepted"],
          delegatedFromPlanInstanceId: "plan:corp.score_agenda:general",
          parentNeedId: "score-material:general",
        },
        route: {
          planInstanceId: "plan:corp.economy:score-material",
          stepId: "draw_score_material",
          capabilityId: "draw_card",
          purpose: "Satisfy exact score-material need",
          actionId: "corp.draw",
          actionType: "draw_card",
          semanticActionType: "economy.draw",
          stateVersion: 7,
        },
        strategicContext: {
          authority: "diagnostic_only",
          primaryStrategyId: "corp.remote_scoring",
          phase: "convert",
          intentFit: "aligned",
          signals: [],
        },
        engineQuoteEvidence: { status: "not_reported", evidenceCodes: [] },
        assessmentEvidenceCodes: ["exact_parent_need"],
        dispositions: [],
        portfolio: [],
      },
    },
  };
}
