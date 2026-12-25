import { assertSemanticObjectSideSafe } from "../diagnostics/semantic-redaction";
import { describe, expect, it } from "vitest";
import type { TacticalGoalLike } from "./semantic-decision-frame";
import { synthesizeDoctrineTacticalGoals } from "./doctrine-goal-synthesis";
import {
  buildTacticalGoalUtilities,
  normalizeTacticalGoalUtility,
} from "./tactical-goal-utility";

describe("TacticalGoalUtility", () => {
  it("maps low-credit runner goals to high economy utility", () => {
    const [utility] = buildTacticalGoalUtilities([
      goal({
        goalId: "runner.build_economy_base",
        family: "economy",
        priority: 940,
        urgency: "high",
        source: "economy_posture",
        evidence: ["runner_credits:1", "funding_need:true"],
      }),
    ]);

    expect(utility?.family).toBe("economy");
    expect(utility?.priority).toBe(94);
    expect(utility?.urgency).toBe("high");
    expect(utility?.requiredActionSignals).toContain("economy.gain_credit");
  });

  it("maps missing breaker coverage to coverage utility without action ids", () => {
    const utility = normalizeTacticalGoalUtility(
      goal({
        goalId: "runner.find_or_install_primary_breaker",
        family: "setup",
        priority: 970,
        urgency: "high",
        source: "strategic_intent",
        evidence: ["missing_breaker_coverage:visible_etr_ice"],
      }),
    );

    assertSemanticObjectSideSafe(utility, "TacticalGoalUtility");
    expect(utility.requiredActionSignals).not.toContainEqual(
      expect.stringMatching(/^actionId:/),
    );
    expect(utility.family).toBe("coverage");
    expect(utility.urgency).toBe("critical");
    expect(utility.blockers).toContain(
      "evidence:missing_breaker_coverage:visible_etr_ice",
    );
    expect(JSON.stringify(utility.requiredActionSignals)).not.toContain(
      "actionId:",
    );
  });

  it("extracts blockers from bounded evidence tokens", () => {
    const utility = normalizeTacticalGoalUtility(
      goal({
        goalId: "corp.low_rez_reserve",
        family: "corp_ice_defense",
        priority: 760,
        urgency: "medium",
        source: "boardstate",
        evidence: [
          "cannot_afford:rez_outer_ice",
          "too_expensive:rez_outer_ice",
          "unreachableish_label:noise",
          "cannotary_marker:noise",
        ],
      }),
    );

    expect(utility.blockers).toEqual([
      "evidence:cannot_afford:rez_outer_ice",
      "evidence:too_expensive:rez_outer_ice",
    ]);
  });

  it("keeps critical survival goals above normal setup goals", () => {
    const utilities = buildTacticalGoalUtilities([
      goal({
        goalId: "runner.draw_or_search_for_setup",
        family: "setup",
        priority: 820,
        urgency: "medium",
        source: "strategic_intent",
      }),
      goal({
        goalId: "runner.avoid_low_value_risk_runs",
        family: "risk_control",
        priority: 1000,
        urgency: "critical",
        source: "boardstate",
        evidence: ["damage_risk:lethal"],
      }),
    ]);

    expect(utilities[0]?.family).toBe("survival");
    expect(utilities[0]?.urgency).toBe("critical");
    expect(utilities[1]?.family).toBe("setup");
  });

  it("maps corp score and rez-reserve goals to separate utility families", () => {
    const utilities = buildTacticalGoalUtilities([
      goal({
        goalId: "corp.score_agenda",
        family: "corp_scoreline",
        priority: 930,
        urgency: "high",
        source: "boardstate",
      }),
      goal({
        goalId: "corp.low_rez_reserve",
        family: "corp_ice_defense",
        priority: 760,
        urgency: "medium",
        source: "boardstate",
        evidence: ["missing_credits:rez_outer_ice"],
      }),
    ]);

    expect(utilities.map((utility) => utility.family)).toEqual([
      "corp_scoreline",
      "corp_ice_defense",
    ]);
    expect(utilities[0]?.requiredActionSignals).toContain("score.agenda");
    expect(utilities[1]?.requiredActionSignals).toContain("corp_window.rez");
  });

  it("classifies goal ids by structured terms instead of substrings", () => {
    expect(
      normalizeTacticalGoalUtility(
        goal({
          goalId: "corp.score_agenda",
          family: "boardstate",
          priority: 800,
          urgency: "medium",
        }),
      ).family,
    ).toBe("corp_scoreline");
    expect(
      normalizeTacticalGoalUtility(
        goal({
          goalId: "corp.visible_tag_punish",
          family: "boardstate",
          priority: 800,
          urgency: "medium",
        }),
      ).family,
    ).toBe("tag_punish");
    expect(
      normalizeTacticalGoalUtility(
        goal({
          goalId: "corp.outscoreboard_noise",
          family: "boardstate",
          priority: 800,
          urgency: "medium",
        }),
      ).family,
    ).toBe("setup");
    expect(
      normalizeTacticalGoalUtility(
        goal({
          goalId: "runner.microeconomy_noise",
          family: "setup",
          priority: 800,
          urgency: "medium",
        }),
      ).family,
    ).toBe("setup");
    expect(
      normalizeTacticalGoalUtility(
        goal({
          goalId: "corp.tagalong_punishment_noise",
          family: "boardstate",
          priority: 800,
          urgency: "medium",
        }),
      ).family,
    ).toBe("setup");
  });

  it("detects hidden-info markers when auditing utility evidence", () => {
    const utility = normalizeTacticalGoalUtility(
      goal({
        goalId: "runner.survive",
        family: "risk_control",
        priority: 100,
        urgency: "critical",
        evidence: ["fullGameState:opponent_hand"],
      }),
    );
    expect(() =>
      assertSemanticObjectSideSafe(utility, "TacticalGoalUtility"),
    ).toThrow(/forbidden hidden-info marker/);
  });

  it("maps doctrine-generated goals to existing utility families", () => {
    const utilities = buildTacticalGoalUtilities(
      synthesizeDoctrineTacticalGoals({
        schemaVersion: "deck-doctrine-v2-diagnostic-v1",
        scope: "diagnostic_only",
        productiveUseAllowed: false,
        deckSnapshotId: "corp-remote-scoring-test",
        side: "corp",
        status: "complete",
        neutralDoctrine: false,
        strategyDiagnostics: [
          {
            strategyId: "corp.remote_scoring",
            status: "complete",
            anchorScore: 80,
            supportScore: 80,
            finalScore: 80,
            confidence: "high",
            anchorEvidenceCount: 1,
            supportEvidenceCount: 1,
            supportGaps: [],
          },
        ],
        rolesStatus: {
          status: "complete",
          cardCount: 1,
          cardRows: 1,
          completeCards: 1,
          partialCards: 0,
          anchorlessCards: 0,
          cardsWithoutRoles: [],
          roleSignalCount: 1,
          functionSignalCount: 1,
          strategyAnchorCount: 1,
        },
        cardRoles: [],
        warnings: [],
        source: {
          strategyProfile: "buildDeckStrategyProfile",
          mode: "report_only",
          plannerEffect: "none",
        },
        noEffectFlags: {
          actionSelection: false,
          plannerWeights: false,
          scoring: false,
          legalActionGeneration: false,
          engineMutation: false,
          hiddenInfoProjection: false,
        },
      }),
    );

    expect(utilities.map((utility) => utility.family)).toEqual([
      "corp_scoreline",
      "corp_ice_defense",
    ]);
  });
});

function goal(params: {
  goalId: string;
  family: string;
  priority: number;
  urgency: TacticalGoalLike["urgency"];
  source?: TacticalGoalLike["source"];
  evidence?: string[];
}): TacticalGoalLike {
  return {
    goalId: params.goalId,
    family: params.family,
    priority: params.priority,
    ...(params.urgency ? { urgency: params.urgency } : {}),
    ...(params.source ? { source: params.source } : {}),
    evidence: params.evidence ?? [],
  };
}
