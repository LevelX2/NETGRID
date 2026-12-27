import { settleCorpCreditGainDebt } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import { agendaLineWindowFacts } from "./agenda-line-window-facts";
import { type CorpAgendaWindowRisk } from "../defense/corp-agenda-window-risk";
import type { CorpDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  scoreRouteExposure,
  scoreAgendaWindowRiskCost,
} from "./score-route-risk";
import {
  scoreQuotedResourceCost,
  scoreResourceBurden,
} from "./score-quoted-resource-cost";
import { deckTactic } from "../../deck-tactics";
import { planningCardByDefinitionId as planningAgenda } from "@netgrid/cards/planning";
import { deckAgendaPreference } from "../../corp-deck-playbook";
import type { CorpEconomyNeedSignal } from "../economy/economy-types";

import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { candidateTargetIds } from "../../actions/action-candidate-facts";

import { planInstanceIdForProposal } from "../../plans/plan-instance";
import {
  agendaCampaignIdentity,
  compactCampaignId,
} from "../../plans/compact-plan-identity";
import {
  buildCanonicalLegalActionInvocation,
  turnPlanningFingerprint,
  type CampaignMilestoneQuote,
  type CampaignValueClaim,
  type CanonicalLegalActionInvocation,
  type PlanningRulesContext,
  type PlanningStateIdentity,
} from "../../plans/turn-planning-contracts";

export const CORP_AGENDA_TURN_SLICE_VERSION =
  "corp-agenda-turn-slice-v1" as const;

export type CorpAgendaLineFamily =
  | "safekeeping"
  | "pure_rush"
  | "combined_rush"
  | "score_continuation"
  | "safe_setup"
  | "fund_setup";

export type CorpAgendaTurnPlanningLine = {
  lineId: string;
  family: CorpAgendaLineFamily;
  opportunityKey: string;
  currentActionId: string;
  parentNeedId?: string;
  providerModuleId?: "corp.defend_servers" | "corp.economy";
  providerPlanInstanceId?: string;
  expectedNeedProgress?:
    | "monotonic_protection_improvement"
    | "net_funding_gap_reduction";
  fundingGapBefore?: number;
  nodes: Array<{
    nodeId: string;
    ownerModuleId: "corp.score_agenda" | "corp.defend_servers" | "corp.economy";
    planInstanceId?: string;
    invocation: CanonicalLegalActionInvocation;
    projectedOnly: boolean;
  }>;
  totalClickCost: number;
  totalCreditCost: number;
  remainingClicks: number;
  remainingCredits: number;
  windowRisk?: CorpAgendaWindowRisk;
  evaluation: {
    agendaProgress: number;
    defense: number;
    economy: number;
    continuity: number;
    risk: number;
    worstCaseFloor: number;
    expectedValue: number;
  };
  campaignQuote: CampaignMilestoneQuote;
  valueClaims: CampaignValueClaim[];
  evidenceCodes: string[];
};

export type CorpAgendaTurnPlanningSlice = {
  schemaVersion: typeof CORP_AGENDA_TURN_SLICE_VERSION;
  currentHeadPrerequisiteDisposition:
    | "ready"
    | "awaits_published_funding"
    | "no_exact_head";
  opportunityKey: string;
  lines: CorpAgendaTurnPlanningLine[];
  pruned: Array<{ lineId: string; reasonCode: string }>;
  selectedFamily?: CorpAgendaLineFamily;
  selectedLineId?: string;
  selectionReason:
    | "engine_randomized_opening_rush_posture"
    | "clear_line_dominance"
    | "best_expected_value"
    | "no_complete_line";
  campaignDisposition:
    | "continue"
    | "await_opponent_outcome"
    | "blocked_replan"
    | "retarget"
    | "abandon";
  randomizationEligibility?: {
    decisionScope: "opening_rush_posture";
    candidateFamilyKeys: CorpAgendaLineFamily[];
    candidateLineIds: string[];
    maxExpectedRegret: number;
    minimumWorstCaseFloor: number;
    rngDomain: "ai_turn_plan_selection";
    persistsUntil: "opportunity_invalidated";
  };
  evidenceCodes: string[];
};

export function buildCorpAgendaTurnPlanningSlice(params: {
  observeCandidates?: (
    created: readonly CorpAgendaTurnPlanningLine[],
    affordable: readonly CorpAgendaTurnPlanningLine[],
  ) => void;
  input: AiDecisionInput;
  project: CorpScoreProjectSignal;
  candidates: readonly ActionSemanticCandidate[];
  defenseNeeds?: readonly CorpDefenseSignal[];
  economyNeeds?: readonly CorpEconomyNeedSignal[];
  rulesContext: PlanningRulesContext;
  stateIdentity: PlanningStateIdentity;
}): CorpAgendaTurnPlanningSlice {
  const opportunityKey =
    params.project.openingRush?.status === "qualified"
      ? params.project.openingRush.quote.opportunityKey
      : `agenda:${params.project.projectId}:${params.stateIdentity.sideSafePlanningFingerprint}`;
  const exactAgenda = exactAgendaHead(
    params.input,
    params.project,
    params.candidates,
  );
  const fundingGap =
    params.project.fundingMilestone?.remainingGap ??
    params.project.fundingGap ??
    0;
  const currentHeadFunded =
    fundingGap === 0 ||
    (params.project.phase === "install_agenda" &&
      params.project.uncertainty?.currentActionScope === "exact_install_only");
  const agenda =
    currentHeadFunded &&
    (params.project.feasible ||
      params.project.openingRush?.status === "qualified")
      ? exactAgenda
      : undefined;
  const installation = params.project.phase === "install_agenda";

  const remoteId = params.project.serverId;
  const protectionProvider = boundScoreProtectionProvider(
    params.input,
    params.project,
    params.defenseNeeds ?? [],
    params.candidates,
  );
  const remoteIce = protectionProvider?.candidate;
  const fundingProviders = boundScoreFundingProviders(
    params.project,
    params.economyNeeds ?? [],
    params.candidates,
  );
  // Defense owns the allocation. An arbitrary legal central install is not
  // evidence that this agenda's projected suffix provides funded protection.
  const centralProvider = (params.defenseNeeds ?? [])
    .filter(
      (signal) =>
        signal.kind === "generic" &&
        signal.phase === "install_ice" &&
        (signal.serverId === "rd" || signal.serverId === "hq") &&
        signal.installRoute?.disposition === "productive" &&
        signal.installRoute.projection.funded &&
        signal.installRoute.projection.preservesReserves,
    )
    .flatMap((signal) => {
      if (signal.kind !== "generic" || !signal.installRoute) return [];
      const projection = signal.installRoute.projection;
      const candidate = params.candidates.find(
        (candidate) =>
          signal.actionIds?.includes(candidate.actionId) &&
          candidate.actionId === projection.actionId &&
          candidate.sourceCardInstanceId === projection.sourceCardInstanceId &&
          candidate.sourceCardInstanceId !== remoteIce?.sourceCardInstanceId &&
          candidateTargetIds(candidate).includes(signal.serverId) &&
          exactCurrentCost(candidate),
      );
      return candidate ? [{ candidate, projection }] : [];
    })
    .sort((left, right) =>
      compareCandidateCost(left.candidate, right.candidate),
    )[0];
  const centralIce = centralProvider?.candidate;
  const fundedProtection =
    protectionProvider?.signal.kind === "score_protection_install"
      ? protectionProvider.signal.projection
      : undefined;
  const combinedActions =
    installation && agenda && remoteIce && centralIce
      ? [agenda, remoteIce, centralIce]
      : [];
  const combinedProtectionCredits =
    fundedProtection && centralProvider
      ? [
          ...fundedProtection.selectedRezCosts,
          ...centralProvider.projection.selectedRezCosts,
        ].reduce((sum, cost) => sum + cost.credits, 0)
      : undefined;
  const scoreReserve =
    params.project.protectionNeed?.scoreReserve.creditBreakdown.reduce(
      (sum, reserve) => sum + reserve.credits,
      0,
    );
  const combinedExecutable =
    combinedActions.length === 3 &&
    new Set(combinedActions.map((action) => action.sourceCardInstanceId))
      .size === 3 &&
    fundedProtection?.funded === true &&
    fundedProtection.preservesReserves &&
    combinedProtectionCredits !== undefined &&
    scoreReserve !== undefined &&
    combinedActions.reduce((sum, action) => sum + creditCost(action), 0) +
      combinedProtectionCredits +
      scoreReserve <=
      params.input.playerView.own.credits;
  const createdLines = [
    ...(agenda
      ? [
          createLine(params, {
            family: params.project.safekeeping
              ? "safekeeping"
              : installation
                ? "pure_rush"
                : "score_continuation",
            opportunityKey,
            current: agenda,
            actions: [agenda],
          }),
        ]
      : []),
    ...(agenda && combinedExecutable
      ? [
          createLine(params, {
            family: "combined_rush",
            opportunityKey,
            current: agenda,
            actions: combinedActions,
          }),
        ]
      : []),
    ...(remoteIce && protectionProvider
      ? [
          createLine(params, {
            family: "safe_setup",
            opportunityKey,
            current: remoteIce,
            actions: [remoteIce],
            supportBinding: {
              parentNeedId: protectionProvider.parentNeedId,
              providerModuleId: "corp.defend_servers",
              providerPlanInstanceId: planInstanceIdForProposal({
                moduleId: "corp.defend_servers",
                dedupeKey: "server-defense-portfolio",
              }),
              expectedNeedProgress: "monotonic_protection_improvement",
            },
          }),
        ]
      : []),
    ...fundingProviders.map((provider) =>
      createLine(params, {
        family: "fund_setup",
        opportunityKey,
        current: provider.candidate,
        actions: [provider.candidate],
        supportBinding: {
          parentNeedId: provider.parentNeedId,
          providerModuleId: "corp.economy",
          providerPlanInstanceId: provider.providerPlanInstanceId,
          expectedNeedProgress: "net_funding_gap_reduction",
          fundingGapBefore: provider.fundingGapBefore,
        },
      }),
    ),
  ];
  const lineCandidates = createdLines.filter(
    (line) =>
      line.totalClickCost <= params.input.playerView.own.clicks &&
      line.totalCreditCost <= params.input.playerView.own.credits,
  );
  params.observeCandidates?.(createdLines, lineCandidates);
  const pruned: Array<{ lineId: string; reasonCode: string }> = [];
  const lines = lineCandidates.filter((line, index, all) => {
    const dominator = all.find(
      (other, otherIndex) => otherIndex !== index && lineDominates(other, line),
    );
    if (!dominator) return true;
    pruned.push({
      lineId: line.lineId,
      reasonCode: `dominated_by:${dominator.lineId}`,
    });
    return false;
  });
  const rushLines = lines.filter(
    (line) => line.family === "pure_rush" || line.family === "combined_rush",
  );
  const safeLines = lines.filter((line) => line.family === "safe_setup");
  const bestRush = [...rushLines].sort(compareLineValue)[0];
  const bestSafe = [...safeLines].sort(compareLineValue)[0];
  const maxExpectedRegret = 24;
  const randomizationEligible =
    bestRush !== undefined &&
    bestSafe !== undefined &&
    Math.abs(
      bestRush.evaluation.expectedValue - bestSafe.evaluation.expectedValue,
    ) <= maxExpectedRegret &&
    bestRush.evaluation.worstCaseFloor >= 0 &&
    bestSafe.evaluation.worstCaseFloor >= 0 &&
    params.project.openingRush?.status === "qualified";
  const selected = [...lines].sort(compareLineValue)[0];

  return {
    schemaVersion: CORP_AGENDA_TURN_SLICE_VERSION,
    currentHeadPrerequisiteDisposition: !exactAgenda
      ? "no_exact_head"
      : currentHeadFunded
        ? "ready"
        : "awaits_published_funding",
    opportunityKey,
    lines,
    pruned,
    ...(selected ? { selectedFamily: selected.family } : {}),
    ...(selected ? { selectedLineId: selected.lineId } : {}),
    selectionReason: randomizationEligible
      ? "engine_randomized_opening_rush_posture"
      : lines.length > 1 && pruned.length > 0
        ? "clear_line_dominance"
        : selected
          ? "best_expected_value"
          : "no_complete_line",
    campaignDisposition:
      lines.length > 0
        ? campaignDisposition(params.input, params.project)
        : noLineCampaignDisposition(params.input, params.project),
    ...(randomizationEligible
      ? {
          randomizationEligibility: {
            decisionScope: "opening_rush_posture",
            candidateFamilyKeys: [bestRush.family, bestSafe.family],
            candidateLineIds: [bestRush.lineId, bestSafe.lineId],
            maxExpectedRegret,
            minimumWorstCaseFloor: 0,
            rngDomain: "ai_turn_plan_selection",
            persistsUntil: "opportunity_invalidated",
          },
        }
      : {}),
    evidenceCodes: [
      `agenda_line_count:${lines.length}`,
      `agenda_pruned_count:${pruned.length}`,
      ...(!currentHeadFunded && exactAgenda
        ? ["agenda_slice_current_head_awaits_published_funding"]
        : []),
      ...(agenda && remoteIce && !combinedExecutable
        ? ["agenda_slice_combined_protection_not_jointly_certified"]
        : []),
      ...(randomizationEligible
        ? ["agenda_rush_randomization_admissible"]
        : ["agenda_rush_randomization_not_admissible"]),
      ...(!agenda && protectionProvider
        ? ["agenda_slice_safe_setup_without_agenda_head"]
        : !exactAgenda
          ? ["agenda_slice_missing_exact_agenda_head"]
          : !agenda
            ? ["agenda_slice_infeasible_agenda_head_excluded"]
            : []),
    ],
  };
}

function noLineCampaignDisposition(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
): CorpAgendaTurnPlanningSlice["campaignDisposition"] {
  const current = campaignDisposition(input, project);
  return current === "continue" ? "blocked_replan" : current;
}

export function campaignDisposition(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
): CorpAgendaTurnPlanningSlice["campaignDisposition"] {
  if (
    project.serverId &&
    project.serverId !== "new_remote" &&
    !input.playerView.servers.some((server) => server.id === project.serverId)
  ) {
    return "abandon";
  }
  if (input.playerView.activeSide === "runner") {
    return "await_opponent_outcome";
  }
  if (
    project.phase === "hold_safekept_agenda" &&
    !project.fundingMilestone?.remainingGap
  )
    return project.safekeeping?.protection.fundedProtection
      ? "await_opponent_outcome"
      : "blocked_replan";
  if (
    !project.feasible &&
    (project.fundingGap ?? 0) > 0 &&
    project.openingRush?.status !== "qualified"
  ) {
    return "blocked_replan";
  }
  return "continue";
}

// A small tie-break within admitted, non-terminal score lines. Scoring
// creates a stock opportunity, not an installed or rezzed layer.
function reserveAgendaPreference(
  input: AiDecisionInput,
  definitionId: number | undefined,
) {
  if (
    !definitionId ||
    deckTactic(input) !== "ice_reserve" ||
    planningAgenda(definitionId)?.engine.corpIceReserve?.preparation !==
      "on_score"
  )
    return 0;
  return input.playerView.own.heapOrArchives.some(
    (c) => c.known && c.type === "ice",
  )
    ? 5
    : 0;
}

function createLine(
  params: {
    input: AiDecisionInput;
    project: CorpScoreProjectSignal;
    rulesContext: PlanningRulesContext;
    stateIdentity: PlanningStateIdentity;
  },
  line: {
    family: CorpAgendaLineFamily;
    opportunityKey: string;
    current: ActionSemanticCandidate;
    actions: ActionSemanticCandidate[];
    supportBinding?: {
      parentNeedId: string;
      providerModuleId: "corp.defend_servers" | "corp.economy";
      providerPlanInstanceId?: string;
      expectedNeedProgress:
        | "monotonic_protection_improvement"
        | "net_funding_gap_reduction";
      fundingGapBefore?: number;
    };
  },
): CorpAgendaTurnPlanningLine {
  // Every additional board transition needs its own native fact frame.
  // Advancement is rematerialized after the current installation is observed.
  const windowFacts = agendaLineWindowFacts(
    params.input,
    params.project,
    line.family,
    line.current.actionId,
  );
  const preparation = windowFacts?.completedPreparation;
  const nodes = line.actions.map((candidate, index) => ({
    nodeId: turnPlanningFingerprint("agenda-line-node", {
      opportunityKey: line.opportunityKey,
      family: line.family,
      index,
      semanticActionType: candidate.semanticActionType,
      sourceCardInstanceId: candidate.sourceCardInstanceId,
      targets: candidateTargetIds(candidate),
    }),
    ownerModuleId: ownerFor(candidate, params.project),
    ...(index === 0 && line.supportBinding?.providerPlanInstanceId
      ? { planInstanceId: line.supportBinding.providerPlanInstanceId }
      : {}),
    invocation: invocationFor(params.stateIdentity, candidate),
    projectedOnly: index > 0,
  }));
  if (preparation) {
    const invocation = buildCanonicalLegalActionInvocation({
      stateIdentity: params.stateIdentity,
      semanticActionType: "install.card",
      sourceCardInstanceId: preparation.agendaCardId,
      boundTargets: [
        {
          slotId: "target",
          values: [{ kind: "server", id: preparation.serverId }],
          ordering: "single",
        },
      ],
    });
    nodes.push({
      nodeId: turnPlanningFingerprint("agenda-line-node", {
        opportunityKey: line.opportunityKey,
        invocationKey: invocation.invocationKey,
      }),
      ownerModuleId: "corp.score_agenda",
      invocation,
      projectedOnly: true,
    });
  }
  const totalClickCost =
    line.actions.reduce((sum, candidate) => sum + clickCost(candidate), 0) +
    (preparation?.clickCost ?? 0);
  const totalCreditCost =
    line.actions.reduce((sum, candidate) => sum + creditCost(candidate), 0) +
    (preparation?.creditCost ?? 0);
  let grossLiquidity = 0;
  let economyGain = 0;
  let gainDebt = params.input.playerView.own.corpCreditGainDebt ?? 0;
  for (const candidate of line.actions) {
    const gross = currentGeneralLiquidGain(candidate);
    if (gross === undefined) continue;
    const debtPayment = settleCorpCreditGainDebt(
      candidate.economyProjection?.corpStandardCreditGain ?? 0,
      gainDebt,
    );
    gainDebt = debtPayment.remainingDebt;
    const gain = gross - debtPayment.intercepted;
    grossLiquidity += gain;
    economyGain += gain - creditCost(candidate);
  }
  const remainingClicks =
    preparation?.remainingClicks ??
    params.input.playerView.own.clicks - totalClickCost;
  const remainingCredits =
    preparation?.remainingCredits ??
    params.input.playerView.own.credits - totalCreditCost + grossLiquidity;
  const exposure = scoreRouteExposure(
    params.project,
    params.input.playerView.stateVersion,
  );
  const accessProbability =
    params.project.openingRush?.status === "qualified"
      ? params.project.openingRush.quote.runnerAccessSuccessProbability
      : exposure.knowledge === "known"
        ? exposure.probability
        : undefined;
  const accessRisk =
    accessProbability && accessProbability.denominator > 0
      ? accessProbability.numerator / accessProbability.denominator
      : 1;
  const fundingProgress =
    line.family === "fund_setup"
      ? Math.min(economyGain, line.supportBinding?.fundingGapBefore ?? 0)
      : 0;
  const quotedCost = scoreQuotedResourceCost(params.project, params.input);
  const agendaProgress = params.project.safekeeping
    ? 0
    : line.family === "fund_setup" && !preparation
      ? 0
      : line.family === "safe_setup" && !preparation
        ? 8
        : 135 +
          (params.project.terminalScore
            ? 10
            : Math.max(1, params.project.agendaPoints) * 10 +
              reserveAgendaPreference(
                params.input,
                params.project.agendaDefinitionId,
              ) +
              deckAgendaPreference(
                params.input,
                params.project.agendaDefinitionId,
              )) +
          (preparation
            ? scoreResourceBurden(
                clickCost(line.current),
                creditCost(line.current),
              )
            : 0) -
          // Compare complete fixed score paths on the same horizon. A new
          // install's projected advance is not extra payoff on top of the
          // same completed score; every remaining action/credit is a cost.
          (quotedCost
            ? scoreResourceBurden(quotedCost.clicks, quotedCost.credits)
            : params.project.terminalScore && params.project.conversion
              ? scoreResourceBurden(
                  params.project.conversion.remainingAdvancementClicks,
                  params.project.conversion.remainingScoreCredits,
                )
              : 0);
  // Only a bound Defense provider contributes protection. An agenda head
  // supplies score progress and exposure facts, never incremental defense.
  const windowRisk = windowFacts?.risk;
  const defense = windowRisk
    ? 0
    : line.family === "combined_rush"
      ? 25
      : line.family === "safe_setup"
        ? 18
        : 0;
  // Score's conversion facts distinguish losing the match from conceding points.
  // Carry that same stake into exposed turn lines, not into unexposed setup.
  const exposureStake = params.project.conversion?.runnerStealIsMatchpoint
    ? 2
    : 1;
  const risk = windowRisk
    ? scoreAgendaWindowRiskCost(windowRisk)
    : line.family === "fund_setup"
      ? 0
      : line.family === "safe_setup"
        ? 4
        : exposureStake *
            (Math.round(accessRisk * 40) +
              (exposure.knowledge === "known" && accessRisk > 0
                ? Math.min(30, exposure.runnerCreditsRemaining)
                : exposure.knowledge === "unknown" &&
                    params.project.openingRush?.status !== "qualified"
                  ? 30
                  : 0)) -
          (line.family === "combined_rush" ? 10 : 0);
  const continuity =
    line.family === "safe_setup" || line.family === "fund_setup" ? 12 : 16;
  const evaluatedEconomy =
    line.family === "fund_setup" ? fundingProgress : economyGain;
  const worstCaseFloor =
    agendaProgress + defense + evaluatedEconomy - risk - 12;
  const expectedValue =
    agendaProgress + defense + evaluatedEconomy + continuity - risk;
  const lineId = turnPlanningFingerprint("agenda-line", {
    opportunityKey: line.opportunityKey,
    family: line.family,
    nodeKeys: nodes.map((node) => node.invocation.invocationKey),
  });
  const beforeQuoteId = turnPlanningFingerprint("agenda-quote-before", {
    opportunityKey: line.opportunityKey,
    state: params.stateIdentity.sideSafePlanningFingerprint,
  });
  const afterQuoteId = turnPlanningFingerprint("agenda-quote-after", {
    lineId,
    nodeKeys: nodes.map((node) => node.invocation.invocationKey),
  });
  const campaignId = compactCampaignId(
    agendaCampaignIdentity(params.project.projectId),
  );
  const campaignQuote: CampaignMilestoneQuote = {
    quoteId: afterQuoteId,
    campaignId,
    quoteVersion: CORP_AGENDA_TURN_SLICE_VERSION,
    basis: {
      kind: "projected_frame",
      baseStateVersion: params.stateIdentity.stateVersion,
      projectedFrameKey: turnPlanningFingerprint("agenda-projected-frame", {
        lineId,
        remainingClicks,
        remainingCredits,
      }),
      linePrefixHash: turnPlanningFingerprint(
        "agenda-line-prefix",
        nodes.map((node) => node.invocation.invocationKey),
      ),
    },
    currentMilestoneId: params.project.phase,
    nextMilestoneId:
      line.family === "safekeeping"
        ? "agenda_safekept"
        : line.family === "fund_setup"
          ? fundingProgress >= (line.supportBinding?.fundingGapBefore ?? 0)
            ? "score_funding_ready"
            : "score_funding_gap_reduced"
          : line.family === "safe_setup"
            ? "opening_foundation_ready"
            : line.family === "score_continuation"
              ? params.project.counterBankReplacement
                ? "replacement_counter_liquidity_prepared"
                : params.project.phase === "convert_agenda"
                  ? "score_conversion_step_applied"
                  : params.project.phase === "score_agenda"
                    ? "agenda_scored"
                    : "agenda_advanced"
              : "agenda_installed",
    commitment:
      line.family === "safe_setup" || line.family === "fund_setup"
        ? "soft"
        : "hard",
    remainingValue: Math.max(0, expectedValue),
    expiresAt: "next_own_turn",
    revalidationCodes: [
      "agenda_still_present",
      "score_window_still_viable",
      "protection_quote_current",
      ...(line.family === "fund_setup" ? ["score_funding_target_current"] : []),
    ],
  };
  const valueClaims: CampaignValueClaim[] = [
    ...(agendaProgress > 0
      ? [
          {
            claimId: `${lineId}:agenda`,
            campaignId,
            ownerModuleId: "corp.score_agenda" as const,
            objectiveKey: campaignId,
            componentKey: "score_window_progress",
            evaluationDimensionId: "agenda_progress",
            aggregationMode: "exclusive" as const,
            contributionKind: "objective_payoff" as const,
            beforeQuoteId,
            afterQuoteId,
            amount: agendaProgress,
            dependencyKeys: [],
            conflictKeys: [`${campaignId}:score_window_progress`],
            status: "quoted" as const,
          },
        ]
      : []),
    ...(!windowRisk && defense > 0
      ? [
          {
            claimId: `${lineId}:defense`,
            campaignId,
            ownerModuleId: "corp.defend_servers" as const,
            objectiveKey: campaignId,
            componentKey: "incremental_protection",
            evaluationDimensionId: "defense",
            aggregationMode: "delta_from_previous_prefix" as const,
            contributionKind: "risk_reduction" as const,
            beforeQuoteId,
            afterQuoteId,
            amount: defense,
            dependencyKeys: [`${campaignId}:score_window_progress`],
            conflictKeys: [`${campaignId}:incremental_protection`],
            status: "quoted" as const,
          },
        ]
      : []),
    ...(windowRisk
      ? [
          {
            claimId: `${lineId}:access-exposure`,
            campaignId,
            ownerModuleId: "corp.defend_servers" as const,
            objectiveKey: "next_runner_turn_access_exposure",
            componentKey: "joint_agenda_access_exposure",
            evaluationDimensionId: "risk",
            aggregationMode: "exclusive" as const,
            contributionKind: "exposure_cost" as const,
            beforeQuoteId,
            afterQuoteId,
            amount: risk,
            dependencyKeys: [],
            conflictKeys: ["next_runner_turn_access_exposure"],
            status: "quoted" as const,
          },
        ]
      : []),
    ...(evaluatedEconomy > 0
      ? [
          {
            claimId: `${lineId}:economy`,
            campaignId,
            ownerModuleId: "corp.economy" as const,
            objectiveKey: campaignId,
            componentKey: "net_liquidity_delta",
            evaluationDimensionId: "economy",
            aggregationMode: "delta_from_previous_prefix" as const,
            contributionKind: "funding_gap_reduction" as const,
            beforeQuoteId,
            afterQuoteId,
            amount: evaluatedEconomy,
            dependencyKeys: [],
            conflictKeys: [`${campaignId}:net_liquidity_delta`],
            status: "quoted" as const,
          },
        ]
      : []),
  ];

  return {
    lineId,
    family: line.family,
    opportunityKey: line.opportunityKey,
    currentActionId: line.current.actionId,
    ...(line.supportBinding ?? {}),
    nodes,
    totalClickCost,
    totalCreditCost,
    remainingClicks,
    remainingCredits,
    ...(windowRisk ? { windowRisk } : {}),
    evaluation: {
      agendaProgress,
      defense,
      economy: evaluatedEconomy,
      continuity,
      risk,
      worstCaseFloor,
      expectedValue,
    },
    campaignQuote,
    valueClaims,
    evidenceCodes: [
      `agenda_line_family:${line.family}`,
      `agenda_line_action_count:${nodes.length}`,
      ...(agendaProgress > 0 ? ["agenda_payoff_owned_by_score_root"] : []),
      "defense_claim_incremental_only",
      "economy_claim_liquidity_only",
      `score_route_exposure:${exposure.knowledge}`,
      ...(windowRisk
        ? [
            `agenda_window_risk:${windowRisk.knowledge}`,
            ...(windowRisk.knowledge === "known"
              ? [
                  `agenda_window_maximum_accessible_points:${windowRisk.maximumAccessiblePoints}`,
                  `agenda_window_conditional_point_exposure:${windowRisk.conditionalPointExposure}`,
                  `agenda_window_terminal_access_possible:${windowRisk.terminalAccessPossible}`,
                  `agenda_window_joint_rez_credits:${windowRisk.jointRezCredits}`,
                  `agenda_window_score_credits:${windowRisk.reservedScoreCredits}`,
                  ...windowRisk.uncertainties,
                ]
              : [`agenda_window_unknown:${windowRisk.reason}`]),
          ]
        : []),
    ],
  };
}

function boundScoreFundingProviders(
  project: CorpScoreProjectSignal,
  economyNeeds: readonly CorpEconomyNeedSignal[],
  candidates: readonly ActionSemanticCandidate[],
): Array<{
  candidate: ActionSemanticCandidate;
  parentNeedId: string;
  providerPlanInstanceId: string;
  fundingGapBefore: number;
}> {
  const parentPlanInstanceId = planInstanceIdForProposal({
    moduleId: "corp.score_agenda",
    dedupeKey: project.projectId,
  });
  const expectedNeedId = `score-support:${project.projectId}`;
  return economyNeeds
    .flatMap((signal) => {
      if (
        signal.kind !== "parent_funding" ||
        signal.parentPlanInstanceId !== parentPlanInstanceId ||
        signal.parentNeedId !== expectedNeedId ||
        signal.needId !== expectedNeedId ||
        signal.gap <= 0 ||
        signal.scoreFundingMilestone?.remainingGap !== signal.gap
      ) {
        return [];
      }
      const providerPlanInstanceId = planInstanceIdForProposal({
        moduleId: "corp.economy",
        dedupeKey: signal.needId,
      });
      return signal.actionIds.flatMap((actionId) => {
        const candidate = candidates.find(
          (entry) =>
            entry.actionId === actionId &&
            exactCurrentCost(entry) &&
            (currentGeneralLiquidGain(entry) ?? 0) > creditCost(entry),
        );
        return candidate
          ? [
              {
                candidate,
                parentNeedId: expectedNeedId,
                providerPlanInstanceId,
                fundingGapBefore: signal.gap,
              },
            ]
          : [];
      });
    })
    .sort((left, right) =>
      compareCandidateCost(left.candidate, right.candidate),
    );
}

function exactAgendaHead(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  candidates: readonly ActionSemanticCandidate[],
): ActionSemanticCandidate | undefined {
  return candidates.find((candidate) => {
    // Conversion sources are operations or support cards, not the agenda.
    // The exact current action is already bound to this Score parent by the
    // existing complete conversion path; no sibling action gains authority.
    const conversionHead =
      project.phase === "convert_agenda" &&
      project.sameTurnCloseout &&
      project.sameTurnConversionProof === "engine_quoted_path" &&
      project.sameTurnConversionCreditHorizon?.stateVersion ===
        input.playerView.stateVersion &&
      project.sameTurnConversionCreditHorizon.creditsBeforeScorePayout >= 0 &&
      (candidate.semanticActionType === "play.corp_operation" ||
        project.routeSemanticActionTypes?.includes(
          candidate.semanticActionType,
        ) === true);
    return (
      (conversionHead ||
        (project.counterBankReplacement !== undefined &&
          ((project.phase === "rez_counter_bank_for_liquidation" &&
            candidate.semanticActionType === "corp_window.rez") ||
            (project.phase === "liquidate_counter_bank" &&
              candidate.semanticActionType === "economy.gain_credit"))) ||
        (project.phase === "install_agenda" &&
          candidate.semanticActionType === "install.card") ||
        (project.phase === "advance_agenda" &&
          candidate.semanticActionType === "score.advance_card") ||
        (project.phase === "score_agenda" &&
          candidate.semanticActionType === "score.agenda")) &&
      project.actionIds?.includes(candidate.actionId) === true &&
      (conversionHead ||
        candidate.sourceCardInstanceId ===
          (project.counterBankReplacement
            ? project.counterBank?.sourceCardInstanceId
            : project.agendaInstanceId)) &&
      exactCurrentCost(candidate)
    );
  });
}

function boundScoreProtectionProvider(
  input: AiDecisionInput,
  project: CorpScoreProjectSignal,
  defenseNeeds: readonly CorpDefenseSignal[],
  candidates: readonly ActionSemanticCandidate[],
):
  | {
      candidate: ActionSemanticCandidate;
      parentNeedId: string;
      signal: Extract<
        CorpDefenseSignal,
        {
          kind: "score_protection_install" | "score_protection_staging_install";
        }
      >;
    }
  | undefined {
  const need = project.protectionNeed;
  if (
    !need ||
    need.parentProjectId !== project.projectId ||
    need.targetServerId !== project.serverId ||
    need.observedAtStateVersion !== input.playerView.stateVersion
  ) {
    return undefined;
  }
  const providers = defenseNeeds.flatMap((signal) => {
    if (
      signal.kind === "generic" ||
      (signal.kind !== "score_protection_install" &&
        signal.kind !== "score_protection_staging_install") ||
      signal.parentProjectId !== project.projectId ||
      signal.parentNeedId !== need.needId ||
      signal.serverId !== project.serverId
    ) {
      return [];
    }
    if (
      signal.kind === "score_protection_install" &&
      signal.effect !== "progress" &&
      signal.effect !== "satisfied"
    ) {
      return [];
    }
    const candidate = candidates.find(
      (entry) =>
        entry.actionId === signal.actionId &&
        entry.sourceCardInstanceId === signal.sourceCardInstanceId &&
        candidateTargetIds(entry).includes(signal.serverId) &&
        exactCurrentCost(entry),
    );
    return candidate
      ? [{ candidate, parentNeedId: signal.parentNeedId, signal }]
      : [];
  });
  return providers.sort((left, right) =>
    compareCandidateCost(left.candidate, right.candidate),
  )[0];
}

function currentGeneralLiquidGain(
  candidate: ActionSemanticCandidate,
): number | undefined {
  const projection = candidate.economyProjection;
  const gross = projection?.grossLiquidCreditGain;
  return projection?.kind === "immediate_liquid" &&
    projection.timing === "immediate" &&
    projection.reliability === "guaranteed" &&
    projection.creditRestriction === "general" &&
    projection.creditCost === creditCost(candidate) &&
    typeof gross === "number" &&
    Number.isSafeInteger(gross) &&
    gross >= 0 &&
    projection.netLiquidCreditGain === gross - projection.creditCost
    ? gross
    : undefined;
}

function compareCandidateCost(
  left: ActionSemanticCandidate,
  right: ActionSemanticCandidate,
): number {
  return (
    creditCost(left) - creditCost(right) ||
    clickCost(left) - clickCost(right) ||
    left.actionId.localeCompare(right.actionId)
  );
}

function exactCurrentCost(candidate: ActionSemanticCandidate): boolean {
  return (
    candidate.costProfile.costKnownStatus === "known" &&
    candidate.costProfile.additionalCosts.length === 0 &&
    Number.isSafeInteger(candidate.costProfile.clickCost) &&
    Number.isSafeInteger(candidate.costProfile.creditCost) &&
    clickCost(candidate) >= 0 &&
    creditCost(candidate) >= 0
  );
}

function clickCost(candidate: ActionSemanticCandidate): number {
  return candidate.costProfile.clickCost ?? 0;
}

function creditCost(candidate: ActionSemanticCandidate): number {
  return candidate.costProfile.creditCost ?? 0;
}

function invocationFor(
  stateIdentity: PlanningStateIdentity,
  candidate: ActionSemanticCandidate,
): CanonicalLegalActionInvocation {
  const context = candidate.targetContext;
  const targets = context?.selectedTargets.length
    ? context.selectedTargets
    : (context?.availableTargets ?? []);
  return buildCanonicalLegalActionInvocation({
    stateIdentity,
    semanticActionType: candidate.semanticActionType,
    ...(candidate.sourceCardInstanceId
      ? { sourceCardInstanceId: candidate.sourceCardInstanceId }
      : {}),
    ...(typeof candidate.abilityId === "number" &&
    candidate.abilityBindingMethod === "canonical_capability_id"
      ? {
          sourceAbilityBinding: {
            kind: "card_spec_capability_key" as const,
            sourceAbilityId: candidate.abilityId,
          },
        }
      : {}),
    ...(targets.length > 0
      ? {
          boundTargets: [
            {
              slotId: "target",
              values: targets.map((target) => ({
                kind:
                  target.targetKind === "server" || target.targetKind === "ice"
                    ? target.targetKind
                    : "card",
                id: target.targetId,
              })),
              ordering: "unordered" as const,
            },
          ],
        }
      : {}),
  });
}

function ownerFor(
  candidate: ActionSemanticCandidate,
  project: CorpScoreProjectSignal,
): "corp.score_agenda" | "corp.defend_servers" | "corp.economy" {
  if (
    project.counterBankReplacement &&
    candidate.sourceCardInstanceId === project.counterBank?.sourceCardInstanceId
  )
    return "corp.score_agenda";
  if (
    candidate.semanticActionType === "install.ice" ||
    (candidate.semanticActionType === "install.card" &&
      candidate.sourceCardInstanceId !== project.agendaInstanceId)
  )
    return "corp.defend_servers";
  if (candidate.semanticActionType.startsWith("economy."))
    return "corp.economy";
  return "corp.score_agenda";
}

function lineDominates(
  left: CorpAgendaTurnPlanningLine,
  right: CorpAgendaTurnPlanningLine,
): boolean {
  // Different funding sources can spend different cards or pools. The
  // scheduler still materializes both, so keep each bound to the same
  // agenda comparison instead of valuing a pruned one as ordinary income.
  if (
    left.family === "fund_setup" &&
    right.family === "fund_setup" &&
    left.currentActionId !== right.currentActionId
  )
    return false;
  const leftValues = [
    left.evaluation.agendaProgress,
    left.evaluation.defense,
    left.evaluation.economy,
    left.evaluation.continuity,
    left.evaluation.worstCaseFloor,
    left.remainingClicks,
    left.remainingCredits,
    -left.evaluation.risk,
  ];
  const rightValues = [
    right.evaluation.agendaProgress,
    right.evaluation.defense,
    right.evaluation.economy,
    right.evaluation.continuity,
    right.evaluation.worstCaseFloor,
    right.remainingClicks,
    right.remainingCredits,
    -right.evaluation.risk,
  ];
  return (
    leftValues.every((value, index) => value >= rightValues[index]!) &&
    leftValues.some((value, index) => value > rightValues[index]!)
  );
}

function compareLineValue(
  left: CorpAgendaTurnPlanningLine,
  right: CorpAgendaTurnPlanningLine,
): number {
  return (
    right.evaluation.expectedValue - left.evaluation.expectedValue ||
    right.evaluation.worstCaseFloor - left.evaluation.worstCaseFloor ||
    left.lineId.localeCompare(right.lineId)
  );
}
