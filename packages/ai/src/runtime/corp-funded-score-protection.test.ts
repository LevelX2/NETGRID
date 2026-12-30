import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import {
  planningCardFactsByDefinitionId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import {
  type LegalAction,
  type VisibleCard,
  type VisibleCorpRezCostQuote,
  type VisibleEffectiveIceRunQuote,
  type VisibleVariableCorpRezCostParameter,
  type VisibleCorpIcePostInstallFortRunQuote,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGameAfterSetup } from "@netgrid/engine";
import {
  visibleCorpIcePostInstallSourceRezBranchesQuote,
  visibleCorpIcePostInstallFortRunQuote,
} from "../../../engine/src/game/view/visible-post-rez-run-quote";
import {
  ONR_V1_1_2K_CORP_DECK,
  moveCorpCardToHq,
  putCorpIceCopyOnServer,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  assessBestFundedCorpScoreProtection,
  corpFundedScoreProtectionCertifiesBinding,
  projectCorpFundedIceInstallRoute,
  type CorpFundedRemoteAccessRiskNeed,
  type CorpFundedScoreProtectionAssessment,
  type CorpFundedScoreProtectionIceInput,
  type CorpScoreReserve,
} from "./corp-funded-score-protection";

const QUARTER = { numerator: 1, denominator: 4 } as const;
const HALF = { numerator: 1, denominator: 2 } as const;
const NO_RESERVE: CorpScoreReserve = {
  creditBreakdown: [],
  hardClickReserve: 0,
};

describe("assessBestFundedCorpScoreProtection", () => {
  it("includes installed pass protection when projecting another breakable ICE", () => {
    const setup = routeSetup({
      source: handIce("outer", 491),
      targetServerId: "r1",
      currentIce: [fundedIce("inner", 450, false)],
      corpCredits: 6,
      runnerCredits: 6,
      runnerRig: [runnerProgram("dwarf", 233)],
    });
    const root: VisibleCard[] = [
      {
        instanceId: "support",
        known: true,
        definitionId: 579,
        type: "upgrade",
        rezzed: true,
        subtypes: ["region"],
      },
    ];
    const currentServer = { ...setup.currentServer!, root };
    const baseline = assessBestFundedCorpScoreProtection({
      serverIce: currentServer.ice,
      serverRoot: root,
      runnerRig: setup.runnerRig,
      runnerCredits: 6,
      targetServerId: "r1",
      observedAtStateVersion: 7,
      availableCorpCredits: 6,
      availableCorpClicks: 3,
      availableCorpAgendaPoints: 0,
      scoreReserve: NO_RESERVE,
      maximumRunnerAccessSuccessProbability: QUARTER,
    });
    const projection = projectCorpFundedIceInstallRoute({
      ...setup,
      currentServer,
      need: { ...setup.need, baseline },
    });
    expect(projection).toMatchObject({
      knowledge: "known",
      effect: "progress",
      funded: false,
      after: {
        totalSelectedRezCost: 5,
        protection: {
          runnerAccessSuccessProbability: { numerator: 25, denominator: 36 },
        },
      },
    });
  });
  it("enumerates affordable unrezzed ICE and selects the best exact protection", () => {
    const assessment = fundedAssessment({
      serverIce: [
        fundedIce("filter", 456, true),
        fundedIce("data-wall", 450, false),
      ],
      corpCredits: 2,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      totalSelectedRezCost: 2,
      creditsAfterDefense: 0,
      minimumSatisfyingRezCost: 2,
      minimumAdditionalCreditsToSatisfy: 0,
      protection: {
        runnerAccessSuccessProbability: { numerator: 1, denominator: 4 },
      },
      selectedRezCosts: [
        {
          iceInstanceId: "data-wall",
          credits: 2,
          source: "engine_rez_cost_quote",
        },
      ],
    });
  });

  it("reports the exact funding gap for installed but unaffordable satisfying ICE", () => {
    const assessment = fundedAssessment({
      serverIce: [
        fundedIce("filter", 456, true),
        fundedIce("data-wall", 450, false),
      ],
      corpCredits: 3,
      scoreReserve: {
        creditBreakdown: [{ reserveId: "score", credits: 2 }],
        hardClickReserve: 0,
      },
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: false,
      totalSelectedRezCost: 0,
      minimumSatisfyingRezCost: 2,
      minimumAdditionalCreditsToSatisfy: 1,
      protection: {
        runnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
      },
    });
  });

  it("uses the cheapest satisfying subset instead of over-fulfilling the objective", () => {
    const assessment = fundedAssessment({
      serverIce: [
        fundedIce("filter", 456, false),
        fundedIce("data-wall", 450, false),
      ],
      corpCredits: 2,
      threshold: HALF,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      totalSelectedRezCost: 0,
      minimumSatisfyingRezCost: 0,
      selectedRezCosts: [{ iceInstanceId: "filter", credits: 0 }],
      protection: {
        runnerAccessSuccessProbability: HALF,
      },
    });
  });

  it("does not select a redundant zero-cost ICE when a smaller subset satisfies", () => {
    const assessment = fundedAssessment({
      serverIce: [
        fundedIce("a-fetch", 455, false),
        fundedIce("z-filter", 456, false),
      ],
      corpCredits: 0,
      threshold: HALF,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      selectedRezCosts: [{ iceInstanceId: "z-filter" }],
    });
  });

  it("preserves a certified protecting subset when an optional sibling subset is unknown", () => {
    const cinderella = fundedIce("cinderella", 440, false);
    const params = {
      serverIce: [
        fundedIce("data-wall", 450, false),
        {
          ...cinderella,
          effectiveRezCostQuote: { ...cinderella.effectiveRezCostQuote, finalCredits: 1 },
        },
      ],
      corpCredits: 10,
      threshold: HALF,
    };
    const assessment = fundedAssessment(params);

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      selectedRezCosts: [{ iceInstanceId: "data-wall" }],
      protection: {
        runnerAccessSuccessProbability: HALF,
      },
    });
    expect(
      fundedAssessment({ ...params, requireCompleteRezAssessment: true }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "subset_assessment_unknown",
    });
  });

  it("proves the cheapest satisfying route on a deep fort", () => {
    const assessment = fundedAssessment({
      serverIce: Array.from({ length: 13 }, (_, index) =>
        fundedIce(`filter-${index}`, 456, false),
      ),
      corpCredits: 0,
      threshold: HALF,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      minimumSatisfyingRezCost: 0,
      selectedRezCosts: [{ iceInstanceId: "filter-0" }],
    });
    expect(assessment).not.toHaveProperty("rezSearchIncomplete");
  });

  it("keeps a funded witness and marks the optimum unknown when the search exhausts its budget", () => {
    const walls = Array.from({ length: 13 }, (_, index) => {
      const wall = fundedIce(`wall-${index}`, 449, false);
      return {
        ...wall,
        effectiveRezCostQuote: { ...wall.effectiveRezCostQuote, finalCredits: 0 },
      };
    });
    const stoppingFilter = fundedIce("stopping-filter", 456, false);
    const params = {
      serverIce: [
        ...walls,
        {
          ...stoppingFilter,
          effectiveRezCostQuote: {
            ...stoppingFilter.effectiveRezCostQuote,
            finalCredits: 1,
          },
        },
      ],
      corpCredits: 1,
      runnerRig: [runnerProgram("jackhammer", 248)],
      threshold: HALF,
    };
    const assessment = fundedAssessment(params);
    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      rezSearchIncomplete: true,
      selectedRezCosts: [{ iceInstanceId: "stopping-filter" }],
    });
    expect(assessment).not.toHaveProperty("minimumSatisfyingRezCost");
    expect(fundedAssessment({ ...params, requireCompleteRezAssessment: true })).toMatchObject({
      knowledge: "unknown",
      fundedProtection: false,
      unknownReason: "search_space_exceeded",
    });
  });

  it("keeps a provably optimal active fort above the alternative search bound", () => {
    const params = {
      serverIce: [
        fundedIce("active-wall", 450, true),
        ...Array.from({ length: 13 }, (_, index) =>
          fundedIce(`offered-wall-${index}`, 450, false),
        ),
      ],
      corpCredits: 0,
      runnerRig: [],
    };
    expect(fundedAssessment(params)).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      selectedRezCosts: [],
      minimumSatisfyingRezCost: 0,
    });
    expect(fundedAssessment({
      ...params,
      requireCompleteRezAssessment: true,
    })).toMatchObject({
      knowledge: "unknown",
      unknownReason: "search_space_exceeded",
    });
  });

  it("reports a hard-click blocker independently from the credit gap", () => {
    const assessment = fundedAssessment({
      serverIce: [fundedIce("filter", 456, true)],
      corpCredits: 0,
      corpClicks: 0,
      threshold: HALF,
      scoreReserve: {
        creditBreakdown: [],
        hardClickReserve: 1,
      },
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: false,
      minimumSatisfyingRezCost: 0,
      minimumAdditionalCreditsToSatisfy: 0,
      minimumAdditionalClicksToSatisfy: 1,
      preservesHardClickReserve: false,
    });
  });

  it("uses the engine-certified effective rez cost instead of printed card data", () => {
    const wall = fundedIce("data-wall", 450, false);
    const assessment = fundedAssessment({
      serverIce: [
        {
          ...wall,
          effectiveRezCostQuote: {
            ...wall.effectiveRezCostQuote!,
            finalCredits: 5,
            increaseSourceDefinitionIds: [
              syntheticCardDefinitionId("test_public_rez_surcharge"),
            ],
          },
        },
      ],
      corpCredits: 4,
      threshold: HALF,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: false,
      minimumSatisfyingRezCost: 5,
      minimumAdditionalCreditsToSatisfy: 1,
      totalSelectedRezCost: 0,
    });
  });

  it("fails closed on missing or incomplete quotes and budgets mandatory agenda-point rez costs", () => {
    const wall = fundedIce("data-wall", 450, false);
    const { effectiveRezCostQuote: _missingQuote, ...withoutQuote } = wall;
    expect(
      fundedAssessment({
        serverIce: [withoutQuote],
        corpCredits: 5,
        threshold: HALF,
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "missing_rez_cost_quote",
    });
    expect(
      fundedAssessment({
        serverIce: [
          {
            ...wall,
            effectiveRezCostQuote: {
              context: "installed",
              cardId: "data-wall",
              targetServerId: "r1",
              projectedServerId: "r1",
              expiresAtStateVersion: 7,
              complete: false,
            },
          },
        ],
        corpCredits: 5,
        threshold: HALF,
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "incomplete_rez_cost_quote",
    });
    const agendaPointWall = {
      ...wall,
      effectiveRezCostQuote: {
        ...wall.effectiveRezCostQuote!,
        mandatoryAdditionalCosts: { agendaPoints: 1 },
      },
    };
    expect(
      fundedAssessment({
        serverIce: [agendaPointWall],
        corpCredits: 5,
        corpAgendaPoints: 1,
        threshold: HALF,
      }),
    ).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      totalSelectedRezCost: 2,
      totalSelectedAgendaPointCost: 1,
      agendaPointsAfterDefense: 0,
      selectedRezCosts: [
        {
          iceInstanceId: "data-wall",
          credits: 2,
          agendaPoints: 1,
        },
      ],
    });
    expect(
      fundedAssessment({
        serverIce: [agendaPointWall],
        corpCredits: 5,
        corpAgendaPoints: 0,
        threshold: HALF,
      }),
    ).toMatchObject({
      knowledge: "known",
      fundedProtection: false,
      totalSelectedRezCost: 0,
      totalSelectedAgendaPointCost: 0,
      selectedRezCosts: [],
    });
  });

  it("fails closed when an effective rez quote drifts by card, server, or state", () => {
    const wall = fundedIce("data-wall", 450, false);
    for (const effectiveRezCostQuote of [
      { ...wall.effectiveRezCostQuote!, cardId: "other-card" },
      { ...wall.effectiveRezCostQuote!, targetServerId: "r2" as const },
      { ...wall.effectiveRezCostQuote!, expiresAtStateVersion: 8 },
    ]) {
      expect(
        fundedAssessment({
          serverIce: [{ ...wall, effectiveRezCostQuote }],
          corpCredits: 5,
          threshold: HALF,
        }),
      ).toMatchObject({
        knowledge: "unknown",
        unknownReason: "rez_cost_quote_drift",
      });
    }
  });

  it("admits a post-install quote only for the explicitly scoped projected card", () => {
    const wall = fundedIce("data-wall", 450, false);
    const projectedWall = {
      ...wall,
      effectiveRezCostQuote: {
        ...wall.effectiveRezCostQuote,
        context: "post_install" as const,
      },
    };
    const common = {
      serverIce: [projectedWall],
      runnerRig: [blink()],
      runnerCredits: 0,
      targetServerId: "r1" as const,
      observedAtStateVersion: 7,
      availableCorpCredits: 2,
      availableCorpClicks: 3,
      availableCorpAgendaPoints: 0,
      scoreReserve: NO_RESERVE,
      maximumRunnerAccessSuccessProbability: HALF,
    };

    expect(assessBestFundedCorpScoreProtection(common)).toMatchObject({
      knowledge: "unknown",
      unknownReason: "rez_cost_quote_drift",
    });
    expect(
      assessBestFundedCorpScoreProtection({
        ...common,
        installSourceCardId: "different-card",
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "rez_cost_quote_drift",
    });
    expect(
      assessBestFundedCorpScoreProtection({
        ...common,
        installSourceCardId: "data-wall",
      }),
    ).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
    });
  });

  it("preserves duplicate modifier source ids from stacked engine modifiers", () => {
    const wall = fundedIce("data-wall", 450, false);
    expect(
      fundedAssessment({
        serverIce: [
          {
            ...wall,
            effectiveRezCostQuote: {
              ...wall.effectiveRezCostQuote!,
              reductionSourceDefinitionIds: [
                syntheticCardDefinitionId("encoder"),
                syntheticCardDefinitionId("encoder"),
              ],
            },
          },
        ],
        corpCredits: 2,
        threshold: HALF,
      }),
    ).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
    });
  });

  it("certifies Sandstorm's first ETR as the exact minimum funding frontier", () => {
    const assessment = fundedAssessment({
      serverIce: [
        fundedIce("filter", 456, true),
        variableFundedIce("sandstorm", 94, sandstormRezParameter()),
      ],
      corpCredits: 5,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: false,
      totalSelectedRezCost: 0,
      minimumSatisfyingRezCost: 6,
      minimumAdditionalCreditsToSatisfy: 1,
      protection: {
        runnerAccessSuccessProbability: HALF,
        protectsScore: false,
      },
      minimumSatisfyingRezCosts: [
        {
          iceInstanceId: "sandstorm",
          iceDefinitionId: 94,
          credits: 6,
          source: "engine_rez_cost_quote",
          variableRezChoice: {
            kind: "paid_end_the_run_subroutines",
            subroutineCount: 1,
          },
        },
      ],
      minimumSatisfyingProtection: {
        runnerAccessSuccessProbability: QUARTER,
        protectsScore: true,
      },
    });
  });

  it("selects the exact alternate subtype when only that Engine option protects", () => {
    const assessment = fundedAssessment({
      serverIce: [
        variableFundedIce("credit-blocks", 75, creditBlocksRezParameter()),
      ],
      corpCredits: 7,
      runnerRig: [runnerProgram("codeslinger", 227)],
      runnerCredits: 10,
      threshold: HALF,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      totalSelectedRezCost: 7,
      minimumSatisfyingRezCost: 7,
      selectedRezCosts: [
        {
          iceInstanceId: "credit-blocks",
          credits: 7,
          variableRezChoice: {
            kind: "alternate_subtype",
            selectedSubtypes: ["wall"],
          },
        },
      ],
      minimumSatisfyingRezCosts: [
        {
          iceInstanceId: "credit-blocks",
          credits: 7,
          variableRezChoice: {
            kind: "alternate_subtype",
            selectedSubtypes: ["wall"],
          },
        },
      ],
      minimumSatisfyingProtection: {
        runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
        protectsScore: true,
      },
    });
  });

  it("keeps alternate rez options mutually exclusive for one ICE", () => {
    const assessment = fundedAssessment({
      serverIce: [
        variableFundedIce("credit-blocks", 75, creditBlocksRezParameter()),
      ],
      corpCredits: 7,
      threshold: QUARTER,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: false,
      selectedRezCosts: [
        {
          iceInstanceId: "credit-blocks",
          credits: 6,
          variableRezChoice: {
            kind: "alternate_subtype",
            selectedSubtypes: ["sentry"],
          },
        },
      ],
      protection: {
        runnerAccessSuccessProbability: HALF,
        protectsScore: false,
      },
    });
    if (assessment.knowledge !== "known") {
      throw new Error("expected known alternate-subtype assessment");
    }
    expect(assessment.selectedRezCosts).toHaveLength(1);
    expect(
      new Set(assessment.selectedRezCosts.map((cost) => cost.iceInstanceId))
        .size,
    ).toBe(assessment.selectedRezCosts.length);
    expect(assessment.minimumSatisfyingRezCost).toBeUndefined();
    expect(assessment.minimumSatisfyingRezCosts).toBeUndefined();
    expect(assessment.minimumSatisfyingProtection).toBeUndefined();
  });

  it("keeps exact sibling protection when X-strength trace ICE is conservatively ignored", () => {
    const assessment = fundedAssessment({
      serverIce: [
        fundedIce("filter", 456, true),
        variableFundedIce("homing-missile", 83, homingMissileRezParameter()),
      ],
      corpCredits: 12,
      threshold: HALF,
    });

    expect(assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      totalSelectedRezCost: 0,
      selectedRezCosts: [],
      protection: {
        runnerAccessSuccessProbability: HALF,
      },
    });
  });

  it("fails closed on malformed installed variable-rez arithmetic", () => {
    const malformed = {
      ...sandstormRezParameter(),
      firstEndTheRunFinalCredits: 7,
    } satisfies VisibleVariableCorpRezCostParameter;
    const assessment = fundedAssessment({
      serverIce: [variableFundedIce("sandstorm", 94, malformed)],
      corpCredits: 7,
      threshold: HALF,
    });

    expect(assessment).toMatchObject({
      knowledge: "unknown",
      unknownReason: "unsupported_variable_rez_effect",
    });
  });
});

describe("corpFundedScoreProtectionCertifiesBinding", () => {
  const exactNeed = (
    baseline: CorpFundedScoreProtectionAssessment,
  ): CorpFundedRemoteAccessRiskNeed => ({
    needId: "score-protection:agenda:agenda-1:r1",
    parentProjectId: "agenda:agenda-1:r1",
    targetServerId: "r1",
    observedAtStateVersion: 7,
    objective: {
      kind: "funded_remote_access_risk",
      maximumRunnerAccessSuccessProbability: QUARTER,
      policySource: "test_policy",
    },
    scoreReserve: NO_RESERVE,
    baseline,
  });
  const certifies = (
    need: CorpFundedRemoteAccessRiskNeed | undefined,
    overrides: Partial<{
      expectedParentProjectId: string;
      expectedTargetServerId: string;
      observedAtStateVersion: number;
    }> = {},
  ) =>
    corpFundedScoreProtectionCertifiesBinding({
      need,
      expectedParentProjectId:
        overrides.expectedParentProjectId ?? "agenda:agenda-1:r1",
      expectedTargetServerId: overrides.expectedTargetServerId ?? "r1",
      observedAtStateVersion: overrides.observedAtStateVersion ?? 7,
    });

  it("certifies only a known funded protecting baseline with exact parent, server and state binding", () => {
    const baseline = fundedAssessment({
      serverIce: [
        fundedIce("filter", 456, true),
        fundedIce("data-wall", 450, false),
      ],
      corpCredits: 2,
    });
    const need = exactNeed(baseline);

    expect(certifies(need)).toBe(true);
    expect(certifies(undefined)).toBe(false);
    expect(
      certifies(need, { expectedParentProjectId: "agenda:foreign:r1" }),
    ).toBe(false);
    expect(certifies(need, { expectedTargetServerId: "r2" })).toBe(false);
    expect(certifies(need, { observedAtStateVersion: 8 })).toBe(false);
  });

  it("fails closed for unknown, unfunded and non-protecting exact baselines", () => {
    const { effectiveRezCostQuote: _removedQuote, ...unquotedIce } =
      fundedIce("filter", 456, false);
    const unknown = fundedAssessment({
      serverIce: [unquotedIce],
      corpCredits: 0,
      threshold: HALF,
    });
    expect(unknown).toMatchObject({
      knowledge: "unknown",
      unknownReason: "missing_rez_cost_quote",
    });
    const unfunded = fundedAssessment({
      serverIce: [
        fundedIce("filter", 456, true),
        fundedIce("data-wall", 450, false),
      ],
      corpCredits: 0,
    });
    const nonProtecting = fundedAssessment({
      serverIce: [fundedIce("hunter", 461, true)],
      corpCredits: 10,
    });

    expect(certifies(exactNeed(unknown))).toBe(false);
    expect(certifies(exactNeed(unfunded))).toBe(false);
    expect(certifies(exactNeed(nonProtecting))).toBe(false);
  });
});

describe("projectCorpFundedIceInstallRoute", () => {
  it("classifies Hunter as no progress", () => {
    const route = routeFor({
      source: handIce("hunter", 461),
      targetServerId: "r1",
      currentIce: [],
      corpCredits: 5,
      preferPostInstallSourceProgress: true,
    });

    expect(route).toMatchObject({
      knowledge: "known",
      effect: "no_progress",
      funded: false,
      selectedRezCosts: [
        {
          iceInstanceId: "hunter",
          source: "engine_rez_cost_quote",
        },
      ],
      after: {
        protection: {
          runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
        },
      },
    });
  });

  it("classifies Filter against Blink as progress", () => {
    const route = routeFor({
      source: handIce("filter", 456),
      targetServerId: "r1",
      currentIce: [],
      corpCredits: 5,
    });

    expect(route).toMatchObject({
      knowledge: "known",
      effect: "progress",
      funded: false,
      after: {
        selectedRezCosts: [
          {
            iceInstanceId: "filter",
            credits: 0,
            source: "engine_rez_cost_quote",
          },
        ],
        protection: {
          runnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
        },
      },
    });
  });

  it.each([
    [0, "satisfied", 0],
    [1, "progress", 1],
    [2, "no_progress", 1],
  ] as const)(
    "keeps a direct fee separate from a stop with %i available credits",
    (cash, effect, access) => {
      const route = routeFor({
        source: handIce("snowbank", 96),
        targetServerId: "r1",
        corpCredits: 5,
        runnerRig: [],
        runnerCredits: cash,
      });
      expect(route).toMatchObject({
        knowledge: "known",
        effect,
        after: {
          protection: {
            runnerAccessSuccessProbability: {
              numerator: access,
              denominator: 1,
            },
            runnerCreditsRemainingOnBestAccessPath: Math.max(0, cash - 1),
          },
        },
      });
    },
  );

  it("recognizes recurring-credit-aware Runner tax even when access stays certain", () => {
    const route = routeFor({
      source: handIce("sleeper", 482),
      targetServerId: "r1",
      currentIce: [fundedIce("filter", 456, true)],
      corpCredits: 5,
      runnerRig: [
        runnerProgram("decoder", 591),
        recurringCreditPool("cloak", "using_icebreaker_during_run_non_noisy"),
      ],
      runnerCredits: 1,
    });

    expect(route).toMatchObject({
      knowledge: "known",
      effect: "progress",
      after: {
        protection: {
          runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
          runnerCreditsRemainingOnBestAccessPath: 0,
        },
      },
      before: {
        protection: {
          runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
          runnerCreditsRemainingOnBestAccessPath: 1,
        },
      },
    });
  });

  it("classifies a second necessary ETR as satisfied", () => {
    const route = routeFor({
      source: handIce("data-wall", 450),
      targetServerId: "r1",
      currentIce: [fundedIce("filter", 456, true)],
      corpCredits: 5,
    });

    expect(route).toMatchObject({
      knowledge: "known",
      effect: "satisfied",
      funded: true,
      installCredits: 1,
      installClicks: 1,
      creditsAfterDefense: 2,
      after: {
        protection: {
          runnerAccessSuccessProbability: { numerator: 1, denominator: 4 },
        },
      },
    });
  });

  it("requires a quoted cash frame that preserves the score reserve after the run-lock ICE rez", () => {
    const scoreReserve: CorpScoreReserve = {
      creditBreakdown: [{ reserveId: "remaining-advancements", credits: 5 }],
      hardClickReserve: 0,
    };
    const setup = {
      source: handIce("haunting", 459),
      targetServerId: "r1" as const,
      currentIce: [
        fundedIce("ball-and-chain-1", 434, true),
        fundedIce("ball-and-chain-2", 434, true),
      ],
      scoreReserve,
      runnerRig: [runnerProgram("dwarf", 233)],
      runnerCredits: 4,
    };
    // At 11 credits, the Engine certifies only install 2 -> rez 8 -> 1.
    // That receipt cannot prove a different post-funding frame with reserve 5.
    expect(routeFor({ ...setup, corpCredits: 11 })).toMatchObject({
      knowledge: "unknown",
      effect: "unknown",
      unknownReason: "post_install_source_rez_reserve_frame_unavailable",
    });
    const route = routeFor({ ...setup, corpCredits: 15 });
    expect(route).toMatchObject({
      knowledge: "known",
      effect: "satisfied",
      funded: true,
      creditsAfterDefense: 5,
      after: {
        protection: {
          runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
          protectsScore: true,
        },
      },
    });
  });

  it("fails closed when a fixed source whole-fort branch quote is malformed", () => {
    const setup = routeSetup({
      source: handIce("filter", 456),
      targetServerId: "r1",
      currentIce: [],
      corpCredits: 5,
    });
    const action = {
      ...setup.action,
      payload: {
        ...setup.action.payload,
        postInstallSourceRezBranchesQuoteJson: "{malformed",
      },
    };

    expect(
      projectCorpFundedIceInstallRoute({ ...setup, action }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "post_install_source_rez_branches_drift",
    });
  });

  it("keeps a protective route unfunded when the install consumes the score reserve", () => {
    const scoreReserve: CorpScoreReserve = {
      creditBreakdown: [{ reserveId: "advance-and-score", credits: 3 }],
      hardClickReserve: 0,
    };
    const route = routeFor({
      source: handIce("filter", 456),
      targetServerId: "r1",
      currentIce: [fundedIce("hunter", 461, true)],
      corpCredits: 3,
      scoreReserve,
    });

    expect(route).toMatchObject({
      knowledge: "known",
      effect: "no_progress",
      funded: false,
      preservesScoreCreditReserve: false,
      creditsAfterDefense: 2,
      after: {
        protection: {
          runnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
        },
      },
    });
  });

  it("fails closed when the projected install cost drifts from LegalAction", () => {
    const source = handIce("filter", 456);
    const setup = routeSetup({
      source,
      targetServerId: "r1",
      currentIce: [],
      corpCredits: 5,
    });

    const route = projectCorpFundedIceInstallRoute({
      ...setup,
      projectedInstallCredits: 1,
    });

    expect(route).toMatchObject({
      knowledge: "unknown",
      effect: "unknown",
      unknownReason: "install_cost_drift",
    });
  });

  it("treats new_remote as an empty new path", () => {
    const route = routeFor({
      source: handIce("data-wall", 450),
      targetServerId: "new_remote",
      corpCredits: 4,
    });

    expect(route).toMatchObject({
      knowledge: "known",
      targetServerId: "new_remote",
      installCredits: 0,
      effect: "progress",
      after: {
        protection: {
          runnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
        },
      },
    });
  });

  it("fails closed on source binding drift", () => {
    const source = handIce("filter", 456);
    const setup = routeSetup({
      source,
      targetServerId: "r1",
      currentIce: [],
      corpCredits: 5,
    });
    const action = {
      ...setup.action,
      payload: { ...setup.action.payload, cardId: "different-instance" },
    };

    expect(
      projectCorpFundedIceInstallRoute({ ...setup, action }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "source_binding_drift",
    });
  });

  it("fails closed when the install base cost does not match the current ICE count", () => {
    const source = handIce("data-wall", 450);
    const setup = routeSetup({
      source,
      targetServerId: "r1",
      currentIce: [fundedIce("filter", 456, true)],
      corpCredits: 2,
    });
    const action = {
      ...setup.action,
      costs: [{ clicks: 1 }],
      payload: {
        ...setup.action.payload,
        iceInstallBaseCost: 0,
        iceInstallAdditionalCost: 0,
        iceInstallReduction: 0,
        iceInstallTotalCost: 0,
      },
    };

    expect(
      projectCorpFundedIceInstallRoute({
        ...setup,
        action,
        projectedInstallCredits: 0,
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "install_payload_cost_drift",
    });
  });

  it("fails closed when current resources drift from the stored baseline", () => {
    const setup = routeSetup({
      source: handIce("data-wall", 450),
      targetServerId: "r1",
      currentIce: [fundedIce("existing-filter", 456, true)],
      corpCredits: 5,
    });

    expect(
      projectCorpFundedIceInstallRoute({
        ...setup,
        currentCorpCredits: 4,
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "baseline_drift",
    });
  });

  it("fails closed when the need reserve drifts from its baseline", () => {
    const setup = routeSetup({
      source: handIce("filter", 456),
      targetServerId: "r1",
      currentIce: [],
      corpCredits: 5,
    });

    expect(
      projectCorpFundedIceInstallRoute({
        ...setup,
        need: {
          ...setup.need,
          scoreReserve: {
            creditBreakdown: [{ reserveId: "score", credits: 1 }],
            hardClickReserve: 0,
          },
        },
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "reserve_drift",
    });
  });

  it("binds a new_remote baseline to the empty projected path", () => {
    const setup = routeSetup({
      source: handIce("data-wall", 450),
      targetServerId: "new_remote",
      corpCredits: 4,
    });
    const nonEmptyBaseline = fundedAssessment({
      serverIce: [fundedIce("filter", 456, true)],
      corpCredits: 4,
    });

    expect(
      projectCorpFundedIceInstallRoute({
        ...setup,
        need: { ...setup.need, baseline: nonEmptyBaseline },
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "baseline_drift",
    });
  });

  it("binds an optional payload definition and Corp ownership to the source", () => {
    const source = handIce("filter", 456);
    const setup = routeSetup({
      source,
      targetServerId: "r1",
      currentIce: [],
      corpCredits: 5,
    });

    expect(
      projectCorpFundedIceInstallRoute({
        ...setup,
        action: {
          ...setup.action,
          payload: {
            ...setup.action.payload,
            sourceDefinitionId: 461,
          },
        },
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "source_binding_drift",
    });
    expect(
      projectCorpFundedIceInstallRoute({
        ...setup,
        visibleCorpHand: [{ ...source, owner: "runner" }],
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "source_binding_drift",
    });
  });

  it("fails closed on incomplete or identity-drifted post-install rez quotes", () => {
    const setup = routeSetup({
      source: handIce("filter", 456),
      targetServerId: "r1",
      currentIce: [],
      corpCredits: 5,
    });

    expect(
      projectCorpFundedIceInstallRoute({
        ...setup,
        action: {
          ...setup.action,
          payload: {
            ...setup.action.payload,
            postInstallRezQuoteComplete: false,
          },
        },
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "post_install_rez_quote_unknown",
    });
    expect(
      projectCorpFundedIceInstallRoute({
        ...setup,
        action: {
          ...setup.action,
          payload: {
            ...setup.action.payload,
            postInstallRezQuoteCardId: "other-card",
          },
        },
      }),
    ).toMatchObject({
      knowledge: "unknown",
      unknownReason: "post_install_rez_quote_drift",
    });
  });

  it.each([0, 1])(
    "keeps a source agenda-point rez unprojected with %s available points",
    (corpAgendaPoints) => {
      const setup = routeSetup({
        source: handIce("glacier", 15),
        targetServerId: "r1",
        currentIce: [],
        corpCredits: 20,
        corpAgendaPoints,
      });
      const route = projectCorpFundedIceInstallRoute(setup);
      expect(route).toMatchObject({
        knowledge: "unknown",
        unknownReason: "post_install_source_rez_branches_incomplete",
        quoteFailure: {
          source: "engine",
          reason: "mandatory_rez_cost_projection_required",
        },
      });
    },
  );

  it("binds a new remote rez quote to a positive concrete remote id", () => {
    const setup = routeSetup({
      source: handIce("filter", 456),
      targetServerId: "new_remote",
      corpCredits: 5,
    });

    for (const projectedServerId of ["hq", "r0"]) {
      expect(
        projectCorpFundedIceInstallRoute({
          ...setup,
          action: {
            ...setup.action,
            payload: {
              ...setup.action.payload,
              postInstallRezQuoteProjectedServerId: projectedServerId,
            },
          },
        }),
      ).toMatchObject({
        knowledge: "unknown",
        unknownReason: "post_install_rez_quote_drift",
      });
    }
  });

  it("preserves duplicate post-install modifier source ids", () => {
    const setup = routeSetup({
      source: handIce("filter", 456),
      targetServerId: "r1",
      currentIce: [],
      corpCredits: 5,
    });

    expect(
      projectCorpFundedIceInstallRoute({
        ...setup,
        action: {
          ...setup.action,
          payload: {
            ...setup.action.payload,
            postInstallRezQuoteReductionSourceDefinitionIds: [
              syntheticCardDefinitionId("encoder"),
              syntheticCardDefinitionId("encoder"),
            ].join(","),
          },
        },
      }),
    ).toMatchObject({
      knowledge: "known",
      effect: "progress",
    });
  });

  it("projects Sandstorm's exact first-ETR choice and one-credit funding gap", () => {
    const setup = routeSetup({
      source: handIce("sandstorm", 94),
      targetServerId: "r1",
      currentIce: [fundedIce("filter", 456, true)],
      corpCredits: 6,
    });
    const action = variableInstallAction(setup.action, sandstormRezParameter());

    const route = projectCorpFundedIceInstallRoute({
      ...setup,
      action,
    });

    expect(route).toMatchObject({
      knowledge: "known",
      effect: "no_progress",
      funded: false,
      installCredits: 1,
      creditsAfterDefense: 5,
      selectedRezCosts: [],
      after: {
        availableCorpCredits: 5,
        minimumSatisfyingRezCost: 6,
        minimumAdditionalCreditsToSatisfy: 1,
        minimumSatisfyingRezCosts: [
          {
            iceInstanceId: "sandstorm",
            credits: 6,
            variableRezChoice: {
              kind: "paid_end_the_run_subroutines",
              subroutineCount: 1,
            },
          },
        ],
        minimumSatisfyingProtection: {
          runnerAccessSuccessProbability: QUARTER,
          protectsScore: true,
        },
      },
    });
  });

  it("projects an exact alternate-subtype post-install choice", () => {
    const setup = routeSetup({
      source: handIce("credit-blocks", 75),
      targetServerId: "new_remote",
      corpCredits: 7,
      runnerRig: [runnerProgram("codeslinger", 227)],
      runnerCredits: 10,
    });
    const action = variableInstallAction(
      setup.action,
      creditBlocksRezParameter(),
    );

    const route = projectCorpFundedIceInstallRoute({
      ...setup,
      action,
    });

    expect(route).toMatchObject({
      knowledge: "known",
      effect: "satisfied",
      funded: true,
      selectedRezCosts: [
        {
          iceInstanceId: "credit-blocks",
          credits: 7,
          variableRezChoice: {
            kind: "alternate_subtype",
            selectedSubtypes: ["wall"],
          },
        },
      ],
      after: {
        protection: {
          runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
          protectsScore: true,
        },
      },
    });
  });

  it("keeps a post-install X-strength route known without crediting unmodeled protection", () => {
    const setup = routeSetup({
      source: handIce("homing-missile", 83),
      targetServerId: "new_remote",
      corpCredits: 12,
    });
    const action = variableInstallAction(
      setup.action,
      homingMissileRezParameter(),
    );

    const route = projectCorpFundedIceInstallRoute({
      ...setup,
      action,
    });
    expect(route).toMatchObject({
      knowledge: "known",
      effect: "no_progress",
      funded: false,
    });
  });

  it("classifies malformed post-install variable arithmetic as quote drift", () => {
    const setup = routeSetup({
      source: handIce("sandstorm", 94),
      targetServerId: "new_remote",
      corpCredits: 7,
    });
    const malformed = {
      ...sandstormRezParameter(),
      firstEndTheRunFinalCredits: 7,
    } satisfies VisibleVariableCorpRezCostParameter;
    const action = variableInstallAction(setup.action, malformed);

    expect(
      projectCorpFundedIceInstallRoute({
        ...setup,
        action,
      }),
    ).toMatchObject({
      knowledge: "unknown",
      effect: "unknown",
      unknownReason: "post_install_rez_quote_drift",
    });
  });
});

function routeFor(params: {
  source: VisibleCard;
  targetServerId: "new_remote" | "r1";
  currentIce?: CorpFundedScoreProtectionIceInput[];
  corpCredits: number;
  scoreReserve?: CorpScoreReserve;
  runnerRig?: VisibleCard[];
  runnerCredits?: number;
  corpAgendaPoints?: number;
  preferPostInstallSourceProgress?: boolean;
}) {
  return projectCorpFundedIceInstallRoute(routeSetup(params));
}

function routeSetup(params: {
  source: VisibleCard;
  targetServerId: "new_remote" | "r1";
  currentIce?: CorpFundedScoreProtectionIceInput[];
  corpCredits: number;
  scoreReserve?: CorpScoreReserve;
  runnerRig?: VisibleCard[];
  runnerCredits?: number;
  corpAgendaPoints?: number;
  preferPostInstallSourceProgress?: boolean;
}) {
  const currentIce = params.currentIce ?? [];
  const scoreReserve = params.scoreReserve ?? NO_RESERVE;
  const baseline = fundedAssessment({
    serverIce: currentIce,
    corpCredits: params.corpCredits,
    scoreReserve,
    ...(params.corpAgendaPoints !== undefined
      ? { corpAgendaPoints: params.corpAgendaPoints }
      : {}),
    ...(params.runnerRig ? { runnerRig: params.runnerRig } : {}),
    ...(params.runnerCredits !== undefined
      ? { runnerCredits: params.runnerCredits }
      : {}),
  });
  const need = needFor(params.targetServerId, baseline, scoreReserve);
  const action = installAction(
    params.source,
    params.targetServerId,
    params.targetServerId === "new_remote" ? 0 : currentIce.length,
  );
  const singleSource = currentIce.every((ice) => ice.rezzed === true);
  action.payload!.postInstallRezQuoteDomain = singleSource
    ? "single_source_rez"
    : "joint_rez_composition";
  if (singleSource) {
    const quotes = nativeSingleSourceQuoteFixtures(
      action,
      params.source,
      currentIce,
      params.corpCredits,
    );
    action.payload!.postInstallSourceRezBranchesQuoteJson = JSON.stringify(
      quotes.sourceBranches,
    );
    action.payload!.postInstallFortRunQuoteJson = JSON.stringify(quotes.fort);
  } else {
    // These joint consumer scenes explicitly author fixed-board facts. Native
    // tests separately bind real Engine certificates and changing receivers.
    action.payload!.postInstallFortRunQuoteJson = JSON.stringify(
      fixedFortFixture(action, params.source, currentIce),
    );
  }
  return {
    need,
    action,
    currentStateVersion: 7,
    currentCorpCredits: params.corpCredits,
    currentCorpClicks: 3,
    currentCorpAgendaPoints: params.corpAgendaPoints ?? 0,
    visibleCorpHand: [params.source],
    ...(params.targetServerId === "new_remote"
      ? {}
      : {
          currentServer: {
            id: params.targetServerId,
            ice: currentIce,
          },
        }),
    runnerRig: params.runnerRig ?? [blink()],
    runnerCredits: params.runnerCredits ?? 0,
    projectedInstallCredits:
      params.targetServerId === "new_remote" ? 0 : currentIce.length,
    projectedInstallClicks: 1,
    ...(params.preferPostInstallSourceProgress === true
      ? { preferPostInstallSourceProgress: true }
      : {}),
  };
}

function nativeSingleSourceQuoteFixtures(
  action: LegalAction,
  source: VisibleCard,
  currentIce: readonly CorpFundedScoreProtectionIceInput[],
  corpCredits: number,
) {
  const required = [
    ...new Set([
      source.definitionId!,
      ...currentIce.map((ice) => ice.definitionId!),
    ]),
  ];
  const state = createGameAfterSetup({
    seed: "funding-source-rez-receipt-fixture",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...required.map((id) => ({
          id,
          quantity:
            Number(source.definitionId === id) +
            currentIce.filter((ice) => ice.definitionId === id).length,
        })),
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (card) => !required.includes(card.id),
        ),
      ],
    },
  });
  state.stateVersion = 7;
  state.phase = "corp_action_phase";
  state.timingPoint = "corp_action.main";
  state.corp.credits = corpCredits;
  const sourceId = moveCorpCardToHq(state, source.definitionId!);
  const sourceInstance = state.cardInstances[sourceId]!;
  delete state.cardInstances[sourceId];
  state.cardInstances[source.instanceId] = {
    ...sourceInstance,
    instanceId: source.instanceId,
  };
  state.corp.hq = state.corp.hq.map((id) =>
    id === sourceId ? source.instanceId : id,
  );
  if (action.payload!.serverId === "r1")
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Fixture remote",
      ice: [],
      root: [],
    });
  for (const ice of currentIce) {
    const id = putCorpIceCopyOnServer(state, "r1", ice.definitionId!);
    const instance = state.cardInstances[id]!;
    delete state.cardInstances[id];
    state.cardInstances[ice.instanceId] = {
      ...instance,
      instanceId: ice.instanceId,
      rezzed: ice.rezzed === true,
      faceup: ice.rezzed === true,
    };
    const server = state.corp.servers.find((server) => server.id === "r1")!;
    server.ice = server.ice.map((entry) =>
      entry === id ? ice.instanceId : entry,
    );
  }
  // Only opaque fixture IDs and initial zones are staged here. All branch
  // mechanics, receipts and layer quotes come from the canonical Engine.
  const quote = visibleCorpIcePostInstallSourceRezBranchesQuote(state, action);
  const fort = visibleCorpIcePostInstallFortRunQuote(state, action);
  if (!quote || !fort) throw new Error("missing_engine_single_source_fixture");
  return { sourceBranches: quote, fort };
}

function fixedFortFixture(
  action: LegalAction,
  source: VisibleCard,
  currentIce: readonly CorpFundedScoreProtectionIceInput[],
): VisibleCorpIcePostInstallFortRunQuote {
  const target = action.payload!.serverId as "new_remote" | "r1";
  const projected = "r1" as const;
  const binding = {
    schemaVersion: 1 as const,
    context: "post_install_fort" as const,
    actionId: action.actionId,
    cardId: source.instanceId,
    iceDefinitionId: source.definitionId!,
    targetServerId: target,
    projectedServerId: projected,
    expiresAtStateVersion: 7,
    iceOrder: [...currentIce.map((ice) => ice.instanceId), source.instanceId],
  };
  const layers = [...currentIce, { ...source, rezzed: false }];
  const variable = layers.find((card) => {
    const cost = (card as CorpFundedScoreProtectionIceInput)
      .effectiveRezCostQuote;
    return (
      planningCardByDefinitionId(card.definitionId!)?.engine.variableRez !==
        undefined ||
      (cost?.complete === true && cost.costKind === "variable")
    );
  });
  if (variable)
    return {
      ...binding,
      complete: false,
      reason: "variable_rez_choice_required",
      unavailableIceId: variable.instanceId,
    };
  const ice = layers.map((card) => {
    const facts = definition(card.definitionId!);
    const strength = card.strength ?? facts.strength!;
    const quote: VisibleEffectiveIceRunQuote = card.effectiveRunQuote ?? {
      iceInstanceId: card.instanceId,
      iceDefinitionId: facts.id,
      effectiveStrength: strength,
      subroutines: (facts.subroutines ?? []).map((subroutine) => ({
        ...subroutine,
      })),
    };
    const effectiveRunQuote = {
      ...quote,
      encounterStrength: quote.encounterStrength ?? quote.effectiveStrength,
    };
    const identity = {
      ...card,
      known: true as const,
      definitionId: facts.id,
      type: "ice" as const,
      owner: "corp" as const,
      strength,
      subtypes: [...(card.subtypes ?? facts.subtypes)],
    };
    if (card.rezzed === true)
      return { ...identity, rezzed: true as const, effectiveRunQuote };
    const cost =
      card.instanceId === source.instanceId
        ? {
            context: "installed" as const,
            cardId: card.instanceId,
            targetServerId: projected,
            projectedServerId: projected,
            expiresAtStateVersion: 7,
            complete: true as const,
            costKind: "fixed" as const,
            baseCredits: source.rezCost ?? 0,
            finalCredits: source.rezCost ?? 0,
            mandatoryAdditionalCosts: { agendaPoints: 0 },
          }
        : (card as CorpFundedScoreProtectionIceInput).effectiveRezCostQuote!;
    if (!cost.complete || cost.costKind !== "fixed")
      throw new Error("variable_fixed_fort_fixture");
    return {
      ...identity,
      rezzed: false as const,
      effectivePostRezRunQuote: {
        context: "installed_post_rez" as const,
        cardId: card.instanceId,
        iceDefinitionId: facts.id,
        targetServerId: projected,
        projectedServerId: projected,
        expiresAtStateVersion: 7,
        complete: true as const,
        effectiveRunQuote,
      },
      effectiveRezCostQuote: cost,
    };
  });
  return {
    ...binding,
    complete: true,
    rezComposition: { status: "independent_fixed_branches" },
    ice,
  };
}

function needFor(
  targetServerId: "new_remote" | "r1",
  baseline: CorpFundedScoreProtectionAssessment,
  scoreReserve: CorpScoreReserve,
): CorpFundedRemoteAccessRiskNeed {
  return {
    needId: `need:${targetServerId}`,
    parentProjectId: "score-project",
    targetServerId,
    observedAtStateVersion: 7,
    objective: {
      kind: "funded_remote_access_risk",
      maximumRunnerAccessSuccessProbability: QUARTER,
      policySource: "test-policy",
    },
    scoreReserve,
    baseline,
  };
}

function fundedAssessment(params: {
  serverIce: CorpFundedScoreProtectionIceInput[];
  corpCredits: number;
  corpClicks?: number;
  scoreReserve?: CorpScoreReserve;
  threshold?: typeof QUARTER | typeof HALF;
  runnerRig?: VisibleCard[];
  runnerCredits?: number;
  corpAgendaPoints?: number;
  requireCompleteRezAssessment?: true;
}): CorpFundedScoreProtectionAssessment {
  return assessBestFundedCorpScoreProtection({
    serverIce: params.serverIce,
    runnerRig: params.runnerRig ?? [blink()],
    runnerCredits: params.runnerCredits ?? 0,
    targetServerId: "r1",
    observedAtStateVersion: 7,
    availableCorpCredits: params.corpCredits,
    availableCorpClicks: params.corpClicks ?? 3,
    availableCorpAgendaPoints: params.corpAgendaPoints ?? 0,
    scoreReserve: params.scoreReserve ?? NO_RESERVE,
    maximumRunnerAccessSuccessProbability: params.threshold ?? QUARTER,
    ...(params.requireCompleteRezAssessment
      ? { requireCompleteRezAssessment: true }
      : {}),
  });
}

function variableInstallAction(
  action: LegalAction,
  parameter: Exclude<VisibleVariableCorpRezCostParameter, { kind: "x_counters" }>,
): LegalAction {
  const variablePayload =
    parameter.kind === "x_strength"
      ? {
          postInstallRezQuoteVariableRezKind: parameter.kind,
          postInstallRezQuoteVariableAdditionalCreditsPerValue:
            parameter.additionalCreditsPerValue,
          postInstallRezQuoteVariableMinValue: parameter.minValue,
          postInstallRezQuoteVariableMaxValue: parameter.maxValue,
          postInstallRezQuoteVariableMinValueFinalCredits:
            parameter.minValueFinalCredits,
          postInstallRezQuoteVariableMaxValueFinalCredits:
            parameter.maxValueFinalCredits,
          postInstallRezQuoteVariableEffectiveStrengthFromValue:
            parameter.effectiveStrengthFromValue,
          ...(parameter.traceLimitFromValue
            ? { postInstallRezQuoteVariableTraceLimitFromValue: true }
            : {}),
        }
      : parameter.kind === "paid_end_the_run_subroutines"
        ? {
            postInstallRezQuoteVariableRezKind: parameter.kind,
            postInstallRezQuoteVariableAdditionalCreditsPerSubroutine:
              parameter.additionalCreditsPerSubroutine,
            postInstallRezQuoteVariableMinSubroutines: parameter.minSubroutines,
            postInstallRezQuoteVariableMinSubroutinesFinalCredits:
              parameter.minSubroutinesFinalCredits,
            postInstallRezQuoteVariableFirstEndTheRunSubroutineCount:
              parameter.firstEndTheRunSubroutineCount,
            postInstallRezQuoteVariableFirstEndTheRunFinalCredits:
              parameter.firstEndTheRunFinalCredits,
          }
        : {
            postInstallRezQuoteVariableRezKind: parameter.kind,
            postInstallRezQuoteVariableBaseSubtypes:
              parameter.baseSubtypes.join(","),
            postInstallRezQuoteVariableBaseSubtypesFinalCredits:
              parameter.baseSubtypesFinalCredits,
            postInstallRezQuoteVariableAlternateSubtypes:
              parameter.alternateSubtypes.join(","),
            postInstallRezQuoteVariableAlternateSubtypesAdditionalCredits:
              parameter.alternateSubtypesAdditionalCredits,
            postInstallRezQuoteVariableAlternateSubtypesFinalCredits:
              parameter.alternateSubtypesFinalCredits,
          };
  return {
    ...action,
    payload: {
      ...action.payload,
      postInstallRezQuoteCostKind: "variable",
      ...variablePayload,
    },
  };
}

function installAction(
  source: VisibleCard,
  serverId: "new_remote" | "r1",
  existingIceCount: number,
): LegalAction {
  const installCredits = serverId === "new_remote" ? 0 : existingIceCount;
  const sourceDefinition = definition(source.definitionId!);
  return {
    actionId: `install:${source.instanceId}:${serverId}`,
    side: "corp",
    type: "install_card",
    label: `Install ${source.title}`,
    source: source.instanceId,
    timingPoint: "corp_action.main",
    costs: [
      {
        clicks: 1,
        ...(installCredits > 0 ? { credits: installCredits } : {}),
      },
    ],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: 7,
    payload: {
      cardId: source.instanceId,
      serverId,
      placement: "ice",
      ...(serverId === "new_remote"
        ? {}
        : {
            iceInstallBaseCost: existingIceCount,
            iceInstallAdditionalCost: 0,
            iceInstallReduction: 0,
            iceInstallTotalCost: installCredits,
          }),
      postInstallRezQuoteCardId: source.instanceId,
      postInstallRezQuoteTargetServerId: serverId,
      postInstallRezQuoteProjectedServerId:
        serverId === "new_remote" ? "r1" : serverId,
      postInstallEffectiveRunQuoteJson: JSON.stringify({
        iceInstanceId: source.instanceId,
        iceDefinitionId: sourceDefinition.id,
        effectiveStrength: sourceDefinition.strength!,
        subroutines: (sourceDefinition.subroutines ?? []).map((subroutine) => ({
          ...subroutine,
        })),
      } satisfies VisibleEffectiveIceRunQuote),
      postInstallRezQuoteExpiresAtStateVersion: 7,
      postInstallRezQuoteComplete: true,
      postInstallRezQuoteCostKind: "fixed",
      postInstallRezQuoteBaseCredits: source.rezCost ?? 0,
      postInstallRezQuoteFinalCredits: source.rezCost ?? 0,
      postInstallRezQuoteMandatoryAgendaPointCost: 0,
    },
  };
}

function variableFundedIce(
  instanceId: string,
  definitionId: number,
  variableParameter: VisibleVariableCorpRezCostParameter,
): CorpFundedScoreProtectionIceInput {
  const card = definition(definitionId);
  return {
    instanceId,
    definitionId,
    known: true,
    rezzed: false,
    ...(card.strength !== undefined ? { strength: card.strength } : {}),
    subtypes: card.subtypes.slice(),
    effectiveRezCostQuote: {
      context: "installed",
      cardId: instanceId,
      targetServerId: "r1",
      projectedServerId: "r1",
      expiresAtStateVersion: 7,
      complete: true,
      costKind: "variable",
      baseCredits: card.rezCost ?? 0,
      finalCredits: card.rezCost ?? 0,
      mandatoryAdditionalCosts: { agendaPoints: 0 },
      variableParameter,
    },
  };
}

function sandstormRezParameter(): Extract<
  VisibleVariableCorpRezCostParameter,
  { kind: "paid_end_the_run_subroutines" }
> {
  return {
    kind: "paid_end_the_run_subroutines",
    additionalCreditsPerSubroutine: 2,
    minSubroutines: 0,
    minSubroutinesFinalCredits: 4,
    firstEndTheRunSubroutineCount: 1,
    firstEndTheRunFinalCredits: 6,
  };
}

function creditBlocksRezParameter(): Extract<
  VisibleVariableCorpRezCostParameter,
  { kind: "alternate_subtype" }
> {
  return {
    kind: "alternate_subtype",
    baseSubtypes: ["sentry"],
    baseSubtypesFinalCredits: 6,
    alternateSubtypes: ["wall"],
    alternateSubtypesAdditionalCredits: 1,
    alternateSubtypesFinalCredits: 7,
  };
}

function homingMissileRezParameter(): Extract<
  VisibleVariableCorpRezCostParameter,
  { kind: "x_strength" }
> {
  return {
    kind: "x_strength",
    additionalCreditsPerValue: 1,
    minValue: 0,
    maxValue: 8,
    minValueFinalCredits: 4,
    maxValueFinalCredits: 12,
    effectiveStrengthFromValue: true,
    traceLimitFromValue: true,
  };
}

function fundedIce(
  instanceId: string,
  definitionId: number,
  rezzed: boolean,
): CorpFundedScoreProtectionIceInput & {
  effectiveRezCostQuote: Extract<
    VisibleCorpRezCostQuote,
    { context: "installed"; complete: true }
  >;
} {
  const card = definition(definitionId);
  return {
    instanceId,
    definitionId,
    known: true,
    rezzed,
    ...(card.strength !== undefined ? { strength: card.strength } : {}),
    subtypes: card.subtypes.slice(),
    effectiveRezCostQuote: {
      context: "installed",
      cardId: instanceId,
      targetServerId: "r1",
      projectedServerId: "r1",
      expiresAtStateVersion: 7,
      complete: true,
      costKind: "fixed",
      baseCredits: card.rezCost ?? 0,
      finalCredits: card.rezCost ?? 0,
      mandatoryAdditionalCosts: { agendaPoints: 0 },
    },
  };
}

function handIce(instanceId: string, definitionId: number): VisibleCard {
  const card = definition(definitionId);
  return {
    instanceId,
    definitionId,
    known: true,
    title: card.title,
    type: "ice",
    strength: card.strength,
    subtypes: card.subtypes.slice(),
    rezCost: card.rezCost,
    owner: "corp",
  } as VisibleCard;
}

function blink(): VisibleCard {
  return runnerProgram("blink", 219);
}

function runnerProgram(instanceId: string, definitionId: number): VisibleCard {
  const card = definition(definitionId);
  return {
    instanceId,
    definitionId: card.id,
    known: true,
    title: card.title,
    type: "program",
    strength: card.strength,
    subtypes: card.subtypes.slice(),
    owner: "runner",
  } as VisibleCard;
}

function recurringCreditPool(
  instanceId: string,
  use: "using_icebreaker_during_run_non_noisy",
): VisibleCard {
  const card = definition(223);
  return {
    instanceId,
    definitionId: card.id,
    known: true,
    title: card.title,
    type: "program",
    subtypes: card.subtypes.slice(),
    owner: "runner",
    counterDisplays: [
      {
        id: `${instanceId}-recurring`,
        amount: 1,
        displayKind: "recurring_credit",
        label: "Recurring credits",
        ariaLabel: "Recurring credits",
        creditPool: {
          kind: "recurring_credit",
          uses: [use],
        },
      },
    ],
  } as VisibleCard;
}

function definition(definitionId: number) {
  const card = planningCardFactsByDefinitionId(definitionId);
  if (!card) throw new Error(`Missing test definition ${definitionId}`);
  return card;
}
