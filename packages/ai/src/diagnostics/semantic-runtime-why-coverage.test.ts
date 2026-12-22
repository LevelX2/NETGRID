import type { AiDecisionDebug } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { containsForbiddenSemanticMarker } from "./semantic-redaction";
import {
  buildSemanticRuntimeWhyCoverageReport,
  renderSemanticRuntimeWhyCoverageMarkdown,
  SEMANTIC_RUNTIME_WHY_COVERAGE_SCHEMA_VERSION,
} from "./semantic-runtime-why-coverage";

describe("SemanticRuntimeWhyCoverage", () => {
  it("summarizes why coverage without becoming a runtime consumer", () => {
    const report = buildSemanticRuntimeWhyCoverageReport([
      decisionDebug({
        whyNot: ["alternative:draw_card:semantic_score_below_selected"],
        detailSections: [
          {
            id: "runtime_why_not",
            title: "Runtime Why Not",
            items: ["alternative:draw_card:semantic_score_below_selected"],
          },
        ],
        actionAlternatives: [
          {
            rank: 1,
            actionId: "gain",
            actionType: "gain_credit",
            selected: true,
            whyChosen: ["semantic_runtime_actual"],
          },
          {
            rank: 2,
            actionId: "draw",
            actionType: "draw_card",
            selected: false,
            whyNot: ["semantic_score_below_selected"],
          },
        ],
        rankedAlternatives: [
          {
            rank: 1,
            selectedActionType: "gain_credit",
            whyNot: ["selected_action"],
          },
          {
            rank: 2,
            selectedActionType: "draw_card",
            whyNot: ["semantic_score_below_selected"],
          },
        ],
      }),
      decisionDebug({
        actionAlternatives: [
          {
            rank: 1,
            actionId: "gain-again",
            actionType: "gain_credit",
            selected: true,
          },
          {
            rank: 2,
            actionId: "run",
            actionType: "start_run",
            selected: false,
          },
        ],
      }),
    ]);

    expect(report).toMatchObject({
      schemaVersion: SEMANTIC_RUNTIME_WHY_COVERAGE_SCHEMA_VERSION,
      scope: "semantic_runtime_why_coverage_report_only",
      auditStatus: "incomplete",
      sampleCount: 2,
      decisionsRequiringWhyNot: 2,
      decisionsNotRequiringWhyNot: 0,
      decisionsWithTopLevelWhyNot: 1,
      decisionsMissingTopLevelWhyNot: 1,
      decisionsWithRuntimeWhyNotSection: 1,
      decisionsMissingRuntimeWhyNotSection: 1,
      actionAlternativeCount: 4,
      selectedActionAlternativeCount: 2,
      selectedActionAlternativesWithWhyChosen: 1,
      selectedActionAlternativesMissingWhyChosen: 1,
      nonSelectedActionAlternativeCount: 2,
      nonSelectedActionAlternativesWithWhyNot: 1,
      nonSelectedActionAlternativesMissingWhyNot: 1,
      actionAlternativesWithWhyChosen: 1,
      actionAlternativesMissingWhyChosen: 3,
      actionAlternativesWithWhyNot: 1,
      actionAlternativesMissingWhyNot: 3,
      rankedAlternativeCount: 2,
      rankedAlternativesWithWhyNot: 2,
      rankedAlternativesMissingWhyNot: 0,
      redactionStatus: "passed",
      productiveUseAllowed: false,
      noRuntimeEffect: true,
      missingCoverageSignals: [
        "decisions_missing_top_level_why_not:1",
        "decisions_missing_runtime_why_not_section:1",
        "selected_action_alternatives_missing_why_chosen:1",
        "non_selected_action_alternatives_missing_why_not:1",
      ],
    });
    expect(report.evidence).toEqual(
      expect.arrayContaining([
        "semantic_runtime_why_coverage:report_only",
        "audit_status:incomplete",
        "sample_count:2",
        "decision_top_level_why_not_count:1",
        "selected_action_alternative_count:2",
        "non_selected_action_alternative_count:2",
      ]),
    );
    expect(containsForbiddenSemanticMarker(report)).toBe(false);

    const markdown = renderSemanticRuntimeWhyCoverageMarkdown(report);
    expect(markdown).toContain("# Semantic Runtime Why Coverage");
    expect(markdown).toContain("| Decisions requiring WhyNot | 2 |");
    expect(markdown).toContain("| Decisions missing top-level WhyNot | 1 |");
    expect(markdown).toContain("| Audit status | `incomplete` |");
    expect(markdown).toContain(
      "- `decisions_missing_runtime_why_not_section:1`",
    );
    expect(markdown).toContain(
      "| Selected ActionAlternatives with WhyChosen | 1 |",
    );
    expect(markdown).toContain(
      "| Non-selected ActionAlternatives with WhyNot | 1 |",
    );
    expect(markdown).toContain("| Runtime effect | `false` |");
    expect(containsForbiddenSemanticMarker(markdown)).toBe(false);
  });

  it("requires a reason on the rejected offer, not on the selected offer of the same type", () => {
    const selected = {
      rank: 1,
      actionId: "draw-selected",
      actionType: "draw_card",
      selected: true,
      whyChosen: ["semantic_runtime_actual"],
      whyNot: ["selected_action"],
    } satisfies NonNullable<AiDecisionDebug["actionAlternatives"]>[number];
    const rejected = {
      rank: 2,
      actionId: "draw-other",
      actionType: "draw_card",
      selected: false,
      whyNot: ["semantic_score_below_selected"],
    } satisfies NonNullable<AiDecisionDebug["actionAlternatives"]>[number];
    const explanation = "alternative:draw_card:semantic_score_below_selected";
    const explained = decisionDebug({
      whyNot: [explanation],
      detailSections: [
        {
          id: "runtime_why_not",
          title: "Runtime Why Not",
          items: [explanation],
        },
      ],
      actionAlternatives: [selected, rejected],
    });
    const before = structuredClone(explained);
    const report = buildSemanticRuntimeWhyCoverageReport([explained]);

    expect(report).toMatchObject({
      auditStatus: "complete",
      selectedActionAlternativeCount: 1,
      nonSelectedActionAlternativeCount: 1,
      nonSelectedActionAlternativesWithWhyNot: 1,
      nonSelectedActionAlternativesMissingWhyNot: 0,
      productiveUseAllowed: false,
      noRuntimeEffect: true,
    });
    expect(explained).toEqual(before);
    expect(report.missingCoverageSignals).toEqual([]);
    expect(renderSemanticRuntimeWhyCoverageMarkdown(report)).toContain(
      "- `none`",
    );

    // The top-level and section evidence stay present. Only the rejected
    // offer loses its reason; the selected offer still has a WhyNot field.
    const incomplete = buildSemanticRuntimeWhyCoverageReport([
      {
        ...explained,
        actionAlternatives: [selected, { ...rejected, whyNot: [] }],
      },
    ]);
    expect(incomplete).toMatchObject({
      auditStatus: "incomplete",
      selectedActionAlternativeCount: 1,
      nonSelectedActionAlternativeCount: 1,
      nonSelectedActionAlternativesWithWhyNot: 0,
      nonSelectedActionAlternativesMissingWhyNot: 1,
      missingCoverageSignals: [
        "non_selected_action_alternatives_missing_why_not:1",
      ],
    });
  });

  it("reports an empty Runtime Why Not section as missing evidence", () => {
    const report = buildSemanticRuntimeWhyCoverageReport([
      decisionDebug({
        whyNot: ["alternative:draw_card:semantic_score_below_selected"],
        detailSections: [
          { id: "runtime_why_not", title: "Runtime Why Not", items: [] },
        ],
        actionAlternatives: [
          {
            rank: 2,
            actionId: "draw",
            actionType: "draw_card",
            selected: false,
            whyNot: ["semantic_score_below_selected"],
          },
        ],
      }),
    ]);
    expect(report).toMatchObject({
      auditStatus: "incomplete",
      decisionsWithRuntimeWhyNotSection: 0,
      decisionsMissingRuntimeWhyNotSection: 1,
    });
  });

  it("keeps empty samples distinct from complete coverage", () => {
    const report = buildSemanticRuntimeWhyCoverageReport([]);

    expect(report.auditStatus).toBe("empty_sample");
    expect(report.sampleCount).toBe(0);
    expect(report.missingCoverageSignals).toEqual([]);
    expect(report.evidence).toContain("audit_status:empty_sample");
  });
});

function decisionDebug(
  overrides: Partial<AiDecisionDebug> = {},
): AiDecisionDebug {
  return {
    schemaVersion: "ai-decision-debug-v1",
    aiLevel: 2,
    ...overrides,
  };
}
