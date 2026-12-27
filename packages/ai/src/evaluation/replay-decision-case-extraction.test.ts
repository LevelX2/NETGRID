import { describe, expect, it } from "vitest";
import { containsForbiddenSemanticMarker } from "../diagnostics/semantic-redaction";
import {
  buildReplayDecisionCaseExtractionReport,
  extractReplayDecisionCaseFromTrace,
  replayDecisionCaseSplit,
  REPLAY_DECISION_CASE_EXTRACTION_SCHEMA_VERSION,
  type ReplayDecisionTraceInput,
} from "./replay-decision-case-extraction";

describe("ReplayDecisionCaseExtraction", () => {
  it("extracts side-safe replay decision cases from local trace rows", () => {
    const report = buildReplayDecisionCaseExtractionReport(
      [
        traceRow({
          matchId: "match_00ff5d28ba6a855e",
          side: "runner",
          selectedActionType: "start_run",
          planKind: "runner.contest_remote",
          traceJson: {
            selectedActionType: "start_run",
            planKind: "runner.contest_remote",
            planId: "runner-plan",
            profileId: "ai-profile",
            summary: "Contest remote while credits are sufficient.",
            facts: ["remote has visible agenda pressure", "fullGameState leak"],
            visibleReasons: ["safe visible reason"],
            warnings: ["privatePayload should redact"],
            whyNot: ["draw_card lower tempo"],
            scoreBreakdown: [
              {
                key: "tempo",
                label: "Tempo",
                value: 0.5,
                weight: 2,
                reason: "Visible tempo pressure.",
              },
            ],
            rankedAlternatives: [
              {
                rank: 1,
                selectedActionType: "start_run",
                planKind: "runner.contest_remote",
                score: 0.8,
                confidence: 0.7,
                summary: "Run remote.",
                visibleReasons: ["best payoff"],
                warnings: [],
                whyNot: [],
              },
              {
                rank: 2,
                selectedActionType: "draw_card",
                planKind: "runner.develop_hand_card",
                score: 0.2,
                confidence: 0.6,
                summary: "sessionToken leak",
                visibleReasons: [],
                warnings: [],
                whyNot: ["slower"],
              },
            ],
            actionAlternatives: [
              {
                rank: 1,
                actionId: "run-remote",
                actionType: "start_run",
                label: "sessionToken label leak",
                selected: true,
                priority: 120,
                whyChosen: ["semantic_runtime_actual", "rank:1"],
                whyNot: [],
              },
              {
                rank: 2,
                actionId: "draw",
                actionType: "draw_card",
                selected: false,
                excluded: true,
                whyChosen: [],
                whyNot: ["semantic_excluded:known_no_current_payoff"],
              },
            ],
          },
        }),
        traceRow({
          matchId: "match_6812fb0eff800ba2",
          side: "corp",
          selectedActionType: "gain_credit",
          planKind: "recover_economy",
        }),
      ],
      { sourceLabel: "unit-test", generatedAt: "2026-06-23T00:00:00.000Z" },
    );

    expect(report.schemaVersion).toBe(
      REPLAY_DECISION_CASE_EXTRACTION_SCHEMA_VERSION,
    );
    expect(report.scope).toBe("local_replay_decision_case_extraction");
    expect(report.aggregate.cases).toBe(2);
    expect(report.aggregate.bySide).toEqual({ corp: 1, runner: 1 });
    expect(report.aggregate.bySelectedActionType).toEqual({
      gain_credit: 1,
      start_run: 1,
    });
    expect(report.aggregate.discoveryCases).toBe(1);
    expect(report.aggregate.holdoutCases).toBe(1);
    expect(report.productiveUseAllowed).toBe(false);
    expect(report.noRuntimeEffect).toBe(true);
    expect(report.redactionStatus).toBe("passed");
    const discovery = report.cases.find((entry) => entry.source.matchId === "match_00ff5d28ba6a855e");
    const holdout = report.cases.find((entry) => entry.source.matchId === "match_6812fb0eff800ba2");
    expect(discovery?.split).toBe("discovery");
    expect(holdout?.split).toBe("holdout");
    expect(discovery?.observables.facts).toContain("[redacted]");
    expect(discovery?.observables.rankedAlternatives[1]?.summary).toBe(
      "[redacted]",
    );
    expect(discovery?.observables.actionAlternatives).toEqual([
      {
        rank: 1,
        actionType: "start_run",
        selected: true,
        priority: 120,
        whyChosen: ["semantic_runtime_actual", "rank:1"],
        whyNot: [],
      },
      {
        rank: 2,
        actionType: "draw_card",
        selected: false,
        excluded: true,
        whyChosen: [],
        whyNot: ["semantic_excluded:known_no_current_payoff"],
      },
    ]);
    expect(containsForbiddenSemanticMarker(report)).toBe(false);
    expect(JSON.stringify(report)).not.toContain("fullGameState leak");
    expect(JSON.stringify(report)).not.toContain("sessionToken leak");
  });

  it("counts source labels that match built-in object keys", () => {
    const report = buildReplayDecisionCaseExtractionReport([
      traceRow({ status: "constructor" }),
      traceRow({ status: "constructor", decisionIndex: 2 }),
      traceRow({ status: "__proto__", decisionIndex: 3 }),
    ]);

    expect(report.aggregate.byStatus).toEqual({
      ["__proto__"]: 1,
      constructor: 2,
    });
  });

  it("keeps extraction deterministic for the same trace anchor", () => {
    const first = extractReplayDecisionCaseFromTrace(traceRow());
    const second = extractReplayDecisionCaseFromTrace(traceRow());

    expect(first.caseId).toBe(second.caseId);
    expect(first.source.traceDigest).toBe(second.source.traceDigest);
    expect(replayDecisionCaseSplit("match_00ff5d28ba6a855e")).toBe("discovery");
    expect(replayDecisionCaseSplit("match_6812fb0eff800ba2")).toBe("holdout");
  });
});

function traceRow(
  overrides: Partial<ReplayDecisionTraceInput> = {},
): ReplayDecisionTraceInput {
  return {
    matchId: "match_00ff5d28ba6a855e",
    eventId: 1,
    mode: "human_corp_vs_runner_ai",
    status: "finished",
    createdAt: "2026-06-23T00:00:00.000Z",
    stateVersion: 12,
    matchVersion: 1,
    side: "runner",
    turn: 3,
    decisionIndex: 4,
    selectedActionId: "action-1",
    selectedActionType: "start_run",
    planKind: "runner.contest_remote",
    score: 0.8,
    confidence: 0.7,
    traceJson: {
      selectedActionType: "start_run",
      planKind: "runner.contest_remote",
      facts: ["visible fact"],
    },
    ...overrides,
  };
}
