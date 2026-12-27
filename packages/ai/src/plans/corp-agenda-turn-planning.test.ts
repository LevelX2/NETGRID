import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import type { CorpEconomyNeedSignal } from "../corp/economy/economy-types";
import type { CorpDefenseSignal } from "./corp-defense-contracts";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import { CURRENT_RULES_BASELINE, type AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";

import { planInstanceIdForProposal } from "./plan-instance";
import {
  buildPlanningRulesContext,
  buildPlanningStateIdentity,
} from "./turn-planning-contracts";
import { buildCorpAgendaTurnPlanningSlice } from "../corp/score/corp-agenda-turn-planning";
import { campaignDisposition } from "../corp/score/corp-agenda-turn-planning";
import type { KnownCorpFundedIceInstallRouteProjection } from "../runtime/corp-funded-score-protection";

describe("Corp agenda turn-planning vertical slice", () => {
  it("observes two specific families before the affordability and dominance filters without admitting them", () => {
    const input = decisionInput();
    const score = project(2);
    input.playerView.own.clicks = 0;
    const samples: string[][] = [];
    const slice = buildSlice(
      input,
      score,
      [agendaCandidate(), iceCandidate("remote-ice", "r1")],
      undefined,
      undefined,
      (all, affordable) =>
        samples.push(
          all.map((line) => line.family),
          affordable.map((line) => line.family),
        ),
    );
    expect(samples).toEqual([["pure_rush", "safe_setup"], []]);
    expect(slice.lines).toEqual([]);
  });
  it("compares complete fixed score costs without rewarding an install prefix twice", () => {
    const input = decisionInput();
    const value = (
      credits: number,
      clicks: number,
      points = 2,
      terminal = false,
    ) => {
      const signal = project(points);
      delete signal.openingRush;
      delete signal.protectionNeed;
      signal.feasible = true;
      signal.sameTurnCloseout = true;
      signal.terminalScore = terminal;
      signal.sameTurnConversionProof = "engine_quoted_path";
      signal.sameTurnConversionResourceCost = {
        stateVersion: 20,
        credits,
        clicks,
      };
      return buildSlice(input, signal, [agendaCandidate()], []).lines.find(
        (line) => line.family === "pure_rush",
      )!.evaluation.agendaProgress;
    };
    // Equal completed points/actions, different whole-path credit costs.
    expect(value(3, 3)).toBeGreaterThan(value(6, 3));
    expect(value(3, 2)).toBeGreaterThan(value(3, 3));
    // New agendas retain their additional nonterminal payoff; no installed-card override.
    expect(value(6, 3, 3)).toBeGreaterThan(value(3, 3, 2));
    // Surplus points after the same immediate win buy no additional utility.
    expect(value(3, 3, 3, true)).toBe(value(3, 3, 2, true));
  });

  it.each([
    { stateVersion: 19, credits: 3, clicks: 3 },
    { stateVersion: 20, credits: -1, clicks: 3 },
    { stateVersion: 20, credits: 3, clicks: 1.5 },
  ])(
    "rejects invalid complete score cost %j rather than replacing it",
    (cost) => {
      const signal = project(2);
      delete signal.openingRush;
      delete signal.protectionNeed;
      signal.feasible = true;
      signal.sameTurnCloseout = true;
      signal.sameTurnConversionProof = "engine_quoted_path";
      signal.sameTurnConversionResourceCost = cost;
      expect(() =>
        buildSlice(decisionInput(), signal, [agendaCandidate()], []),
      ).toThrow("invalid_support_graph");
    },
  );

  it.each([false, true])(
    "does not invent an unquoted advancement after installation: %s",
    (sameTurnCloseout) => {
      const input = decisionInput();
      const signal = project(3);
      delete signal.openingRush;
      signal.feasible = true;
      signal.sameTurnCloseout = sameTurnCloseout;
      if (sameTurnCloseout) {
        signal.sameTurnConversionProof = "engine_quoted_path";
        signal.sameTurnConversionCreditHorizon = {
          stateVersion: input.playerView.stateVersion,
          creditsBeforeScorePayout: 0,
        };
      }
      const slice = buildSlice(input, signal, [agendaCandidate()], []);
      const line = slice.lines.find((entry) => entry.family === "pure_rush")!;
      expect(line).toBeDefined();
      expect(
        line.nodes.map((node) => node.invocation.semanticActionType),
      ).toEqual(["install.card"]);
      expect(line.evaluation.agendaProgress).toBe(165);
    },
  );
  it.each(["current", "stale", "missing_proof", "wrong_action"] as const)(
    "binds the operation head of a quoted same-turn Score conversion: %s",
    (variant) => {
      const input = decisionInput();
      const head = {
        ...agendaCandidate(),
        actionId: "overtime",
        sourceCardInstanceId: "operation-1",
        actionType: "play_operation",
        semanticActionType: "score_conversion.gain_action_capacity",
      } as ActionSemanticCandidate;
      const { openingRush: _openingRush, ...base } = project(2);
      const signal: CorpScoreProjectSignal = {
        ...base,
        phase: "convert_agenda",
        feasible: true,
        sameTurnCloseout: true,
        sameTurnConversionProof: "engine_quoted_path",
        sameTurnConversionCreditHorizon: {
          stateVersion: input.playerView.stateVersion,
          creditsBeforeScorePayout: 3,
        },
        actionIds: [head.actionId],
        routeSemanticActionTypes: [head.semanticActionType],
      };
      if (variant === "stale")
        signal.sameTurnConversionCreditHorizon!.stateVersion--;
      if (variant === "missing_proof") delete signal.sameTurnConversionProof;
      if (variant === "wrong_action") signal.actionIds = ["other-operation"];
      const slice = buildSlice(input, signal, [head], []);
      expect(slice.lines.length).toBe(variant === "current" ? 1 : 0);
      if (variant === "current")
        expect(slice.lines[0]).toMatchObject({
          family: "score_continuation",
          currentActionId: "overtime",
          evaluation: { defense: 0 },
        });
    },
  );

  it("carries exact emergency access risk into competing turn lines", () => {
    const input = decisionInput();
    const risk = (
      access: number,
      creditsLeft: number,
      unknown = false,
      terminal = false,
      sameTurnCloseout = false,
    ) => {
      const signal = project(2);
      delete signal.openingRush;
      signal.feasible = true;
      signal.deadlinePressure = true;
      signal.sameTurnCloseout = sameTurnCloseout;
      signal.conversion = {
        remainingAdvancementClicks: 5,
        remainingScoreCredits: 5,
        existingRemoteIceCount: 3,
        existingRemoteRezzedIceCount: 3,
        residentParent: false,
        runnerStealPoints: terminal ? 3 : 2,
        runnerStealIsMatchpoint: terminal,
        realizedStrategySupportCount: 0,
      };
      const baseline = {
        knowledge: unknown ? "unknown" : "known",
        protection: {
          runnerAccessSuccessProbability: { numerator: access, denominator: 1 },
          runnerCreditsRemainingOnBestAccessPath: creditsLeft,
        },
      } as unknown as NonNullable<
        CorpScoreProjectSignal["protectionNeed"]
      >["baseline"];
      signal.protectionNeed = { ...signal.protectionNeed!, baseline };
      const slice = buildSlice(input, signal, [agendaCandidate()], []);
      return slice.lines.find((line) => line.family === "pure_rush")!.evaluation
        .risk;
    };
    expect(risk(0, 0)).toBeLessThan(risk(1, 0));
    expect(risk(1, 2)).toBeLessThan(risk(1, 10));
    expect(risk(0, 0, true)).toBeGreaterThanOrEqual(risk(1, 0));
    expect(risk(1, 2, false, true)).toBeGreaterThan(risk(1, 2));
    expect(risk(0, 0, true, true)).toBeGreaterThan(risk(0, 0, true));
    expect(risk(0, 0, false, true)).toBe(0);
    expect(risk(1, 2, false, true, true)).toBe(0);
  });

  it("builds pure rush, combined rush, and safe setup without duplicate payoff ownership", () => {
    const input = decisionInput();
    const scoreProject = project(2);
    const slice = buildSlice(
      input,
      scoreProject,
      [
        agendaCandidate(),
        iceCandidate("remote-ice", "r1"),
        iceCandidate("rd-ice", "rd"),
        economyCandidate(),
      ],
      fundedProviders(scoreProject),
    );

    expect(slice.lines.map((line) => line.family).sort()).toEqual([
      "combined_rush",
      "pure_rush",
      "safe_setup",
    ]);
    expect(
      slice.lines.find((line) => line.family === "combined_rush")?.nodes,
    ).toHaveLength(3);
    const pure = slice.lines.find((line) => line.family === "pure_rush")!;
    expect(pure.evaluation.defense).toBe(0);
    expect(
      pure.valueClaims.some(
        (claim) => claim.ownerModuleId === "corp.defend_servers",
      ),
    ).toBe(false);
    for (const family of ["combined_rush", "safe_setup"] as const) {
      const protectedLine = slice.lines.find((line) => line.family === family)!;
      expect(protectedLine.evaluation.defense).toBe(
        family === "combined_rush" ? 25 : 18,
      );
      expect(
        protectedLine.valueClaims.some(
          (claim) =>
            claim.ownerModuleId === "corp.defend_servers" &&
            claim.contributionKind === "risk_reduction",
        ),
      ).toBe(true);
    }
    for (const line of slice.lines) {
      expect(
        line.valueClaims.filter(
          (claim) => claim.componentKey === "score_window_progress",
        ),
      ).toEqual([
        expect.objectContaining({ ownerModuleId: "corp.score_agenda" }),
      ]);
      expect(
        line.valueClaims
          .filter((claim) => claim.ownerModuleId === "corp.defend_servers")
          .every((claim) => claim.contributionKind === "risk_reduction"),
      ).toBe(true);
      expect(
        line.valueClaims
          .filter((claim) => claim.ownerModuleId === "corp.economy")
          .every((claim) => claim.componentKey === "net_liquidity_delta"),
      ).toBe(true);
    }
  });

  it.each([
    "same_card",
    "staging",
    "unfunded",
    "joint_credit_gap",
    "unbound_central",
    "mismatched_action",
  ])(
    "excludes combined protection without a jointly executable Defense witness: %s",
    (kind) => {
      const input = decisionInput();
      const scoreProject = project(2);
      const candidates = [
        agendaCandidate(),
        iceCandidate("remote-ice", "r1"),
        iceCandidate("rd-ice", "rd"),
      ];
      const providers = fundedProviders(scoreProject);
      const remote = providers[0]!;
      const central = providers[1]!;
      if (
        remote.kind !== "score_protection_install" ||
        central.kind !== "generic" ||
        !central.installRoute
      )
        throw new Error("invalid test witness");
      if (kind === "same_card") {
        candidates[2]!.sourceCardInstanceId = "remote-ice";
        central.installRoute = {
          ...central.installRoute,
          projection: {
            ...central.installRoute.projection,
            sourceCardInstanceId: "remote-ice",
          },
        };
      }
      if (kind === "staging")
        providers[0] = scoreProtectionProvider(
          scoreProject.protectionNeed!.needId,
          "remote-ice",
        );
      if (kind === "unfunded")
        remote.projection = { ...remote.projection, funded: false };
      // Each install+rez costs 4 and individually preserves the 3-credit score reserve.
      // The combined 8-credit defense cannot preserve that reserve from 10 credits.
      if (kind === "joint_credit_gap") {
        remote.projection = protectionProjection("remote-ice", "r1", 4);
        central.installRoute = {
          ...central.installRoute,
          projection: protectionProjection("rd-ice", "rd", 4),
        };
      }
      if (kind === "unbound_central") providers.pop();
      if (kind === "mismatched_action") central.actionIds = ["unrelated"];
      const slice = buildSlice(input, scoreProject, candidates, providers);
      expect(slice.lines.some((line) => line.family === "combined_rush")).toBe(
        false,
      );
      expect(slice.lines.some((line) => line.family === "pure_rush")).toBe(
        true,
      );
      expect(slice.lines.some((line) => line.family === "safe_setup")).toBe(
        true,
      );
    },
  );

  it("keeps an unquoted staging prefix outside the completed-goal randomization band", () => {
    const input = decisionInput();
    const candidates = [
      agendaCandidate(),
      iceCandidate("remote-hardening", "r1"),
    ];
    const slice = buildSlice(input, project(0), candidates);

    expect(slice.randomizationEligibility).toBeUndefined();
    expect(slice.selectionReason).toBe("best_expected_value");
    expect(slice.opportunityKey).toBe("opening-rush:2:agenda-1:r1");
  });

  it("is deterministic under candidate enumeration order", () => {
    const input = decisionInput();
    const candidates = [
      agendaCandidate(),
      iceCandidate("remote-ice", "r1"),
      iceCandidate("rd-ice", "rd"),
      economyCandidate(),
    ];
    const first = buildSlice(input, project(2), candidates);
    const reordered = buildSlice(input, project(2), [...candidates].reverse());

    const decisionFacts = (slice: typeof first) => {
      const routeFacts = (line: (typeof first.lines)[number]) => ({
        family: line.family,
        head: line.currentActionId,
        parentNeed: line.parentNeedId,
        nodes: line.nodes.map((node) => ({
          owner: node.ownerModuleId,
          plan: node.planInstanceId,
          invocation: node.invocation.invocationKey,
          projectedOnly: node.projectedOnly,
        })),
        clicks: line.totalClickCost,
        credits: line.totalCreditCost,
        expectedValue: line.evaluation.expectedValue,
        worstCaseFloor: line.evaluation.worstCaseFloor,
      });
      return {
        selected: slice.lines
          .filter((line) => line.lineId === slice.selectedLineId)
          .map(routeFacts),
        alternatives: slice.lines.map(routeFacts).sort((a, b) =>
          JSON.stringify(a).localeCompare(JSON.stringify(b)),
        ),
        prerequisite: slice.currentHeadPrerequisiteDisposition,
        selectionReason: slice.selectionReason,
        campaignDisposition: slice.campaignDisposition,
        opportunityKey: slice.opportunityKey,
        randomization: slice.randomizationEligibility,
      };
    };
    expect(decisionFacts(reordered)).toEqual(decisionFacts(first));
  });

  it("waits across the opponent turn and abandons only after objective invalidation", () => {
    const input = decisionInput();
    const waiting = structuredClone(input);
    waiting.playerView.activeSide = "runner";
    expect(campaignDisposition(waiting, project(2))).toBe(
      "await_opponent_outcome",
    );

    const invalidated = structuredClone(input);
    invalidated.playerView.servers = invalidated.playerView.servers.filter(
      (server) => server.id !== "r1",
    );
    expect(campaignDisposition(invalidated, project(2))).toBe("abandon");
  });

  it("materializes safe setup from a bound protection provider without an agenda head", () => {
    const input = decisionInput();
    const blocked = {
      ...project(2),
      actionIds: undefined,
      feasible: false,
      protectionNeed: {
        ...project(2).protectionNeed,
        needId: "score-protection:agenda-1:r1:revision-2",
        parentProjectId: "agenda:agenda-1:r1",
        targetServerId: "r1",
        observedAtStateVersion: input.playerView.stateVersion,
      },
    } as unknown as CorpScoreProjectSignal;

    const slice = buildSlice(
      input,
      blocked,
      [iceCandidate("remote-hardening", "r1"), economyCandidate()],
      [
        scoreProtectionProvider(
          "score-protection:agenda-1:r1:revision-2",
          "remote-hardening",
        ),
      ],
    );

    expect(slice.lines).toEqual([
      expect.objectContaining({
        family: "safe_setup",
        currentActionId: "remote-hardening",
        parentNeedId: "score-protection:agenda-1:r1:revision-2",
        providerModuleId: "corp.defend_servers",
        expectedNeedProgress: "monotonic_protection_improvement",
      }),
    ]);
    expect(slice.campaignDisposition).toBe("continue");
    expect(slice.evidenceCodes).not.toContain(
      "agenda_slice_missing_exact_agenda_head",
    );
  });

  it("excludes an infeasible non-opening agenda head instead of publishing a false complete rush line", () => {
    const input = decisionInput();
    const { openingRush: _openingRush, ...nonOpeningProject } = project(2);
    const blocked = {
      ...nonOpeningProject,
      feasible: false,
      evidenceCode: "corp_score_horizon_unbounded:new_remote",
    } satisfies CorpScoreProjectSignal;

    const slice = buildSlice(input, blocked, [
      agendaCandidate(),
      economyCandidate(),
    ]);

    expect(slice.lines).toEqual([]);
    expect(slice.selectionReason).toBe("no_complete_line");
    expect(slice.campaignDisposition).toBe("blocked_replan");
    expect(slice.evidenceCodes).toContain(
      "agenda_slice_infeasible_agenda_head_excluded",
    );
  });

  it.each([false, true])(
    "keeps the published funding dependency ahead of a parent with feasible=%s",
    (feasible) => {
      const input = decisionInput();
      const { openingRush: _openingRush, ...baseProject } = project(2);
      const fundingMilestone = {
        kind: "score_credit_milestone",
        basis: { kind: "score_conversion_floor" },
        targetCredits: 4,
        observedCredits: 0,
        remainingGap: 4,
        priorityClass: "P4",
        hardness: "soft",
        deadline: "multi_turn",
        releaseCondition: "parent_invalidated_or_higher_priority_preemption",
      } as const;
      const blocked = {
        ...baseProject,
        feasible,
        fundingMilestone,
      } satisfies CorpScoreProjectSignal;
      const parentPlanInstanceId = planInstanceIdForProposal({
        moduleId: "corp.score_agenda",
        dedupeKey: blocked.projectId,
      });
      const fundingNeed = {
        kind: "parent_funding",
        needId: `score-support:${blocked.projectId}`,
        gap: 4,
        actionIds: ["economy"],
        parentPlanInstanceId,
        parentNeedId: `score-support:${blocked.projectId}`,
        scoreFundingMilestone: fundingMilestone,
        delegatedPriorityClass: "P4",
        urgentForScore: true,
        evidenceCode: blocked.evidenceCode,
      } satisfies CorpEconomyNeedSignal;

      const slice = buildSlice(
        input,
        blocked,
        [agendaCandidate(), economyCandidate(2)],
        [],
        [fundingNeed],
      );

      expect(slice.lines).toEqual([
        expect.objectContaining({
          family: "fund_setup",
          currentActionId: "economy",
          parentNeedId: `score-support:${blocked.projectId}`,
          providerModuleId: "corp.economy",
          expectedNeedProgress: "net_funding_gap_reduction",
          fundingGapBefore: 4,
          totalCreditCost: 2,
          remainingCredits: 13,
          evaluation: expect.objectContaining({
            agendaProgress: 0,
            defense: 0,
            economy: 3,
          }),
          campaignQuote: expect.objectContaining({
            nextMilestoneId: "score_funding_gap_reduced",
            commitment: "soft",
          }),
        }),
      ]);
      expect(slice.lines[0]?.valueClaims).toEqual([
        expect.objectContaining({
          ownerModuleId: "corp.economy",
          contributionKind: "funding_gap_reduction",
          amount: 3,
        }),
      ]);
      expect(slice.currentHeadPrerequisiteDisposition).toBe(
        "awaits_published_funding",
      );
    },
  );

  it.each([
    ["advance_agenda", "score.advance_card", "advance_card"],
    ["score_agenda", "score.agenda", "score_agenda"],
  ] as const)(
    "publishes only the exact installed %s head",
    (phase, semanticActionType, actionType) => {
      const { openingRush: _openingRush, ...base } = project(2);
      const current = {
        ...agendaCandidate(),
        semanticActionType,
        actionId: "current-score-head",
        actionType,
        costProfile: {
          ...agendaCandidate().costProfile,
          clickCost: phase === "score_agenda" ? 0 : 1,
        },
      } as ActionSemanticCandidate;
      const signal = {
        ...base,
        phase,
        feasible: true,
        fundingGap: 0,
        actionIds: [current.actionId],
      } satisfies CorpScoreProjectSignal;
      const slice = buildSlice(decisionInput(), signal, [current], []);
      expect(slice.lines).toHaveLength(1);
      expect(slice.currentHeadPrerequisiteDisposition).toBe("ready");
      expect(slice.lines[0]).toMatchObject({
        family: "score_continuation",
        currentActionId: current.actionId,
        evaluation: { defense: 0 },
      });
      expect(slice.lines[0]!.nodes).toHaveLength(1);
      expect(slice.campaignDisposition).toBe("continue");
      expect(slice.selectionReason).not.toBe(
        "engine_randomized_opening_rush_posture",
      );
    },
  );

  it("preserves the explicit current-install-only scope despite a future funding gap", () => {
    const { openingRush: _openingRush, ...base } = project(2);
    const signal = {
      ...base,
      feasible: true,
      fundingGap: 19,
      uncertainty: { currentActionScope: "exact_install_only" },
    } as CorpScoreProjectSignal;
    const slice = buildSlice(decisionInput(), signal, [agendaCandidate()], []);
    expect(slice.currentHeadPrerequisiteDisposition).toBe("ready");
    expect(slice.lines[0]).toMatchObject({
      family: "pure_rush",
      currentActionId: "install-agenda",
    });
  });

  it("does not retain fund setup after the published score gap is closed", () => {
    const input = decisionInput();
    const { openingRush: _openingRush, ...baseProject } = project(2);
    const completedMilestone = {
      kind: "score_credit_milestone",
      basis: { kind: "score_conversion_floor" },
      targetCredits: 4,
      observedCredits: 4,
      remainingGap: 0,
      priorityClass: "P4",
      hardness: "soft",
      deadline: "multi_turn",
      releaseCondition: "parent_invalidated_or_higher_priority_preemption",
    } as const;
    const blocked = {
      ...baseProject,
      feasible: false,
      fundingMilestone: completedMilestone,
    } satisfies CorpScoreProjectSignal;
    const parentPlanInstanceId = planInstanceIdForProposal({
      moduleId: "corp.score_agenda",
      dedupeKey: blocked.projectId,
    });
    const completedFundingNeed = {
      kind: "parent_funding",
      needId: `score-support:${blocked.projectId}`,
      gap: 0,
      actionIds: ["economy"],
      parentPlanInstanceId,
      parentNeedId: `score-support:${blocked.projectId}`,
      scoreFundingMilestone: completedMilestone,
      delegatedPriorityClass: "P4",
      urgentForScore: true,
      evidenceCode: blocked.evidenceCode,
    } satisfies CorpEconomyNeedSignal;

    const slice = buildSlice(
      input,
      blocked,
      [agendaCandidate(), economyCandidate()],
      [],
      [completedFundingNeed],
    );

    expect(slice.lines).toEqual([]);
    expect(slice.evidenceCodes).toContain(
      "agenda_slice_infeasible_agenda_head_excluded",
    );
  });
});

function buildSlice(
  input: AiDecisionInput,
  scoreProject: CorpScoreProjectSignal,
  candidates: ActionSemanticCandidate[],
  defenseNeeds?: CorpDefenseSignal[],
  economyNeeds?: CorpEconomyNeedSignal[],
  observeCandidates?: Parameters<
    typeof buildCorpAgendaTurnPlanningSlice
  >[0]["observeCandidates"],
) {
  const protectionNeedId = scoreProject.protectionNeed?.needId;
  const remoteProvider = candidates
    .filter(
      (candidate) =>
        candidate.semanticActionType === "install.card" &&
        candidate.sourceCardInstanceId !== scoreProject.agendaInstanceId &&
        candidate.targetContext?.selectedTargets.some(
          (target) => target.targetId === scoreProject.serverId,
        ),
    )
    .sort((left, right) => left.actionId.localeCompare(right.actionId))[0];
  return buildCorpAgendaTurnPlanningSlice({
    ...(observeCandidates ? { observeCandidates } : {}),
    input,
    project: scoreProject,
    candidates,
    defenseNeeds:
      defenseNeeds ??
      (protectionNeedId && remoteProvider
        ? [scoreProtectionProvider(protectionNeedId, remoteProvider.actionId)]
        : []),
    ...(economyNeeds ? { economyNeeds } : {}),
    rulesContext: buildPlanningRulesContext({
      rulesBaseline: CURRENT_RULES_BASELINE,
      formatProfileId: "agenda-slice-test",
      cardPoolSnapshotId: "agenda-slice-test",
    }),
    stateIdentity: buildPlanningStateIdentity(input),
  });
}

function project(agendaPoints: number): CorpScoreProjectSignal {
  return {
    projectId: "agenda:agenda-1:r1",
    agendaDefinitionId: syntheticCardDefinitionId("agenda-definition"),
    agendaInstanceId: "agenda-1",
    agendaPoints,
    serverId: "r1",
    actionIds: ["install-agenda"],
    phase: "install_agenda",
    sameTurnCloseout: false,
    terminalScore: false,
    feasible: false,
    protectionNeed: {
      scoreReserve: {
        creditBreakdown: [{ reserveId: "agenda", credits: 3 }],
        hardClickReserve: 0,
      },
      needId: "score-protection:agenda:agenda-1:r1:revision-1",
      parentProjectId: "agenda:agenda-1:r1",
      targetServerId: "r1",
      observedAtStateVersion: 20,
    } as unknown as NonNullable<CorpScoreProjectSignal["protectionNeed"]>,
    evidenceCode: "corp_opening_rush_engine_randomized",
    openingRush: {
      status: "qualified",
      admission: "engine_randomized",
      acceptancePercent: 50,
      quote: {
        schemaVersion: "corp-opening-rush-v1",
        opportunityKey: "opening-rush:2:agenda-1:r1",
        agendaInstanceId: "agenda-1",
        agendaDefinitionId: syntheticCardDefinitionId("agenda-definition"),
        targetServerId: "r1",
        observedAtTurnSerial: 2,
        firstContestTurnSerial: 3,
        actionId: "install-agenda",
        installClickCost: 1,
        installCreditCost: 0,
        scoreReserveCredits: 3,
        rezReserveCredits: 2,
        clicksAfterDefense: 2,
        creditsAfterDefense: 7,
        runnerAccessSuccessProbability: { numerator: 1, denominator: 2 },
        maximumOpeningRushAccessProbability: {
          numerator: 1,
          denominator: 2,
        },
        publicRandomBreakerInstanceIds: ["breaker-1"],
        publicStagedBreakerInstanceIds: [],
        centralThreatStatus: "known_nonacute",
      },
      evidence: ["opening_rush_admission:engine_randomized"],
    },
  };
}

function scoreProtectionProvider(
  parentNeedId: string,
  actionId: string,
): CorpDefenseSignal {
  return {
    kind: "score_protection_staging_install",
    defenseId: "score-protection-staging:agenda-1:r1",
    serverId: "r1",
    phase: "install_ice",
    parentProjectId: "agenda:agenda-1:r1",
    parentNeedId,
    delegatedPriorityClass: "P4",
    actionId,
    sourceCardInstanceId: actionId,
    sourceDefinitionId: syntheticCardDefinitionId(`${actionId}-definition`),
    evidenceCode: "score_protection_staging_install:test",
  };
}

function protectionProjection(
  actionId: string,
  serverId: string,
  credits = 2,
): KnownCorpFundedIceInstallRouteProjection & { effect: "satisfied" } {
  return {
    actionId,
    sourceCardInstanceId: actionId,
    sourceDefinitionId: syntheticCardDefinitionId(`${actionId}-definition`),
    targetServerId: serverId,
    knowledge: "known",
    effect: "satisfied",
    funded: true,
    preservesReserves: true,
    selectedRezCosts: [
      {
        iceInstanceId: actionId,
        iceDefinitionId: `${actionId}-definition`,
        credits,
        source: "engine_rez_cost_quote",
      },
    ],
  } as unknown as KnownCorpFundedIceInstallRouteProjection & {
    effect: "satisfied";
  };
}

function fundedProviders(
  scoreProject: CorpScoreProjectSignal,
): CorpDefenseSignal[] {
  return [
    {
      ...scoreProtectionProvider(
        scoreProject.protectionNeed!.needId,
        "remote-ice",
      ),
      kind: "score_protection_install",
      effect: "satisfied",
      totalInstallAndRezCredits: 2,
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      projection: protectionProjection("remote-ice", "r1"),
    } as CorpDefenseSignal,
    {
      kind: "generic",
      phase: "install_ice",
      defenseId: "central:rd",
      serverId: "rd",
      sourceDefinitionIds: [syntheticCardDefinitionId("rd-ice-definition")],
      sourceCardInstanceId: "rd-ice",
      actionIds: ["rd-ice"],
      urgent: false,
      value: 20,
      evidenceCode: "funded_central_test",
      installRoute: {
        disposition: "productive",
        progressKind: "engine_certified_access",
        projection: protectionProjection("rd-ice", "rd"),
      },
    },
  ];
}

function agendaCandidate(): ActionSemanticCandidate {
  return candidate({
    actionId: "install-agenda",
    semanticActionType: "install.card",
    sourceCardInstanceId: "agenda-1",
    targetId: "r1",
  });
}

function iceCandidate(
  actionId: string,
  targetId: string,
): ActionSemanticCandidate {
  return candidate({
    actionId,
    semanticActionType: "install.card",
    sourceCardInstanceId: actionId,
    targetId,
  });
}

function economyCandidate(creditCost = 0): ActionSemanticCandidate {
  const base = candidate({
    actionId: "economy",
    semanticActionType: "economy.gain_credit",
    sourceCardInstanceId: "economy-card",
  });
  return {
    ...base,
    costProfile: { ...base.costProfile, creditCost },
    economyProjection: {
      schemaVersion: "action-economy-projection-v1",
      kind: "immediate_liquid",
      timing: "immediate",
      creditRestriction: "general",
      clickCost: 1,
      creditCost,
      grossLiquidCreditGain: 3 + creditCost,
      netLiquidCreditGain: 3,
      cardsDrawn: 0,
      cardsConsumed: 1,
      netHandDelta: -1,
      payoutMode: "fixed",
      repeatable: false,
      reliability: "guaranteed",
      source: "legal_action_payload",
      confidence: "high",
      evidence: [],
    },
  };
}

function candidate(params: {
  actionId: string;
  semanticActionType: string;
  sourceCardInstanceId: string;
  targetId?: string;
}): ActionSemanticCandidate {
  return {
    actionId: params.actionId,
    actionType: "install_card",
    actorSide: "corp",
    visibilityScope: "actor_private",
    legalActionRef: {
      actionId: params.actionId,
      actionType: "install_card",
      originalPayloadKeys: [],
    },
    stateVersion: 20,
    sourceKind: "card",
    sourceCardInstanceId: params.sourceCardInstanceId,
    sourceDefinitionId: syntheticCardDefinitionId(
      `${params.sourceCardInstanceId}-definition`,
    ),
    abilityBindingMethod: "unresolved",
    semanticActionType: params.semanticActionType,
    cardContextSignals: [],
    actionTacticSignals: [],
    strategySupport: [],
    conditions: [],
    risks: [],
    constraints: [],
    costProfile: {
      clickCost: 1,
      creditCost: 0,
      costKnownStatus: "known",
      additionalCosts: [],
    },
    timingProfile: {},
    ...(params.targetId
      ? {
          targetContext: {
            selectedTargets: [
              {
                targetId: params.targetId,
                targetKind: "server",
                targetSide: "corp",
                visibilityScope: "actor_private",
                evidence: [],
              },
            ],
            availableTargets: [],
            targetKind: "server",
            targetZones: [],
            targetSide: "corp",
            hiddenInfoPolicy: "none",
            availableTargetsStatus: "engine_provided",
            targetProfileMatches: [],
            targetConstraintResults: [],
          },
        }
      : {}),
    boardContext: {
      source: "ai_decision_input",
      sideSafe: true,
      stateVersion: 20,
      notes: [],
    },
    confidence: "high",
    primaryProjectionStatus: "projected",
    projectionIssues: [],
    hardGates: [],
    evidence: [],
  } as ActionSemanticCandidate;
}

function decisionInput(): AiDecisionInput {
  return {
    side: "corp",
    difficulty: "hard",
    profileId: "agenda-slice",
    seed: "agenda-slice",
    decisionId: "agenda-slice",
    actionNumber: 20,
    eventTail: [],
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      side: "corp",
      stateVersion: 20,
      turnSerial: 2,
      timingPoint: "corp_action.main",
      activeSide: "corp",
      phase: "action",
      own: {
        identity: visibleCard("corp-id", "identity"),
        credits: 10,
        clicks: 4,
        agendaPoints: 0,
        gripOrHq: [visibleCard("agenda-1", "agenda")],
        stackOrRdCount: 20,
        heapOrArchives: [],
        scoreArea: [],
        maxHandSize: 5,
        tags: 0,
      },
      opponent: {
        identity: visibleCard("runner-id", "identity"),
        credits: 5,
        clicks: 4,
        agendaPoints: 0,
        tags: 0,
        handCount: 5,
        maxHandSize: 5,
        deckCount: 40,
        discardCount: 0,
        scoreArea: [],
      },
      servers: [
        { id: "hq", label: "HQ", ice: [], root: [] },
        { id: "rd", label: "R&D", ice: [], root: [] },
        { id: "archives", label: "Archives", ice: [], root: [] },
        {
          id: "r1",
          label: "Remote 1",
          ice: [visibleCard("existing-remote-ice", "ice")],
          root: [],
        },
      ],
      publicEvents: [],
      legalActions: [],
      winner: null,
      agendaPointsToWin: 7,
    },
    legalActions: [],
  } as unknown as AiDecisionInput;
}

function visibleCard(instanceId: string, type: string) {
  return {
    instanceId,
    definitionId: `${instanceId}-definition`,
    title: instanceId,
    type,
    known: true,
    owner: "corp",
    controller: "corp",
  };
}
