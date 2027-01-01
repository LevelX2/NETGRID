import { boundInvestmentHeadProjection } from "../corp/economy/investment-gain-continuation";
import type { PunishState } from "../corp/punish/punish-types";
import { punishExecutionForAction } from "../corp/punish/punish-route-facts";
import { boundActionServer, currentLegalActionsById } from "../actions/current-legal-action";
import {
  compareCorpProjects,
  type CorpProjectTrial,
} from "./corp-project-comparison";
import {
  compareScoreContinuation,
  type ScoreReview,
} from "./corp-score-continuation";
import { compareRdScore } from "./corp-rd-score-comparison";
import {
  compareCorpStrategies,
  type CorpStrategyRequest,
} from "./corp-strategy-choice";
import {
  type CorpStrategySources,
  strategicOrigins,
  canTransferAgenda,
  reusableAgendaSite,
  samePlanObligations,
} from "./corp-strategic-offers";
import { compareCorpScoreFollowUp } from "./corp-project-sequence";
import {
  compareCorpScoreSupport,
  compareFreeScoreOrders,
  competingAdvances,
  selectedIceDestinationLine,
} from "./corp-score-support-comparison";
import { observeDefenseBand, observeStrategySearch } from "./corp-strategy-probe";
import {
  compareScoreSites,
  observeScoreSiteCosts,
} from "./corp-score-site-costs";
import { observeCorpAdmission } from "./corp-resource-probe";
import { observeHandInventory, observeHead } from "./corp-decision-observation";
import { corpFundingOrder, type CorpFundingOrder } from "./corp-funding-orders";
import type { CorpPlanDomain } from "./corp-tactical-plan-contracts";
import type { DefenseState, ScoreState } from "./corp-core-plan-contracts";
import {
  projectedNextRunnerWindow,
  readCorpActionRiskProjection,
} from "../corp/defense/corp-action-risk-projection";
import {
  assessCorpAgendaWindowRisk,
  corpPersistentRezTerminalReserveAfterAction,
  type CorpAgendaWindowRisk,
} from "../corp/defense/corp-agenda-window-risk";
import { scoreAgendaWindowRiskCost } from "../corp/score/score-route-risk";
import { planBoundCorpScoredIceInstallOptions } from "../runtime/corp-scored-ice-install-choice";
import {
  AI_TURN_PLANNING_DEBUG_SCHEMA_VERSION,
  type AiDecision,
  type AiDecisionInput,
  type AiTurnPlanningDebug,
  type LegalAction,
  type TargetRequirement,
  isChoiceSourceOf,
} from "@netgrid/shared";

import type {
  ActionSemanticCandidate,
  LegalTarget,
  LegalTargetSummary,
} from "../action-semantic-candidate-types";

import { corpHostedBankTurnPlanningQuote } from "../corp/economy/hosted-credit-bank-turn-planning";
import {
  corpDefensePlanningPortfolio,
  type CentralInstallOption,
} from "../corp/defense/defense-plan-module";
import { planBoundStartRunRedirectSelection } from "../corp/defense/start-run-redirect-choice";
import { immediateCorpLiquidCreditGain } from "../corp/economy/economy-routes";
import type { CorpEconomyNeedSignal } from "../corp/economy/economy-types";
import { currentCorpCreditObligation } from "./corp-credit-obligation";
import { corpCentralRezShortfall } from "../corp/defense/corp-defense-domain-signals";
import { corpAgendaSafekeepingCreditReserve } from "../corp/defense/agenda-safekeeping-reserve";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import { scoreDevelopmentForHead } from "../corp/score/score-development-projection";
import { scoreMilestoneBoundary } from "../corp/score/score-milestone-boundary";
import { PlanResolutionFailure } from "./plan-resolution-failure";
import { candidatePreservesMandatoryCreditObligation } from "./turn-remainder-search";
import {
  buildCorpAgendaTurnPlanningSlice,
  CORP_AGENDA_TURN_SLICE_VERSION,
  type CorpAgendaTurnPlanningLine,
  type CorpAgendaTurnPlanningSlice,
} from "../corp/score/corp-agenda-turn-planning";
import {
  buildCorpDefenseTurnPlanningSlice,
  type CorpDefenseTurnPlanningLine,
  type CorpDefenseTurnPlanningSlice,
} from "../corp/defense/corp-defense-turn-planning";
import {
  buildCorpTurnPlanningCoverageReport,
  corpTurnPlanningModuleCoverage,
  type CorpPlanProgressRoot,
  type CorpTurnPlanningCoverageReport,
} from "./corp-turn-planning-coverage";
import { planInstanceIdForProposal } from "./plan-instance";
import { comparePlanIdentities } from "./compact-plan-identity";
import type { PlanModuleId, PlanTargetRef } from "./plan-kernel-types";
import type { ResidentPlanPortfolio } from "./resident-plan-portfolio";
import {
  enumerateCurrentPlanSchedulerRoutes,
  type PlanActionDisposition,
  type PlanSchedulerContext,
  type PlanSchedulerPlanningRouteCandidate,
  type PlanSchedulerResult,
  type SidePlanRegistry,
} from "./plan-scheduler";
import {
  compareValidatedPlanAssessments,
  type PriorityClass,
  type ValidatedPlanAssessment,
} from "./plan-assessment";
import type { PlanRouteStep, SemanticContinuation } from "./plan-route";
import {
  bindTurnPlanChoices,
  buildCanonicalLegalActionInvocation,
  PlanningActionSet,
  turnPlanningFingerprint,
  type CampaignMilestoneQuote,
  type CampaignValueClaim,
  type CanonicalLegalActionInvocation,
  type PlanningRulesContext,
  type PlanningStateIdentity,
  type PriorityCoverage,
  type TurnPlanningHeadCandidate,
} from "./turn-planning-contracts";
import {
  assessTurnObservationBoundary,
  boundCurrentStepProjection,
  exactCreditDelta,
  installRezPayment,
  buildProjectedDecisionFrame,
  type BoundaryActionAssessment,
  type ProjectedDecisionFrame,
} from "./turn-projection";
import {
  assessResponseDeadline,
  searchDeterministicRemainderTurnPlans,
  type ResponseDeadline,
  type PreparedTurnPlanner,
  type TurnRemainderSearchLine,
  type TurnRemainderSearchOffer,
  type TurnRemainderSearchResult,
} from "./turn-remainder-search";

import {
  observeCorpAgendaSearch,
  type AgendaLineSamples,
  type CorpAgendaProbe,
} from "./corp-agenda-probe";

export const CORP_TURN_PLANNER_SHADOW_SCHEMA_VERSION =
  "corp-turn-planner-shadow-v1" as const;

type PlanningInput = AiDecisionInput & {
  planningRulesContext?: PlanningRulesContext;
  planningStateIdentity?: PlanningStateIdentity;
};

type HeadVariant = {
  agendaLineId?: string;
  currentObservationQuote?: true;
  invocation: CanonicalLegalActionInvocation;
  requiredTargetIds?: string[];
  nextMilestoneId: string;
  instanceHorizon: "current_turn" | "multi_turn";
  campaignQuote?: CampaignMilestoneQuote;
  evaluationValues: Record<string, number>;
  valueClaims: CampaignValueClaim[];
  evidenceCodes: string[];
  variantKey: string;
  priorityClass?: PriorityClass;
};

type StrategicFrame = {
  context: PlanSchedulerContext;
  runtimeResult: Extract<PlanSchedulerResult, { lane: "plan" }>;
  actionId: string;
  alternativeSite: boolean;
  scoreVariant?: true;
  ownerModuleId?:
    | "corp.defend_servers"
    | "corp.economy"
    | "corp.hand_and_agenda_management"
    | "corp.maestro_action";
  strategy: NonNullable<CorpAgendaProbe["strategy"]>;
};
type StrategicSearch = {
  source: CorpStrategySources;
  search: TurnRemainderSearchResult;
};

export type CorpTurnPlannerShadowResult = {
  strategyFrame?: StrategicFrame;
  forecastTie?: import("./turn-plan-commitment").TurnPlanCommitment["corpForecastTie"];
  schemaVersion: typeof CORP_TURN_PLANNER_SHADOW_SCHEMA_VERSION;
  debug: AiTurnPlanningDebug;
  coverage: CorpTurnPlanningCoverageReport;
  liveActionId: string;
  shadowActionId?: string;
  agreement: boolean;
  heads: TurnPlanningHeadCandidate[];
  lines: TurnRemainderSearchLine[];
  rejectedCurrentSteps: TurnRemainderSearchResult["rejectedCurrentSteps"];
  selectedLine?: TurnRemainderSearchLine;
  selectedHead?: TurnPlanningHeadCandidate;
  bindingDeadline?: CorpBindingDeadline;
  fundingOrders?: ReadonlyMap<string, CorpFundingOrder>;
  defenseInstallNeeds?: ReadonlyMap<string, string>;
  selectedPlanInstanceId?: string;
  headBindings: Array<{
    candidateId: string;
    planInstanceId: string;
    assessment: ValidatedPlanAssessment;
    step: PlanRouteStep;
    continuation?: SemanticContinuation;
  }>;
};

type CorpBindingDeadline = ResponseDeadline & {
  kind: "terminal" | "second_central";
  candidateId: string;
  defenseId: string;
  targetServerId: string;
  conflicts: {
    candidateId: string;
    budget: ReturnType<typeof assessResponseDeadline>;
  }[];
};

// Only the winning line can displace an existing binding. Defense owns
// the proof of a new stop. The turn planner owns the cost of waiting.
function selectedBindingDeadline(
  selected: TurnPlanningHeadCandidate,
  defense: CorpDefenseTurnPlanningSlice | undefined,
  offers: readonly TurnRemainderSearchOffer[],
  frame: ProjectedDecisionFrame,
): CorpBindingDeadline | undefined {
  if (
    (selected.priorityClass !== "P2" && selected.priorityClass !== "P3") ||
    selected.moduleId !== "corp.defend_servers"
  )
    return undefined;
  const line = defense?.lines.find(
    (entry) =>
      entry.currentActionId === selected.currentBinding.actionId &&
      entry.campaignQuote.quoteId === selected.campaignQuote?.quoteId,
  );
  const deadline =
    selected.priorityClass === "P2"
      ? line?.terminalClosure
      : line?.fundedSecondCentral;
  if (!line || !deadline) return undefined;
  const byId = new Map(offers.map((offer) => [offer.head.candidateId, offer]));
  const response = byId.get(selected.candidateId)!;
  const conflicts: CorpBindingDeadline["conflicts"] = [];
  for (const [candidateId, step] of byId) {
    if (
      step.head.rootPlanInstanceId === selected.rootPlanInstanceId ||
      step.candidate.actionId === response.candidate.actionId
    )
      continue;
    const budget = assessResponseDeadline(
      frame,
      step,
      response.candidate,
      deadline,
    );
    if (!budget || budget.missed) conflicts.push({ candidateId, budget });
  }
  return {
    candidateId: selected.candidateId,
    defenseId: line.defenseId,
    targetServerId: line.targetServerId,
    kind: selected.priorityClass === "P2" ? "terminal" : "second_central",
    ...deadline,
    conflicts,
  };
}

export function buildCorpTurnPlannerShadow(
  params: Parameters<typeof prepareCorpTurnPlanner>[0],
): CorpTurnPlannerShadowResult | undefined {
  return prepareCorpTurnPlanner(params)?.finish();
}

export function prepareCorpTurnPlanner(params: {
  strategicFrames?: (fortsOnly: boolean) => {
    suggestions: StrategicFrame[];
    independentActions?: (admitted: ReadonlySet<string>) => StrategicFrame[];
  };
  capture?: (s: StrategicSearch) => void;
  independentFrame?: boolean;
  strategyRequest?: CorpStrategyRequest;
  projectTrial?: CorpProjectTrial;
  scoreReview?: ScoreReview;
  agendaProbe?: CorpAgendaProbe;
  input: AiDecisionInput;
  actionSet?: PlanningActionSet;
  context: PlanSchedulerContext;
  registry: SidePlanRegistry;
  runtimeResult: Extract<PlanSchedulerResult, { lane: "plan" }>;
  selectedChoicesForDecision: (
    input: AiDecisionInput,
    action: LegalAction,
    currentPortfolio?: ResidentPlanPortfolio,
  ) => AiDecision["selectedChoices"] | undefined;
  authorityMode?: "shadow" | "cutover";
}): PreparedTurnPlanner<CorpTurnPlannerShadowResult> | undefined {
  const input = params.input as PlanningInput;
  const rulesContext = input.planningRulesContext;
  const stateIdentity = input.planningStateIdentity;
  if (input.side !== "corp" || !rulesContext || !stateIdentity) {
    return undefined;
  }

  const actionSet = PlanningActionSet.forActions(
    input.legalActions,
    params.actionSet,
  );
  const enumeration = enumerateCurrentPlanSchedulerRoutes({
    context: params.context,
    registry: params.registry,
    portfolio: params.runtimeResult.portfolio,
  });
  const domain = params.context.domain as CorpPlanDomain | undefined;
  const samples: AgendaLineSamples | undefined = params.agendaProbe
    ? new Map()
    : undefined;
  const headLines = params.agendaProbe ? new Map<string, string>() : undefined;
  const agendaSlices = domain
    ? domain.scoreProjects.map((project) => ({
        projectId: project.projectId,
        slice: buildCorpAgendaTurnPlanningSlice({
          input,
          project,
          ...(samples
            ? {
                observeCandidates: (created, affordable) => {
                  samples.set(project, { created, affordable });
                },
              }
            : {}),
          candidates: params.context.actionCandidates,
          defenseNeeds: domain.defenseNeeds,
          economyNeeds: domain.economyNeeds,
          rulesContext,
          stateIdentity,
        }),
      }))
    : [];
  const strategyProbe = params.agendaProbe?.strategy;
  if (
    params.scoreReview &&
    (params.authorityMode !== "cutover" ||
      !domain ||
      params.projectTrial ||
      params.strategyRequest)
  )
    throw Error("corp_continuation:incompatible_comparison");
  if (
    params.strategyRequest &&
    (!strategyProbe ||
      !domain ||
      params.authorityMode !== "cutover" ||
      params.projectTrial)
  )
    throw Error("corp_strategy:incompatible_comparison");
  const defense = domain
    ? corpDefensePlanningPortfolio(
        params.context,
        domain.defenseNeeds,
        domain.centralDefenseAllocation,
      )
    : undefined;
  if (strategyProbe && defense)
    strategyProbe.band = observeDefenseBand(defense);
  // The chosen strategic branch owns its own band. Keep the original
  // two-click comparison separate even when another route wins.
  if (params.agendaProbe && domain?.iceDestination && defense?.band.decision?.iceDestination)
    params.agendaProbe.iceRecommendation = defense.band.decision;
  const defenseSlice =
    domain && defense
      ? buildCorpDefenseTurnPlanningSlice({
          input,
          defenseNeeds: defense.signals,
          economyNeeds: domain.economyNeeds,
          candidates: params.context.actionCandidates,
          stateIdentity,
        })
      : undefined;
  const planningRoutes = includeSpecializedCurrentRoutes({
    routes: enumeration.candidates,
    candidates: params.context.actionCandidates,
    agendaSlices,
    defenseSlice,
  });
  const dispositionActionIds = new Set(
    (params.context.actionDispositions ?? []).map((entry) => entry.actionId),
  );
  const rawHeadRecords = planningRoutes
    .filter((route) => !dispositionActionIds.has(route.candidate.actionId))
    .flatMap((route) =>
      headsForRoute({
        input,
        ...(headLines ? { headLines } : {}),
        stateIdentity,
        semanticActionSetFingerprint: actionSet.fingerprint,
        route,
        portfolio: params.runtimeResult.portfolio,
        agendaSlices,
        defenseSlice,
        economyNeeds: domain?.economyNeeds ?? [],
        selectedChoicesForDecision: params.selectedChoicesForDecision,
      }).map((head) => ({ head, route })),
    );
  const deduplicatedHeadRecords = [
    ...rawHeadRecords
      .sort(
        (left, right) =>
          compareValidatedPlanAssessments(
            left.route.assessment,
            right.route.assessment,
          ) ||
          comparePlanIdentities(left.route.instance, right.route.instance) ||
          left.head.candidateId.localeCompare(right.head.candidateId),
      )
      .reduce((records, record) => {
        const key = [
          record.head.rootPlanInstanceId,
          record.head.moduleId,
          record.head.nextMilestoneId,
          record.head.invocation.invocationKey,
          record.head.currentBinding.actionId,
        ].join(":");
        if (!records.has(key)) records.set(key, record);
        return records;
      }, new Map<string, (typeof rawHeadRecords)[number]>())
      .values(),
  ];
  const authoritativeModuleByActionId = new Map<string, PlanModuleId>();
  for (const record of deduplicatedHeadRecords) {
    if (
      // This separate frame must bind the actual command, even when
      // the same card has a higher-priority but deferred specialist route.
      record.head.moduleId === "corp.maestro_action" ||
      !authoritativeModuleByActionId.has(record.head.currentBinding.actionId)
    ) {
      authoritativeModuleByActionId.set(
        record.head.currentBinding.actionId,
        record.head.moduleId,
      );
    }
  }
  const headRecords = deduplicatedHeadRecords.filter(
    (record) =>
      authoritativeModuleByActionId.get(record.head.currentBinding.actionId) ===
      record.head.moduleId,
  );
  const heads = headRecords.map((record) => record.head);
  const observation = params.strategyRequest
    ? params.strategyRequest.observation
    : params.agendaProbe?.iceObservation;
  if (observation) {
    if (domain?.handInventoryFacts)
      observation.hand = observeHandInventory(domain.handInventoryFacts);
    observation.admission = observeCorpAdmission(
      params.runtimeResult.portfolio.instances,
      params.context.actionDispositions ?? [],
      enumeration.candidates,
      planningRoutes,
      rawHeadRecords,
      true,
    );
    const distinct = new Set(deduplicatedHeadRecords);
    const submitted = new Set(headRecords);
    for (const record of rawHeadRecords)
      observation.heads.push({
        ...observeHead(record.head),
        stage: submitted.has(record)
          ? "submitted"
          : distinct.has(record)
            ? "other_executor"
            : "duplicate",
      });
  }
  const fundingOrders = new Map<string, CorpFundingOrder>();
  const defenseInstallNeeds = new Map<string, string>();
  const pairedInstalls = new Map<string, ResponseDeadline>();
  if (domain) {
    for (const { head, route } of headRecords) {
      const order = corpFundingOrder(input, domain, head, route);
      if (order) fundingOrders.set(head.candidateId, order);
      if (head.moduleId === "corp.defend_servers") {
        const install = domain.defenseNeeds.find(
          (n) =>
            n.kind === "generic" &&
            n.phase === "install_ice" &&
            n.installRoute?.projection.actionId ===
              head.currentBinding.actionId &&
            n.installRoute.projection.sourceCardInstanceId ===
              head.invocation.sourceCardInstanceId,
        );
        if (install?.kind === "generic") {
          defenseInstallNeeds.set(head.candidateId, install.defenseId);
          const pair = install.centralPair;
          if (pair && install.installRoute) {
            const p = install.installRoute.projection;
            pairedInstalls.set(head.candidateId, {
              requiredCredits: pair.gap
                ? pair.credits
                : pair.target - p.installCredits,
              requiredClicks: p.after.hardClickReserve,
            });
          }
        }
      }
    }
  }
  const sharedIncome = new Set<string>();
  const firstIncome = new Map<string, string>();
  for (const head of heads) {
    if (!fundingOrders.has(head.candidateId)) continue;
    const id = head.currentBinding.actionId;
    const first = firstIncome.get(id);
    if (first) {
      sharedIncome.add(first);
      sharedIncome.add(head.candidateId);
    } else firstIncome.set(id, head.candidateId);
  }
  const centralOptions = new Map<string, CentralInstallOption>();
  if (defense?.band.kind === "generic" && defense.band.centralOptions) {
    for (const option of defense.band.centralOptions) {
      const line = defenseSlice?.lines.find(
        (l) =>
          l.defenseId === option.defenseId &&
          l.currentActionId === option.actionId &&
          l.targetServerId === option.fort &&
          !l.supportBinding,
      );
      const head = heads.find(
        (h) =>
          h.moduleId === "corp.defend_servers" &&
          h.rootPlanModuleId === "corp.defend_servers" &&
          h.priorityClass === "P3" &&
          h.currentBinding.actionId === option.actionId &&
          h.invocation.sourceCardInstanceId === option.ice &&
          h.campaignQuote?.quoteId === line?.campaignQuote.quoteId,
      );
      if (!line || !head)
        throw new PlanResolutionFailure("plan_materialization_failed", {
          side: input.side,
          stateVersion: stateIdentity.stateVersion,
          timingPoint: input.playerView.timingPoint,
          legalActionTypes: ["install_card"],
          unresolvedActionIds: [option.actionId],
          owner: "plan_module",
          removalCondition:
            "Bind every offered central installation to its current defense line, ICE and server.",
        });
      centralOptions.set(head.candidateId, option);
    }
  }
  if (params.agendaProbe?.strategy)
    params.agendaProbe.strategy.admission = observeCorpAdmission(
      params.runtimeResult.portfolio.instances,
      params.context.actionDispositions ?? [],
      enumeration.candidates,
      planningRoutes,
      rawHeadRecords,
    );
  const coverageDispositions = dispositionsForUnmaterializedSpecializedLines({
    existing: params.context.actionDispositions ?? [],
    heads,
    agendaSlices,
    defenseSlice,
    domain,
    candidates: params.context.actionCandidates,
  });
  const preferredRootCandidateIds = selectedAgendaHeadCandidateIds(
    headRecords,
    agendaSlices,
  );
  for (const head of heads) {
    if (
      !centralOptions.has(head.candidateId) &&
      !sharedIncome.has(head.candidateId) &&
      head.currentBinding.actionId ===
        params.runtimeResult.route.head.actionId &&
      !(
        head.scoreWindow === "after_runner_response" &&
        head.ownsCurrentTurnScoreBudget !== true &&
        head.campaignQuote?.quoteVersion === CORP_AGENDA_TURN_SLICE_VERSION
      )
    ) {
      preferredRootCandidateIds.add(head.candidateId);
    }
  }
  const coverage = buildCorpTurnPlanningCoverageReport({
    input,
    stateIdentity,
    candidates: params.context.actionCandidates,
    heads,
    dispositions: coverageDispositions,
    engineWindowActionIds: [],
    actionSet,
    progressRoots: corpPlanProgressRoots({
      domain,
      agendaSlices,
      heads,
      ...(params.runtimeResult.portfolio.rootForegroundInstanceId
        ? {
            foregroundPlanInstanceId:
              params.runtimeResult.portfolio.rootForegroundInstanceId,
          }
        : {}),
    }),
  });
  const entryFrame = buildProjectedDecisionFrame({
    input,
    rulesContext,
    stateIdentity,
    turnKey: params.context.turnKey,
    handDispositions: new Map(
      domain?.handInventoryFacts?.records.map((record) => [
        record.sourceInstanceId,
        record.planningDisposition,
      ]),
    ),
  });
  const currentSteps = new Map<TurnPlanningHeadCandidate, CurrentHeadStep>();
  const obligationPreservingHeads = heads.filter((head) => {
    const candidate = params.context.actionCandidates.find(
      (c) => c.actionId === head.currentBinding.actionId,
    );
    if (!candidate) return false;
    const investmentSignal =
      head.moduleId === "corp.economy"
        ? domain?.economyNeeds.find(
            (s) =>
              s.kind === "develop_campaign" &&
              s.needId === head.rootPlanDedupeKey,
          )
        : undefined;
    const investment =
      investmentSignal?.kind === "develop_campaign"
        ? investmentSignal.investmentAllocation
        : undefined;
    const projection = investment
      ? boundInvestmentHeadProjection(input, candidate, investment)
      : boundCurrentStepProjection(input, candidate, head.invocation, {
          requiresObservedState: head.currentObservationQuote === true,
        });
    const spent =
      installRezPayment(entryFrame, candidate, projection)
        ?.installRezCreditsSpent ?? 0;
    const requiredCredits = creditObligationAfterHead(
      input, head, candidate, domain, projection, spent,
    );
    currentSteps.set(head, { candidate, projection, requiredCredits });
    return candidatePreservesMandatoryCreditObligation(
      candidate,
      input.playerView.own.credits,
      requiredCredits?.minimum,
      projection,
      input.playerView.own.corpCreditGainDebt,
      requiredCredits?.general
        ? {
            due: requiredCredits.general,
            restricted: entryFrame.installRezOnlyCredits ?? 0,
            spent,
          }
        : undefined,
    );
  });
  const urgentPriorityClass = highestUrgentPriorityClass(
    obligationPreservingHeads,
  );
  // Protect the draw deadline when a rescue uses all remaining actions.
  // That urgency belongs to the rescue need: a cheaper exact rescue keeps
  // the same priority rather than losing to the more expensive provider.
  // A valid P1 win still ends the game before the mandatory draw.
  const mandatoryDrawPurges =
    urgentPriorityClass === "P2"
      ? obligationPreservingHeads.flatMap((head) => {
          const signal = domain?.virusPressure.find(
            (signal) =>
              (signal.removesMandatoryDrawShortfall || signal.drawRoute) &&
              signal.pressureId === head.rootPlanDedupeKey &&
              signal.stateVersion === input.playerView.stateVersion &&
              signal.actionId === head.currentBinding.actionId,
          );
          return head.priorityClass === "P2" &&
            head.rootPlanModuleId === "corp.respond_to_virus_pressure" &&
            signal
            ? [
                {
                  head,
                  actionCost: signal.actionCost,
                  minimum: signal.minimumClicks ?? signal.actionCost,
                },
              ]
            : [];
        })
      : [];
  const mandatoryDrawPurge = mandatoryDrawPurges.some(
    (entry) => entry.minimum === input.playerView.own.clicks,
  )
    ? mandatoryDrawPurges.sort((a, b) => a.actionCost - b.actionCost)[0]?.head
    : undefined;
  // For a shared payment, retain the exact recipient only as a tie-break
  // between equal lines. Every competing purpose remains in the search.
  const selectedActionId = params.runtimeResult.route.head.actionId;
  const continuing = sharedIncome.size
    ? domain?.economyNeeds.find(
        (n) => n.kind === "parent_funding" && n.continuesPreviousNeed,
      )
    : undefined;
  const continuingHead =
    continuing?.kind === "parent_funding"
      ? heads.find(
          (h) =>
            sharedIncome.has(h.candidateId) &&
            h.currentBinding.actionId === selectedActionId &&
            h.rootPlanInstanceId === continuing.parentPlanInstanceId &&
            h.executorParentNeedId === continuing.parentNeedId,
        )
      : undefined;
  const offers = offersForHeads({
    input,
    heads,
    centralOptions,
    fundingOrders,
    pairedInstalls,
    pendingCentralInstalls: new Set(
      domain?.defenseNeeds.flatMap((signal) =>
        signal.kind === "generic" &&
        signal.phase === "install_defense_support" &&
        signal.immediateInstallSupport &&
        signal.centralPressure &&
        (signal.serverId === "rd" || signal.serverId === "hq")
          ? (signal.actionIds ?? [])
          : [],
      ),
    ),
    scoreProjects: domain?.scoreProjects ?? [],
    currentSteps,
    urgentPriorityClass,
    ...(mandatoryDrawPurge
      ? { mandatoryDrawPurgeCandidateId: mandatoryDrawPurge.candidateId }
      : {}),
    urgentExactScoreRootAvailable: obligationPreservingHeads.some(
      (head) =>
        head.priorityClass === urgentPriorityClass &&
        isExactScoreRootHead(head),
    ),
    preferredRootCandidateIds,
    moduleSelectedActionId: selectedActionId,
    moduleSelectedPlanInstanceId:
      continuingHead?.executorPlanInstanceId ??
      params.runtimeResult.route.planInstanceId,
  });
  const comparedSites = compareScoreSites(
    input,
    offers,
    domain?.remoteProjects ?? [],
    domain?.scoreProjects ?? [],
  );
  const scoreSites = params.agendaProbe?.strategy
    ? observeScoreSiteCosts(input, offers, comparedSites)
    : undefined;
  // Recheck the existing score head independently when its only dependency
  // is the generic HQ protection it could itself discharge. Keep the P3
  // coverage and require the bound installation and final risk proof later.
  function reuseStarts(hqHead: string) {
    const funding = fundingOrders.get(hqHead);
    const sameHqFunding = (id: string) => {
      const other = fundingOrders.get(id);
      return (
        funding?.kind === "defense" &&
        funding.fort === "hq" &&
        other?.kind === "defense" &&
        other.need === funding.need &&
        other.ice === funding.ice &&
        other.fort === funding.fort
      );
    };
    return offers.flatMap((offer) => {
      const h = offer.head;
      if (
        h.moduleId !== "corp.score_agenda" ||
        h.priorityClass !== "P4" ||
        offer.rootEligible !== false ||
        !offer.dependencyCandidateIds?.length ||
        !offer.dependencyCandidateIds.every(
          (id) => id === hqHead || sameHqFunding(id),
        ) ||
        offer.priorityCoverage?.requiredObligationIds.length !== 1 ||
        offer.priorityCoverage.requiredObligationIds[0] !== "priority-band:P3"
      )
        return [];
      const project = domain?.scoreProjects.find(
        (p) =>
          p.projectId === h.rootPlanDedupeKey &&
          p.feasible &&
          p.phase === "install_agenda" &&
          p.actionIds?.includes(h.currentBinding.actionId),
      );
      if (!project?.serverId || !reusableAgendaSite(input, project.serverId))
        return [];
      return searchDeterministicRemainderTurnPlans({
        entryFrame,
        offers: [{ ...offer, rootEligible: true, dependencyCandidateIds: [] }],
        budget: { maximumDepth: 1 },
      }).lines;
    });
  }

  // Maestro's free residual credit is a use of this click, not a goal
  // that obliges the next click. Funding orders distinguish actual pledged
  // liquidity and parent/score/defense support from this explicit capacity.
  function freeResidualCredit(head: TurnPlanningHeadCandidate) {
    return (
      params.strategyRequest?.independentActions === true &&
      !!params.strategyRequest.compete &&
      input.playerView.timingPoint === "corp_action.main" &&
      !input.playerView.pendingChoice &&
      currentCorpCreditObligation(input) === undefined &&
      head.priorityClass === "P6" &&
      head.rootPlanModuleId === "corp.economy" &&
      head.moduleId === "corp.economy" &&
      !head.executorParentNeedId &&
      fundingOrders.get(head.candidateId)?.kind === "remaining_capacity" &&
      input.legalActions.some(
        (a) =>
          a.actionId === head.currentBinding.actionId &&
          a.type === "gain_credit",
      )
    );
  }

  function currentStepSearch(candidateId: string): TurnRemainderSearchResult {
    return searchDeterministicRemainderTurnPlans({
      entryFrame,
      offers: offers.filter((offer) => offer.head.candidateId === candidateId),
      budget: { maximumDepth: 1 },
    });
  }

  // Compare only after the actual continuation check. The initial result
  // supplies the unmodified lines used to decide whether to retain a plan.
  // New conditional preparations must not change the incumbent by
  // consuming its search budget or appearing as a speculative suffix.
  const independent = !!(
    params.strategyRequest?.independentActions && params.strategyRequest.compete
  );
  const optionalSetup = new Set(
    params.capture || params.strategyRequest?.scope === "portfolio"
      ? domain?.economyNeeds.flatMap((n) =>
          n.kind === "develop_campaign" && n.liquidation ? [n.needId] : [],
        )
      : [],
  );
  function searchWithPreparations() {
    const isSetup = (o: (typeof offers)[number]) =>
      o.head.rootPlanDedupeKey !== undefined &&
      optionalSetup.has(o.head.rootPlanDedupeKey);
    const setup = optionalSetup.size ? offers.filter(isSetup) : [];
    const baseline = searchDeterministicRemainderTurnPlans({
      entryFrame,
      offers: setup.length ? offers.filter((o) => !isSetup(o)) : offers,
      ...(params.capture || params.strategyRequest
        ? { preserveStrategicStarts: true }
        : {}),
    });
    // A band is the scheduler's recommendation, not a prerequisite for
    // issuing another current action. Keep the unmodified reference search.
    // Re-open each deferred command once, without borrowing an earlier
    // step's effects, reserve or coverage of a named obligation.
    if ((independent || params.independentFrame) && urgentPriorityClass) {
      const visited = new Set<string>();
      for (const offer of offers) {
        const id = offer.head.candidateId;
        if (
          offer.rootEligible !== false ||
          visited.has(id) ||
          offer.priorityCoverage?.requiredObligationIds.some(
            (key) => !key.startsWith("priority-band:"),
          )
        )
          continue;
        visited.add(id);
        const start = searchDeterministicRemainderTurnPlans({
          entryFrame,
          offers: [
            {
              ...offer,
              rootEligible: true,
              dependencyCandidateIds: [],
              obligationSignature: "no_urgent",
              priorityCoverage: corpPlanningHeadPriorityCoverage({
                head: offer.head,
                urgentPriorityClass: undefined,
                urgentExactScoreRootAvailable: false,
              }),
            },
          ],
          budget: { maximumDepth: 1 },
        });
        baseline.strategicStarts!.push(...start.lines);
      }
    }
    if (!setup.length) return baseline;
    // The setup consumes a real installation or rez. No successor can
    // rely on a future sale, so stop here and require a fresh board.
    const extra = searchDeterministicRemainderTurnPlans({
      entryFrame,
      offers: setup,
      budget: { maximumDepth: 1 },
      preserveStrategicStarts: true,
    });
    return {
      ...baseline,
      strategicStarts: [
        ...baseline.strategicStarts!,
        ...extra.strategicStarts!,
      ],
      pruneEvents: [...baseline.pruneEvents, ...extra.pruneEvents],
      rejectedCurrentSteps: [
        ...baseline.rejectedCurrentSteps,
        ...extra.rejectedCurrentSteps,
      ],
      expandedNodeCount: baseline.expandedNodeCount + extra.expandedNodeCount,
    };
  }
  function alternatives(
    fortsOnly: boolean,
    ordinary: TurnRemainderSearchResult,
  ) {
    const frames = params.strategicFrames?.(fortsOnly);
    if (!frames) return [];
    function bind(frame: StrategicFrame) {
      let captured: StrategicSearch | undefined;
      const probe: CorpAgendaProbe = { strategy: { ...frame.strategy } };
      const branch = prepareCorpTurnPlanner({
        agendaProbe: probe,
        input,
        actionSet,
        context: frame.context,
        registry: params.registry,
        runtimeResult: frame.runtimeResult,
        selectedChoicesForDecision: params.selectedChoicesForDecision,
        authorityMode: "cutover",
        independentFrame: independent,
        capture: (value) => {
          captured = value;
        },
      });
      if (!branch || !captured)
        throw Error(
          frame.scoreVariant
            ? "corp_strategy:missing_score_frame"
            : "corp_strategy:missing_defense_frame",
        );
      const { source, search } = captured;
      const moduleId =
        frame.ownerModuleId ??
        (frame.scoreVariant ? "corp.score_agenda" : "corp.defend_servers");
      const actionIds = source.domain.maestroActionIds ?? [frame.actionId];
      return [...actionIds].flatMap((actionId) => {
        const line = [...search.lines, ...(search.strategicStarts ?? [])].find(
          (l) =>
            source.offers.some(
              (o) =>
                o.head.moduleId === moduleId &&
                o.head.currentBinding.actionId === actionId &&
                o.head.candidateId === l.steps[0]?.candidateId,
            ),
        );
        const review = params.strategyRequest?.plan?.installation;
        if (!line) {
          if (observation && !frame.scoreVariant) {
            const offer = source.offers.find(
              (o) => o.head.currentBinding.actionId === actionId,
            );
            observation.missedDefense.push({
              action: actionId,
              reason: offer
                ? (search.pruneEvents.find(
                    (e) =>
                      e.candidateId === offer.head.candidateId &&
                      !e.prefixLineId,
                  )?.reasonCode ?? "no_root_line")
                : "owner_without_admitted_head",
            });
          }
          if (review && review.action === actionId) {
            const candidate = source.offers.find(
              (o) => o.head.currentBinding.actionId === review.action,
            );
            review.stage = candidate ? "search" : "route";
            review.reason = candidate
              ? (search.pruneEvents.find(
                  (e) =>
                    e.candidateId === candidate.head.candidateId &&
                    !e.prefixLineId,
                )?.reasonCode ?? "no_root_line")
              : "owner_without_admitted_head";
          }
          return [];
        }
        if (branch.coverage.status !== "pass")
          throw Error(
            frame.scoreVariant
              ? "corp_strategy:unclassified_score_frame"
              : "corp_strategy:unclassified_defense_frame",
          );
        return [
          {
            frame,
            line,
            source,
            alternativeSite: frame.alternativeSite,
            ...(frame.scoreVariant ? { scoreVariant: true as const } : {}),
            finish: () => {
              const selected = branch.finish({
                ...search,
                selectedLineId: line.lineId,
                lines: search.lines.includes(line)
                  ? search.lines
                  : [...search.lines, line],
              });
              if (selected.shadowActionId !== actionId)
                throw Error(
                  frame.scoreVariant
                    ? "corp_strategy:wrong_score_binding"
                    : "corp_strategy:wrong_defense_binding",
                );
              const choice = strategyProbe?.search?.strategicChoice;
              const trace = probe.strategy;
              if (
                !choice ||
                !trace?.search ||
                !params.agendaProbe ||
                !strategyProbe
              )
                throw Error("corp_strategy:missing_branch_trace");
              trace.search.strategicChoice = choice;
              Object.assign(strategyProbe, trace);
              Object.assign(params.agendaProbe, probe, {
                strategy: strategyProbe,
              });
              return { ...selected, strategyFrame: { ...frame, actionId } };
            },
          },
        ];
      });
    }
    const suggestions = frames.suggestions.flatMap(bind);
    if (!frames.independentActions) return suggestions;
    const starts = new Set(
      [...ordinary.lines, ...(ordinary.strategicStarts ?? [])].map(
        (line) => line.steps[0]!.candidateId,
      ),
    );
    const admitted = new Set(
      offers
        .filter((o) => starts.has(o.head.candidateId))
        .map((o) => o.head.currentBinding.actionId),
    );
    for (const suggestion of suggestions)
      admitted.add(suggestion.frame.actionId);
    return [
      ...suggestions,
      ...frames.independentActions(admitted).flatMap(bind),
    ];
  }
  let additional: ReturnType<typeof alternatives> | undefined;
  let fullSearch: TurnRemainderSearchResult | undefined;
  let confirmSearch: (() => void) | undefined;
  const prepared = {
    heads,
    coverage,
    actionSet,
    currentStepSearch,
    finish(
      currentStep?: TurnRemainderSearchResult,
      free = false,
      reviewed?: TurnPlanningHeadCandidate,
    ): CorpTurnPlannerShadowResult {
      const ranked = currentStep ?? (fullSearch ??= searchWithPreparations());
      const scoreSupport =
        !currentStep && domain
          ? compareCorpScoreSupport(
              ranked,
              heads,
              fundingOrders,
              domain.defenseNeeds,
              input,
              domain.scoreProjects,
            )
          : undefined;
      const scoreOrder =
        !currentStep && !scoreSupport
          ? compareFreeScoreOrders(input, ranked, heads)
          : undefined;
      // The certified independent stock opportunity is a conditional
      // preference between two free purposes, not a fictional cash receipt.
      // Keep the real credit's utility while preserving the existing Hand
      // owner's observed stock preference as the comparison reference.
      const rankedHeadLine = ranked.lines.find(
        (l) => l.lineId === ranked.selectedLineId,
      );
      const rankedHead = heads.find(
        (h) => h.candidateId === rankedHeadLine?.steps[0]?.candidateId,
      );
      const drawReference =
        !currentStep &&
        !scoreOrder &&
        !scoreSupport &&
        domain &&
        rankedHeadLine &&
        rankedHead &&
        freeResidualCredit(rankedHead) &&
        params.strategyRequest?.independentActions
          ? [...ranked.lines, ...(ranked.strategicStarts ?? [])].find(
              (line) => {
                const h = heads.find(
                  (h) => h.candidateId === line.steps[0]?.candidateId,
                );
                const signal = domain.handManagement.find(
                  (s) =>
                    s.phase === "independent_draw" &&
                    s.handPlanId === h?.rootPlanDedupeKey &&
                    s.actionIds.includes(h.currentBinding.actionId),
                );
                return (
                  !!h &&
                  h.moduleId === "corp.hand_and_agenda_management" &&
                  signal?.phase === "independent_draw" &&
                  !!signal.independentDraw.preference &&
                  signal.independentDraw.preference.incrementalCredits > 0 &&
                  signal.independentDraw.stateVersion ===
                    input.playerView.stateVersion &&
                  h.priorityClass === rankedHead.priorityClass &&
                  line.steps.length === 1 &&
                  samePlanObligations(rankedHeadLine, line, true)
                );
              },
            )
          : undefined;
      const comparisonBeforeBinding =
        scoreOrder ?? scoreSupport ?? drawReference;
      const ordinary = comparisonBeforeBinding
        ? {
            ...ranked,
            selectedLineId: comparisonBeforeBinding.lineId,
            ...(drawReference &&
            !ranked.lines.some((l) => l.lineId === drawReference.lineId)
              ? { lines: [...ranked.lines, drawReference] }
              : {}),
          }
        : ranked;
      const boundedSingleStepSearch =
        !currentStep && params.authorityMode !== "cutover"
          ? searchDeterministicRemainderTurnPlans({
              entryFrame,
              offers,
              budget: { maximumDepth: 1 },
            })
          : undefined;
      const selectedSearchLine = ordinary.lines.find(
        (line) => line.lineId === ordinary.selectedLineId,
      );
      if (
        !selectedSearchLine &&
        currentCorpCreditObligation(input) !== undefined
      ) {
        throw new PlanResolutionFailure("missing_plan_module_coverage", {
          side: input.side,
          stateVersion: input.playerView.stateVersion,
          timingPoint: input.playerView.timingPoint,
          legalActionTypes: input.legalActions.map((a) => a.type),
          owner: "plan_module",
          removalCondition:
            "Materialize a turn-plan route that preserves the current mandatory credit obligation or a certified same-turn terminal win.",
        });
      }
      const liveActionId = params.runtimeResult.route.head.actionId;
      const boundedSingleStepLine = boundedSingleStepSearch?.lines.find(
        (line) => line.lineId === boundedSingleStepSearch.selectedLineId,
      );
      const selectedSearchHead = selectedSearchLine?.steps[0]
        ? heads.find(
            (head) =>
              head.candidateId === selectedSearchLine.steps[0]!.candidateId,
          )
        : undefined;
      const boundedSingleStepHead = boundedSingleStepLine?.steps[0]
        ? heads.find(
            (head) =>
              head.candidateId === boundedSingleStepLine.steps[0]!.candidateId,
          )
        : undefined;
      const liveHead = heads.find(
        (head) =>
          head.currentBinding.actionId === liveActionId &&
          (!sharedIncome.has(head.candidateId) ||
            head.executorPlanInstanceId ===
              params.runtimeResult.route.planInstanceId),
      );
      const liveHeadOffer = liveHead
        ? offers.find(
            (offer) => offer.head.candidateId === liveHead.candidateId,
          )
        : undefined;
      const canRetainLiveHead =
        !currentStep &&
        !scoreSupport &&
        liveHeadOffer !== undefined &&
        liveHead !== undefined &&
        !independent &&
        !freeResidualCredit(liveHead) &&
        selectedSearchHead !== undefined &&
        liveActionId !== selectedSearchHead.currentBinding.actionId &&
        !(
          sharedIncome.has(liveHead.candidateId) &&
          sharedIncome.has(selectedSearchHead.candidateId)
        ) &&
        !(
          centralOptions.has(liveHead.candidateId) &&
          centralOptions.has(selectedSearchHead.candidateId)
        ) &&
        !(
          comparedSites.has(liveHead.candidateId) &&
          comparedSites.get(liveHead.candidateId) ===
            comparedSites.get(selectedSearchHead.candidateId)
        ) &&
        (samePlanStepOwner(liveHead, selectedSearchHead) ||
          (liveHeadOffer.continuationScope === "same_root" &&
            liveHead.rootPlanInstanceId ===
              selectedSearchHead.rootPlanInstanceId &&
            liveHead.rootPlanModuleId === selectedSearchHead.rootPlanModuleId &&
            !["P1", "P2", "P3"].includes(selectedSearchHead.priorityClass)));
      const liveHeadSearch = canRetainLiveHead
        ? currentStepSearch(liveHead.candidateId)
        : undefined;
      const liveHeadLine = liveHeadSearch?.lines.find(
        (line) => line.lineId === liveHeadSearch.selectedLineId,
      );
      const handoff = params.projectTrial?.followUp;
      if (
        handoff &&
        ((params.projectTrial?.mode !== "sequence" &&
          params.projectTrial?.mode !== "horizon") ||
          params.projectTrial.decisionId !== input.decisionId ||
          params.projectTrial.index !== input.actionNumber ||
          params.projectTrial.version !== input.playerView.stateVersion)
      )
        throw Error("corp_project:sequence_binding");
      if (
        params.projectTrial &&
        ((!handoff && (currentStep || liveHeadLine)) ||
          params.authorityMode !== "cutover" ||
          !strategyProbe)
      )
        throw Error("corp_project:retained");
      const sequence = handoff
        ? compareCorpScoreFollowUp(
            input,
            handoff,
            liveHeadLine && liveHeadSearch ? liveHeadSearch : ordinary,
            heads,
            fundingOrders,
            domain?.scoreProjects ?? [],
            !!currentStep || !!liveHeadLine,
            params.projectTrial?.mode === "horizon",
          )
        : undefined;
      const project =
        params.projectTrial && !handoff
          ? compareCorpProjects(
              params.projectTrial,
              input,
              ordinary,
              heads,
              fundingOrders,
              domain?.scoreProjects ?? [],
              domain?.defenseNeeds ?? [],
            )
          : undefined;
      const destination =
        !currentStep &&
        !liveHeadLine &&
        !scoreSupport &&
        (domain?.iceDestination || domain?.iceFollowUp)
          ? selectedIceDestinationLine(
              defense?.band.decision,
              domain.iceFollowUp,
              ordinary,
              heads,
            )
          : undefined;
      const base =
        liveHeadLine ??
        (independent ? destination : undefined) ??
        selectedSearchLine;
      const rd =
        params.scoreReview?.rd && domain && base
          ? compareRdScore({
              review: params.scoreReview,
              input,
              base,
              offers,
              entryFrame,
              projects: domain.scoreProjects,
              eligible: obligationPreservingHeads,
              exact: isExactScoreRootHead,
              retained: !!currentStep || !!liveHeadLine || !!scoreSupport,
            })
          : undefined;
      const continuation =
        params.scoreReview && !params.scoreReview.rd && domain && base
          ? compareScoreContinuation(
              params.scoreReview,
              input,
              ordinary,
              base,
              heads,
              domain.scoreProjects,
              !!currentStep || !!liveHeadLine,
            )
          : undefined;
      const strategic =
        params.strategyRequest && domain && base
          ? compareCorpStrategies(
              params.strategyRequest,
              {
                input,
                domain,
                offers,
                funding: fundingOrders,
              },
              ordinary,
              base,
              !!currentStep || !!liveHeadLine,
              free,
              (fortsOnly) => (additional ??= alternatives(fortsOnly, ordinary)),
              reuseStarts,
              !scoreSupport && !scoreOrder
                ? () =>
                    competingAdvances(
                      input,
                      base,
                      offers,
                      domain.scoreProjects,
                      entryFrame,
                    )
                : undefined,
              params.runtimeResult.portfolio.turnPlanCommitment,
              independent && !scoreSupport && !scoreOrder
                ? reviewed?.candidateId
                : undefined,
            )
          : undefined;
      const strategicChange =
        strategic && strategic.receipt.selected !== strategic.receipt.reference
          ? strategic.line
          : undefined;
      const comparison =
        rd ??
        continuation ??
        strategicChange ??
        destination ??
        project ??
        (sequence && sequence.receipt.selected !== sequence.receipt.reference
          ? sequence
          : undefined);
      const search = comparison
        ? {
            ...ordinary,
            selectedLineId: comparison.lineId,
            ...(rd
              ? {
                  lines: [
                    ...ordinary.lines.filter((l) => l.lineId !== rd.lineId),
                    rd,
                  ],
                }
              : strategicChange &&
                  !ordinary.lines.some(
                    (l) => l.lineId === strategicChange.lineId,
                  )
                ? { lines: [...ordinary.lines, strategicChange] }
                : {}),
          }
        : ordinary;
      const selectedLine = comparison
        ? search.lines.find((l) => l.lineId === comparison.lineId)
        : (liveHeadLine ?? selectedSearchLine);
      const forecastTie =
        strategic?.line.lineId === selectedLine?.lineId
          ? strategic?.forecastTie
          : undefined;
      if (params.agendaProbe && samples && headLines) {
        if (params.agendaProbe.strategy)
          params.agendaProbe.strategy.search = observeStrategySearch(
            headRecords,
            search,
            input,
            domain,
            offers,
            scoreSites,
            centralOptions,
            fundingOrders,
            liveHeadLine && liveHead && selectedSearchHead
              ? samePlanStepOwner(liveHead, selectedSearchHead)
                ? "same_step"
                : "support_scope"
              : undefined,
            comparison && comparison.lineId !== ordinary.selectedLineId
              ? undefined
              : scoreSupport?.comparison,
            project?.receipt,
            sequence?.receipt,
            strategic
              ? {
                  ...strategic.receipt,
                  origins: strategicOrigins({
                    instances: params.runtimeResult.portfolio.instances,
                    routes: planningRoutes,
                    raw: rawHeadRecords,
                    deduplicated: deduplicatedHeadRecords,
                    heads,
                  }),
                }
              : undefined,
            scoreOrder?.orders,
          );
        const branch =
          strategicChange &&
          additional?.find((b) => b.line === strategicChange);
        if (branch)
          return {
            ...branch.finish(),
            ...(forecastTie ? { forecastTie } : {}),
          };
        const probe = params.agendaProbe;
        const record = () =>
          observeCorpAgendaSearch({
            probe,
            input,
            samples,
            slices: agendaSlices,
            headLines,
            records: headRecords,
            search,
            retained: !!liveHeadLine,
          });
        if (
          !free &&
          !currentStep &&
          (params.strategyRequest?.evaluate ||
            params.strategyRequest?.compete) &&
          (!strategic?.receipt.block ||
            strategic.receipt.protectedFortPrices?.scoreRace)
        )
          confirmSearch = record;
        else record();
      }
      const shadowHead = selectedLine?.steps[0]
        ? heads.find(
            (head) => head.candidateId === selectedLine.steps[0]!.candidateId,
          )
        : undefined;
      const selectedPlanInstanceId = shadowHead
        ? headRecords.find(
            (record) => record.head.candidateId === shadowHead.candidateId,
          )?.route.instance.instanceId
        : undefined;
      const shadowActionId = shadowHead?.currentBinding.actionId;
      const greedyBaselineHead = boundedSingleStepHead;
      const debug = debugForShadow({
        input,
        rulesContext,
        stateIdentity,
        heads,
        headRecords: headRecords.map((record) => ({
          head: record.head,
          assessment: record.route.assessment,
          stepValue: record.route.stepValue,
        })),
        coverage,
        search,
        selectedLine,
        entryFrameKey: entryFrame.projectedFrameKey,
        liveActionId,
        shadowHead,
        greedyBaselineHead,
        agendaSlices,
        defenseSlice,
        enumerationIssues: enumeration.issues,
        portfolio: params.runtimeResult.portfolio,
        authorityMode: params.authorityMode ?? "shadow",
      });
      const deadline =
        !currentStep &&
        shadowHead &&
        params.runtimeResult.portfolio.turnPlanCommitment?.status === "active"
          ? selectedBindingDeadline(
              shadowHead,
              defenseSlice,
              offers,
              entryFrame,
            )
          : undefined;
      return {
        schemaVersion: CORP_TURN_PLANNER_SHADOW_SCHEMA_VERSION,
        ...(deadline ? { bindingDeadline: deadline } : {}),
        ...(forecastTie ? { forecastTie } : {}),
        fundingOrders,
        defenseInstallNeeds,
        debug,
        coverage,
        liveActionId,
        ...(shadowActionId ? { shadowActionId } : {}),
        agreement: shadowActionId === liveActionId,
        heads: structuredClone(heads),
        lines: structuredClone(search.lines),
        rejectedCurrentSteps: search.rejectedCurrentSteps,
        ...(selectedLine
          ? { selectedLine: structuredClone(selectedLine) }
          : {}),
        ...(shadowHead ? { selectedHead: structuredClone(shadowHead) } : {}),
        ...(selectedPlanInstanceId ? { selectedPlanInstanceId } : {}),
        headBindings: headRecords.map((record) => ({
          candidateId: record.head.candidateId,
          planInstanceId: record.route.instance.instanceId,
          assessment: structuredClone(record.route.assessment),
          step: structuredClone(record.route.step),
          ...(record.route.continuation
            ? { continuation: structuredClone(record.route.continuation) }
            : {}),
        })),
      };
    },
    reviewContinuation(head: TurnPlanningHeadCandidate, compared: boolean) {
      // Activating a credit diversion can create a second use for an already
      // planned residual click. Reprice the two purposes before the action.
      // A pledged payment or a choice that is already bound stays binding.
      if (
        fundingOrders.get(head.candidateId)?.kind === "remaining_capacity" &&
        domain?.economyNeeds.some(
          (signal) =>
            signal.kind === "develop_campaign" &&
            signal.investmentAllocation?.actionId ===
              head.currentBinding.actionId &&
            heads.some(
              (candidate) =>
                candidate.rootPlanDedupeKey === signal.needId &&
                candidate.currentBinding.actionId ===
                  head.currentBinding.actionId,
            ),
        )
      )
        return true;
      if (!params.strategyRequest) return false;
      // The cutover itself protects hard commitments. Ordinary planned
      // next clicks are recommendations and must face the new action set.
      if (independent && !currentCorpCreditObligation(input)) return true;
      if (freeResidualCredit(head)) return true;
      if (
        params.strategyRequest?.earlyFort &&
        params.strategyRequest.compete &&
        head.moduleId === "corp.defend_servers" &&
        head.priorityClass === "P3" &&
        canTransferAgenda(input) &&
        input.legalActions.some(
          (a) =>
            a.actionId === head.currentBinding.actionId &&
            a.payload?.placement === "ice" &&
            a.payload.serverId === "hq",
        )
      ) {
        const c = strategyProbe?.search?.strategicChoice;
        return (
          !compared ||
          !!(
            c?.hqTransfer &&
            !c.block &&
            c.bindings[c.reference]?.candidate === head.candidateId
          )
        );
      }
      const planned = params.strategyRequest?.plan?.requested(input);
      if (
        !planned ||
        head.currentBinding.actionId === planned ||
        head.rootPlanModuleId !== "corp.economy" ||
        head.executorParentNeedId
      )
        return false;
      const old = fundingOrders.get(head.candidateId);
      if (
        !old ||
        !(
          old.kind === "liquidity" ||
          old.kind === "remaining_capacity" ||
          old.kind === "income"
        )
      )
        return false;
      if (!compared)
        return (
          heads.some((h) => h.currentBinding.actionId === planned) ||
          params.strategyRequest?.plan?.installation?.action === planned
        );
      const c = strategyProbe?.search?.strategicChoice;
      const reopen =
        !!c &&
        !c.block &&
        c.bindings[c.reference]?.candidate === head.candidateId &&
        c.bindings.some((b) => b.action === planned);
      if (reopen) params.strategyRequest!.plan!.markReopened();
      return reopen;
    },
    ...(params.strategyRequest
      ? {
          afterContinuation(
            continued: boolean,
            reviewed?: TurnPlanningHeadCandidate,
          ) {
            const receipt = strategyProbe?.search?.strategicChoice;
            if (!receipt) throw Error("corp_strategy:missing_comparison");
            if (continued) receipt.block = "retained";
            else if (
              (!receipt.block || receipt.protectedFortPrices?.scoreRace) &&
              (params.strategyRequest?.evaluate ||
                params.strategyRequest?.compete)
            )
              return prepared.finish(undefined, true, reviewed);
            confirmSearch?.();
            return undefined;
          },
        }
      : {}),
  };
  if (params.capture && domain)
    params.capture({
      source: { input, domain, offers, funding: fundingOrders },
      search: (fullSearch ??= searchWithPreparations()),
    });
  return prepared;
}

export function corpPlanProgressRoots(params: {
  domain: CorpPlanDomain | undefined;
  agendaSlices: readonly {
    projectId: string;
    slice: CorpAgendaTurnPlanningSlice;
  }[];
  heads: readonly TurnPlanningHeadCandidate[];
  foregroundPlanInstanceId?: string;
}): CorpPlanProgressRoot[] {
  if (!params.domain) return [];
  const rootOwnsCurrentHead = (planInstanceId: string): boolean =>
    params.heads.some(
      (head) =>
        head.rootPlanInstanceId === planInstanceId ||
        head.executorParentPlanInstanceId === planInstanceId,
    );
  const isActiveRoot = (planInstanceId: string): boolean =>
    params.foregroundPlanInstanceId === planInstanceId ||
    rootOwnsCurrentHead(planInstanceId);
  const scoreRoots = params.domain.scoreProjects
    .filter((project) =>
      isActiveRoot(
        planInstanceIdForProposal({
          moduleId: "corp.score_agenda",
          dedupeKey: project.projectId,
        }),
      ),
    )
    .map((project): CorpPlanProgressRoot => {
      const planInstanceId = planInstanceIdForProposal({
        moduleId: "corp.score_agenda",
        dedupeKey: project.projectId,
      });
      const slice = params.agendaSlices.find(
        (entry) => entry.projectId === project.projectId,
      )?.slice;
      const selectedLine = slice?.lines.find(
        (line) => line.lineId === slice.selectedLineId,
      );
      const selectedLineIsSupport =
        selectedLine?.parentNeedId !== undefined &&
        selectedLine.providerModuleId !== undefined;
      const currentSupportHeads = params.heads
        .filter(
          (head) =>
            head.executorParentPlanInstanceId === planInstanceId &&
            head.executorParentNeedId !== undefined,
        )
        .sort((left, right) =>
          left.candidateId.localeCompare(right.candidateId),
        );
      const selectedHead = selectedLine
        ? params.heads.find(
            (head) =>
              head.currentBinding.actionId === selectedLine.currentActionId &&
              (selectedLineIsSupport
                ? head.executorParentPlanInstanceId === planInstanceId &&
                  head.executorParentNeedId === selectedLine.parentNeedId &&
                  (!selectedLine.providerPlanInstanceId ||
                    head.executorPlanInstanceId ===
                      selectedLine.providerPlanInstanceId)
                : head.moduleId === "corp.score_agenda" &&
                  (head.executorPlanInstanceId === planInstanceId ||
                    head.rootPlanInstanceId === planInstanceId)),
          )
        : undefined;
      const selectedSupportHead = selectedLineIsSupport
        ? selectedHead
        : currentSupportHeads[0];
      const projectBlocked =
        !project.feasible || slice?.selectionReason === "no_complete_line";
      const selectedLineHasNoHead = selectedLine !== undefined && !selectedHead;
      const requiredNeedId =
        selectedLineIsSupport && selectedLine.parentNeedId
          ? selectedLine.parentNeedId
          : selectedSupportHead?.executorParentNeedId
            ? selectedSupportHead.executorParentNeedId
            : projectBlocked || selectedLineHasNoHead
              ? (project.setupNeed?.needId ??
                ((project.fundingMilestone?.remainingGap ?? 0) > 0
                  ? `score-support:${project.projectId}`
                  : project.protectionNeed?.needId))
              : undefined;
      const boundSupportHead = requiredNeedId
        ? params.heads.find(
            (head) =>
              head.executorParentPlanInstanceId === planInstanceId &&
              head.executorParentNeedId === requiredNeedId,
          )
        : undefined;
      // Domain feasibility does not certify the selected line's current
      // executor. Global Defense allocation can withhold that exact provider
      // while leaving the agenda itself feasible and other roots executable.
      const selectedLineUnavailable =
        selectedLineHasNoHead && !boundSupportHead;
      const blocked = projectBlocked || selectedLineUnavailable;
      const effectiveCampaignDisposition = selectedLineUnavailable
        ? ("blocked_replan" as const)
        : slice?.campaignDisposition;
      const dispositionWitness = scoreDispositionWitness(
        effectiveCampaignDisposition,
      );
      const witness =
        selectedLineIsSupport &&
        selectedLine &&
        selectedLine.parentNeedId &&
        selectedHead?.executorPlanInstanceId
          ? ({
              kind: "support_head",
              parentInstanceId: planInstanceId,
              needId: selectedLine.parentNeedId,
              providerInstanceId: selectedHead.executorPlanInstanceId,
              actionId: selectedLine.currentActionId,
            } as const)
          : boundSupportHead?.executorPlanInstanceId && requiredNeedId
            ? ({
                kind: "support_head",
                parentInstanceId: planInstanceId,
                needId: requiredNeedId,
                providerInstanceId: boundSupportHead.executorPlanInstanceId,
                actionId: boundSupportHead.currentBinding.actionId,
              } as const)
            : blocked && dispositionWitness
              ? dispositionWitness
              : selectedLine && selectedHead
                ? ({
                    kind: "self_head",
                    planInstanceId,
                    actionId: selectedLine.currentActionId,
                  } as const)
                : dispositionWitness;
      const blockerCode = selectedLineUnavailable
        ? "selected_line_without_executable_provider"
        : slice?.selectionReason === "no_complete_line"
          ? "no_complete_line"
          : !project.feasible
            ? project.evidenceCode
            : undefined;
      return {
        moduleId: "corp.score_agenda",
        planInstanceId,
        blocked,
        ...(blockerCode ? { blockerCode } : {}),
        ...(requiredNeedId ? { requiredNeedId } : {}),
        ...(effectiveCampaignDisposition
          ? { campaignDisposition: effectiveCampaignDisposition }
          : {}),
        ...(witness ? { witness } : {}),
      };
    });
  const remoteRoots = params.domain.remoteProjects
    .filter((project) =>
      isActiveRoot(
        planInstanceIdForProposal({
          moduleId: "corp.establish_scoring_remote",
          dedupeKey: project.projectId,
        }),
      ),
    )
    .map((project): CorpPlanProgressRoot => {
      const planInstanceId = planInstanceIdForProposal({
        moduleId: "corp.establish_scoring_remote",
        dedupeKey: project.projectId,
      });
      const needId = project.need?.needId;
      const providerHead = needId
        ? params.heads.find(
            (head) =>
              head.executorParentPlanInstanceId === planInstanceId &&
              head.executorParentNeedId === needId,
          )
        : undefined;
      const blocked =
        project.phase === "assessment_unknown" || project.need !== undefined;
      const witness = providerHead?.executorPlanInstanceId
        ? ({
            kind: "support_head",
            parentInstanceId: planInstanceId,
            needId: needId!,
            providerInstanceId: providerHead.executorPlanInstanceId,
            actionId: providerHead.currentBinding.actionId,
          } as const)
        : blocked
          ? ({
              kind: "replan",
              reasonCode:
                project.phase === "assessment_unknown"
                  ? "remote_protection_assessment_requires_new_quote"
                  : "remote_required_need_has_no_current_provider",
            } as const)
          : undefined;
      return {
        moduleId: "corp.establish_scoring_remote",
        planInstanceId,
        blocked,
        ...(blocked ? { blockerCode: project.evidenceCode } : {}),
        ...(needId ? { requiredNeedId: needId } : {}),
        ...(blocked
          ? {
              campaignDisposition: providerHead
                ? ("continue" as const)
                : ("blocked_replan" as const),
            }
          : {}),
        ...(witness ? { witness } : {}),
      };
    });
  return [...scoreRoots, ...remoteRoots];
}

function scoreDispositionWitness(
  disposition: CorpAgendaTurnPlanningSlice["campaignDisposition"] | undefined,
): CorpPlanProgressRoot["witness"] | undefined {
  if (disposition === "await_opponent_outcome") {
    return {
      kind: "waiting_condition",
      conditionCode: "opponent_outcome",
      deadline: "next_corp_priority_window",
      externalTrigger: "runner_turn_or_run_outcome_observed",
    };
  }
  if (disposition === "blocked_replan") {
    return {
      kind: "replan",
      reasonCode: "score_campaign_has_no_complete_current_line",
    };
  }
  if (disposition === "retarget") {
    return { kind: "retarget", reasonCode: "score_target_invalidated" };
  }
  if (disposition === "abandon") {
    return { kind: "abandon", reasonCode: "score_target_missing" };
  }
  return undefined;
}

function samePlanStepOwner(
  left: TurnPlanningHeadCandidate,
  right: TurnPlanningHeadCandidate,
): boolean {
  return (
    left.rootPlanInstanceId === right.rootPlanInstanceId &&
    left.rootPlanModuleId === right.rootPlanModuleId &&
    left.moduleId === right.moduleId &&
    left.executorPlanInstanceId === right.executorPlanInstanceId &&
    left.executorParentPlanInstanceId === right.executorParentPlanInstanceId &&
    left.executorParentNeedId === right.executorParentNeedId &&
    left.nextMilestoneId === right.nextMilestoneId &&
    left.priorityClass === right.priorityClass
  );
}

function dispositionsForUnmaterializedSpecializedLines(params: {
  existing: readonly PlanActionDisposition[];
  heads: readonly TurnPlanningHeadCandidate[];
  agendaSlices: Array<{
    projectId: string;
    slice: CorpAgendaTurnPlanningSlice;
  }>;
  defenseSlice: CorpDefenseTurnPlanningSlice | undefined;
  domain: CorpPlanDomain | undefined;
  candidates: readonly ActionSemanticCandidate[];
}): PlanActionDisposition[] {
  const dispositions = params.existing.map((entry) => structuredClone(entry));
  const classifiedActionIds = new Set([
    ...dispositions.map((entry) => entry.actionId),
    ...params.heads.map((head) => head.currentBinding.actionId),
  ]);
  const specializedLines = [
    ...params.agendaSlices.flatMap(({ slice }) => slice.lines),
    ...(params.defenseSlice?.lines ?? []),
  ].sort(
    (left, right) =>
      left.currentActionId.localeCompare(right.currentActionId) ||
      left.lineId.localeCompare(right.lineId),
  );
  for (const line of specializedLines) {
    if (classifiedActionIds.has(line.currentActionId)) continue;
    const ownerModuleId = line.nodes[0]?.ownerModuleId;
    if (!ownerModuleId) continue;
    dispositions.push({
      actionId: line.currentActionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId,
      evidenceCode: "turn_planning_specialized_line_provider_not_executable",
    });
    classifiedActionIds.add(line.currentActionId);
  }
  if (!params.domain) return dispositions;
  const addClaim = (
    actionId: string,
    ownerModuleId: PlanModuleId,
    evidenceCode: string,
  ): void => {
    if (!actionId || classifiedActionIds.has(actionId)) return;
    dispositions.push({
      actionId,
      disposition: "explicitly_nonproductive",
      ownerModuleId,
      evidenceCode: `turn_planning_domain_claim_provider_not_executable:${evidenceCode}`,
    });
    classifiedActionIds.add(actionId);
  };
  for (const signal of params.domain.scoreProjects) {
    for (const actionId of signal.actionIds ?? []) {
      addClaim(actionId, "corp.score_agenda", signal.evidenceCode);
    }
  }
  for (const signal of params.domain.defenseNeeds) {
    const actionIds =
      signal.kind === "generic" ? (signal.actionIds ?? []) : [signal.actionId];
    for (const actionId of actionIds) {
      addClaim(actionId, "corp.defend_servers", signal.evidenceCode);
    }
  }
  for (const signal of params.domain.economyNeeds) {
    for (const actionId of signal.actionIds) {
      addClaim(actionId, "corp.economy", signal.evidenceCode);
    }
  }
  for (const signal of params.domain.punishCampaigns) {
    for (const option of [signal, ...(signal.executionAlternatives ?? [])]) {
      if (option.routeContract?.currentHeadActionId) {
        const action = option.routeContract.currentHeadActionId;
        addClaim(action, "corp.punish_campaign", option.evidenceCode);
        addClaim(action, "corp.execute_punish_sequence", option.evidenceCode);
      } else {
        for (const actionId of option.actionIds ?? [])
          addClaim(actionId, "corp.punish_campaign", option.evidenceCode);
      }
    }
  }
  for (const signal of params.domain.ambushes) {
    for (const actionId of signal.actionIds) {
      addClaim(actionId, "corp.ambush_and_bluff", signal.evidenceCode);
    }
  }
  for (const signal of params.domain.handManagement) {
    for (const actionId of signal.actionIds) {
      addClaim(
        actionId,
        "corp.hand_and_agenda_management",
        signal.evidenceCode,
      );
    }
  }
  return dispositions;
}

function includeSpecializedCurrentRoutes(params: {
  routes: readonly PlanSchedulerPlanningRouteCandidate[];
  candidates: readonly ActionSemanticCandidate[];
  agendaSlices: Array<{
    projectId: string;
    slice: CorpAgendaTurnPlanningSlice;
  }>;
  defenseSlice: CorpDefenseTurnPlanningSlice | undefined;
}): PlanSchedulerPlanningRouteCandidate[] {
  const routes = params.routes.map((route) => structuredClone(route));
  const addRoute = (
    actionId: string,
    moduleId: PlanModuleId,
    projectId?: string,
    exactPlanInstanceId?: string,
    defenseLine?: CorpDefenseTurnPlanningLine,
  ): void => {
    if (
      routes.some(
        (route) =>
          route.instance.moduleId === moduleId &&
          route.candidate.actionId === actionId &&
          (projectId === undefined || route.instance.dedupeKey === projectId) &&
          (exactPlanInstanceId === undefined ||
            route.instance.instanceId === exactPlanInstanceId) &&
          (defenseLine === undefined ||
            corpDefensePlanningLineMatchesRoute(defenseLine, route)),
      )
    ) {
      return;
    }
    const candidate = params.candidates.find(
      (entry) => entry.actionId === actionId,
    );
    const base = params.routes.find(
      (route) =>
        route.instance.moduleId === moduleId &&
        (projectId === undefined || route.instance.dedupeKey === projectId) &&
        (exactPlanInstanceId === undefined ||
          route.instance.instanceId === exactPlanInstanceId) &&
        (defenseLine === undefined ||
          corpDefensePlanningLineMatchesRoute(defenseLine, route)),
    );
    if (!candidate || !base) return;
    routes.push({
      ...structuredClone(base),
      candidate: structuredClone(candidate),
    });
  };

  for (const { projectId, slice } of params.agendaSlices) {
    for (const line of slice.lines) {
      const ownerModuleId = line.nodes[0]?.ownerModuleId;
      if (line.currentActionId && ownerModuleId === "corp.score_agenda") {
        addRoute(line.currentActionId, ownerModuleId, projectId);
      } else if (
        line.currentActionId &&
        (ownerModuleId === "corp.economy" ||
          ownerModuleId === "corp.defend_servers") &&
        line.providerPlanInstanceId &&
        params.routes.some(
          (route) =>
            route.instance.instanceId === line.providerPlanInstanceId &&
            route.instance.parentNeedId === line.parentNeedId &&
            route.instance.parentInstanceId ===
              planInstanceIdForProposal({
                moduleId: "corp.score_agenda",
                dedupeKey: projectId,
              }),
        )
      ) {
        addRoute(
          line.currentActionId,
          ownerModuleId,
          undefined,
          line.providerPlanInstanceId,
        );
      }
    }
  }
  for (const line of params.defenseSlice?.lines ?? []) {
    const currentNode = line.nodes[0];
    const ownerModuleId = currentNode?.ownerModuleId;
    if (
      currentNode &&
      line.currentActionId &&
      (ownerModuleId === "corp.defend_servers" ||
        ownerModuleId === "corp.economy")
    ) {
      addRoute(
        line.currentActionId,
        ownerModuleId,
        undefined,
        currentNode.planInstanceId,
        line,
      );
    }
  }

  return routes.sort(
    (left, right) =>
      comparePlanIdentities(left.instance, right.instance) ||
      left.candidate.actionId.localeCompare(right.candidate.actionId),
  );
}

function headsForRoute(params: {
  headLines?: Map<string, string>;
  semanticActionSetFingerprint: string;
  economyNeeds: readonly CorpEconomyNeedSignal[];
  input: AiDecisionInput;
  stateIdentity: PlanningStateIdentity;
  route: PlanSchedulerPlanningRouteCandidate;
  portfolio: Extract<PlanSchedulerResult, { lane: "plan" }>["portfolio"];
  agendaSlices: Array<{
    projectId: string;
    slice: CorpAgendaTurnPlanningSlice;
  }>;
  defenseSlice: CorpDefenseTurnPlanningSlice | undefined;
  selectedChoicesForDecision: (
    input: AiDecisionInput,
    action: LegalAction,
    currentPortfolio?: ResidentPlanPortfolio,
  ) => AiDecision["selectedChoices"] | undefined;
}): TurnPlanningHeadCandidate[] {
  const action = params.input.legalActions.find(
    (candidate) => candidate.actionId === params.route.candidate.actionId,
  );
  const moduleCoverage = corpTurnPlanningModuleCoverage(
    params.route.instance.moduleId,
  );
  if (!action || !moduleCoverage) return [];
  // A funded future campaign is not a current direct Score head. Respect
  // the agenda producer's published prerequisite before generic expansion.
  if (
    params.route.instance.moduleId === "corp.score_agenda" &&
    params.agendaSlices.some(
      ({ projectId, slice }) =>
        projectId === params.route.instance.dedupeKey &&
        slice.currentHeadPrerequisiteDisposition === "awaits_published_funding",
    )
  )
    return [];
  const selectedChoices =
    planBoundCorpDefenseChoices(params.route, action, params.input) ??
    params.selectedChoicesForDecision(params.input, action, params.portfolio);
  const invocations = currentTurnPlanningInvocationVariants({
    stateIdentity: params.stateIdentity,
    action,
    candidate: params.route.candidate,
    selectedChoices,
  });
  const specialized = specializedVariants(
    params.route,
    params.agendaSlices,
    params.defenseSlice,
    params.input,
  );
  const economySignal =
    params.route.instance.moduleId === "corp.economy"
      ? params.economyNeeds.find(
          (signal) => signal.needId === params.route.instance.dedupeKey,
        )
      : undefined;
  const bankQuote = economySignal
    ? corpHostedBankTurnPlanningQuote({
        input: params.input,
        stateIdentity: params.stateIdentity,
        signal: economySignal,
        actionId: action.actionId,
        planInstanceId: params.route.instance.instanceId,
      })
    : undefined;
  // A single provider can offer several independent payoffs. Using its
  // shared need as the milestone would let scalar value erase a different
  // outcome (money vs. hardware, or another X) in the Pareto comparison.
  const execution =
    params.route.instance.moduleId === "corp.execute_punish_sequence"
      ? (params.route.instance.moduleState as PunishState).signal
      : undefined;
  const milestone = execution?.executionAlternatives
    ? punishExecutionForAction(
        execution,
        action.actionId,
        params.input.playerView.stateVersion,
      )!.routeContract!.routeId
    : params.route.step.capability.capabilityId;
  const variants =
    specialized.length > 0
      ? specialized.flatMap((variant) =>
          invocations
            .filter((invocation) =>
              invocationContainsRequiredTargets(
                invocation,
                variant.requiredTargetIds ?? [],
              ),
            )
            .map((invocation) => ({
              ...variant,
              invocation,
              variantKey: `${variant.variantKey}:${invocation.invocationKey}`,
            })),
        )
      : invocations.map(
          (invocation): HeadVariant => ({
            invocation,
            nextMilestoneId: milestone,
            instanceHorizon: "current_turn",
            evaluationValues: genericEvaluationValues(
              params.route,
              economySignal,
              params.input,
            ),
            valueClaims: [],
            evidenceCodes: [
              "current_plan_module_head",
              "shadow_single_step_projection",
              ...(params.route.continuation
                ? ["semantic_continuation_requires_real_state"]
                : ["future_projection_not_supported"]),
            ],
            variantKey: invocation.invocationKey,
          }),
        );
  const rootPlanInstanceId = findRootPlanInstanceId(
    params.route.instance.instanceId,
    params.portfolio,
  );
  const rootPlanModuleId =
    params.portfolio.instances.find(
      (instance) => instance.instanceId === rootPlanInstanceId,
    )?.moduleId ?? params.route.instance.moduleId;
  return variants.map((baseVariant) => {
    const variant: HeadVariant = bankQuote
      ? {
          ...baseVariant,
          ...bankQuote,
          instanceHorizon: "multi_turn",
          nextMilestoneId: bankQuote.campaignQuote.nextMilestoneId,
          evidenceCodes: [
            ...baseVariant.evidenceCodes,
            ...bankQuote.evidenceCodes,
          ],
        }
      : baseVariant;
    const stepFingerprint = turnPlanningFingerprint("planning-head-step", {
      moduleId: params.route.instance.moduleId,
      planInstanceId: params.route.instance.instanceId,
      rootPlanInstanceId,
      step: params.route.step,
      invocationKey: variant.invocation.invocationKey,
      nextMilestoneId: variant.nextMilestoneId,
    });
    const candidateId = turnPlanningFingerprint("planning-head", {
      sideSafePlanningFingerprint:
        params.stateIdentity.sideSafePlanningFingerprint,
      rootPlanInstanceId,
      planInstanceId: params.route.instance.instanceId,
      stepFingerprint,
      variantKey: variant.variantKey,
    });
    if (variant.agendaLineId)
      params.headLines?.set(candidateId, variant.agendaLineId);
    return {
      candidateId,
      side: "corp",
      moduleId: params.route.instance.moduleId,
      rootPlanInstanceId,
      rootPlanModuleId,
      ...(variant.currentObservationQuote
        ? { currentObservationQuote: true as const }
        : {}),
      ...(rootPlanModuleId === "corp.score_agenda" &&
      !(
        params.portfolio.instances.find(
          (instance) => instance.instanceId === rootPlanInstanceId,
        )!.moduleState as ScoreState
      ).signal.safekeeping
        ? {
            scoreWindow: (
              params.portfolio.instances.find(
                (instance) => instance.instanceId === rootPlanInstanceId,
              )!.moduleState as ScoreState
            ).signal.sameTurnCloseout
              ? ("same_turn_closeout" as const)
              : ("after_runner_response" as const),
            ...((
              params.portfolio.instances.find(
                (instance) => instance.instanceId === rootPlanInstanceId,
              )!.moduleState as ScoreState
            ).signal.deferredAdvanceBudget !== undefined
              ? { ownsCurrentTurnScoreBudget: true as const }
              : {}),
          }
        : {}),
      rootPlanDedupeKey: params.portfolio.instances.find(
        (instance) => instance.instanceId === rootPlanInstanceId,
      )!.dedupeKey,
      executorPlanInstanceId: params.route.instance.instanceId,
      ...(params.route.instance.parentInstanceId
        ? {
            executorParentPlanInstanceId:
              params.route.instance.parentInstanceId,
          }
        : {}),
      ...(params.route.instance.parentNeedId
        ? { executorParentNeedId: params.route.instance.parentNeedId }
        : {}),
      nextMilestoneId: variant.nextMilestoneId,
      stepFingerprint,
      horizonCapability: moduleCoverage.horizonCapability,
      instanceHorizon: variant.instanceHorizon,
      priorityClass:
        variant.priorityClass ??
        params.route.assessment.priorityValidation.effectiveClass,
      invocation: variant.invocation,
      currentBinding: {
        actionId: action.actionId,
        stateVersion: params.stateIdentity.stateVersion,
        semanticActionSetFingerprint: params.semanticActionSetFingerprint,
        invocationKey: variant.invocation.invocationKey,
      },
      executableWitness: {
        stateVersion: params.stateIdentity.stateVersion,
        sideSafePlanningFingerprint:
          params.stateIdentity.sideSafePlanningFingerprint,
        semanticActionSetFingerprint: params.semanticActionSetFingerprint,
        stepFingerprint,
        invocationKey: variant.invocation.invocationKey,
        quoteIds: variant.campaignQuote ? [variant.campaignQuote.quoteId] : [],
        safetyPolicyVersion: "corp-turn-planner-shadow-v1",
        allRouteDefiningChoicesBound: true,
      },
      ...(variant.campaignQuote
        ? { campaignQuote: structuredClone(variant.campaignQuote) }
        : {}),
      evaluationValues: { ...variant.evaluationValues },
      valueClaims: structuredClone(variant.valueClaims),
      evidenceCodes: [
        ...variant.evidenceCodes,
        `plan_instance:${params.route.instance.instanceId}`,
        `root_plan_instance:${rootPlanInstanceId}`,
      ],
    };
  });
}

function specializedVariants(
  route: PlanSchedulerPlanningRouteCandidate,
  agendaSlices: Array<{
    projectId: string;
    slice: CorpAgendaTurnPlanningSlice;
  }>,
  defenseSlice: CorpDefenseTurnPlanningSlice | undefined,
  input: AiDecisionInput,
): Omit<HeadVariant, "invocation">[] {
  if (route.instance.moduleId === "corp.score_agenda") {
    const slice = agendaSlices.find(
      (entry) => entry.projectId === route.instance.dedupeKey,
    )?.slice;
    return (
      slice?.lines
        .filter(
          (line) =>
            specializedPlanningLineMatchesRoute({
              routeActionId: route.candidate.actionId,
              routeModuleId: route.instance.moduleId,
              routePlanInstanceId: route.instance.instanceId,
              routeDedupeKey: route.instance.dedupeKey,
              lineActionId: line.currentActionId,
              lineOwnerModuleId: line.nodes[0]?.ownerModuleId,
              linePlanInstanceId: undefined,
              projectId: route.instance.dedupeKey,
            }) &&
            // An admitted line keeps its exact risk quote even when another
            // family is preferred; otherwise it returns as a generic head.
            // Only Engine-authorized opening randomization commits a family.
            (slice.randomizationEligibility === undefined ||
              slice.selectedFamily === undefined ||
              line.family === slice.selectedFamily),
        )
        .map((line) => agendaVariant(line, route)) ?? []
    );
  }
  if (
    route.instance.moduleId === "corp.defend_servers" ||
    route.instance.moduleId === "corp.economy"
  ) {
    const agendaSupportLines = agendaSlices.flatMap(({ projectId, slice }) =>
      slice.lines.filter(
        (line) =>
          line.providerPlanInstanceId === route.instance.instanceId &&
          line.parentNeedId === route.instance.parentNeedId &&
          route.instance.parentInstanceId ===
            planInstanceIdForProposal({
              moduleId: "corp.score_agenda",
              dedupeKey: projectId,
            }) &&
          specializedPlanningLineMatchesRoute({
            routeActionId: route.candidate.actionId,
            routeModuleId: route.instance.moduleId,
            routePlanInstanceId: route.instance.instanceId,
            routeDedupeKey: route.instance.dedupeKey,
            lineActionId: line.currentActionId,
            lineOwnerModuleId: line.nodes[0]?.ownerModuleId,
            linePlanInstanceId: line.providerPlanInstanceId,
          }),
      ),
    );
    const comparedScoreParent = agendaSlices.find(
      ({ projectId, slice }) =>
        route.instance.parentInstanceId ===
          planInstanceIdForProposal({
            moduleId: "corp.score_agenda",
            dedupeKey: projectId,
          }) && slice.lines.some((line) => line.windowRisk !== undefined),
    );
    let preparationRisk: CorpAgendaWindowRisk | undefined;
    if (
      comparedScoreParent &&
      input.playerView.timingPoint === "corp_action.main"
    ) {
      const action = input.legalActions.find(
        (item) => item.actionId === route.candidate.actionId,
      )!;
      const projection = readCorpActionRiskProjection(input, action);
      preparationRisk =
        projection.complete && projection.runnerWindow.complete
          ? assessCorpAgendaWindowRisk({
              ...input,
              playerView: {
                ...projection.runnerWindow.projectedView,
                legalActions: [],
                publicEvents: [],
              },
              legalActions: [],
            })
          : {
              knowledge: "unknown",
              stateVersion: input.playerView.stateVersion,
              reason: !projection.complete
                ? projection.reason
                : projection.runnerWindow.complete === false
                  ? projection.runnerWindow.reason
                  : "runner_window_unknown",
            };
    }
    const defenseLines =
      defenseSlice?.lines
        .filter(
          (line) =>
            corpDefensePlanningLineMatchesRoute(line, route) &&
            specializedPlanningLineMatchesRoute({
              routeActionId: route.candidate.actionId,
              routeModuleId: route.instance.moduleId,
              routePlanInstanceId: route.instance.instanceId,
              routeDedupeKey: route.instance.dedupeKey,
              lineActionId: line.currentActionId,
              lineOwnerModuleId: line.nodes[0]?.ownerModuleId,
              linePlanInstanceId: line.nodes[0]?.planInstanceId,
            }),
        )
        .map((line) => defenseVariant(line, route, preparationRisk)) ?? [];
    return [
      ...agendaSupportLines.map((line) => agendaVariant(line, route)),
      ...defenseLines,
    ];
  }
  return [];
}

/** Domain defense lines may only specialize the authority actually admitted by their owner. */
export function corpDefensePlanningLineMatchesRoute(
  line: Pick<CorpDefenseTurnPlanningLine, "targetServerId" | "supportBinding">,
  route: Pick<PlanSchedulerPlanningRouteCandidate, "instance" | "step">,
): boolean {
  const parent = line.supportBinding;
  if (
    parent?.parentPlanInstanceId !== route.instance.parentInstanceId ||
    parent?.parentNeedId !== route.instance.parentNeedId
  )
    return false;
  if (
    route.step.target?.kind === "server" &&
    route.step.target.id !== line.targetServerId
  )
    return false;
  return true;
}

export function specializedPlanningLineMatchesRoute(params: {
  routeActionId: string;
  routeModuleId: PlanModuleId;
  routePlanInstanceId: string;
  routeDedupeKey: string;
  lineActionId: string;
  lineOwnerModuleId: PlanModuleId | undefined;
  linePlanInstanceId: string | undefined;
  projectId?: string;
}): boolean {
  if (
    params.routeActionId !== params.lineActionId ||
    params.routeModuleId !== params.lineOwnerModuleId
  ) {
    return false;
  }
  if (params.routeModuleId === "corp.score_agenda") {
    return params.projectId === params.routeDedupeKey;
  }
  if (
    params.routeModuleId === "corp.defend_servers" ||
    params.routeModuleId === "corp.economy"
  ) {
    return params.linePlanInstanceId === params.routePlanInstanceId;
  }
  return false;
}

function agendaVariant(
  line: CorpAgendaTurnPlanningLine,
  route: PlanSchedulerPlanningRouteCandidate,
): Omit<HeadVariant, "invocation"> {
  return {
    agendaLineId: line.lineId,
    ...(line.windowRisk ? { currentObservationQuote: true as const } : {}),
    nextMilestoneId: line.campaignQuote.nextMilestoneId,
    instanceHorizon: "multi_turn",
    campaignQuote: structuredClone(line.campaignQuote),
    evaluationValues: {
      agenda_progress:
        line.evaluation.agendaProgress === 0
          ? 0
          : boundedUtility(line.evaluation.agendaProgress),
      defense: line.evaluation.defense,
      economy:
        line.family === "fund_setup" && line.evaluation.agendaProgress === 0
          ? boundedUtility(line.evaluation.economy + route.stepValue)
          : line.evaluation.economy,
      continuity: line.evaluation.continuity,
      risk: line.evaluation.risk,
    },
    valueClaims: structuredClone(line.valueClaims),
    evidenceCodes: [
      ...line.evidenceCodes,
      `agenda_line_family:${line.family}`,
      "domain_projected_campaign_quote",
    ],
    variantKey: line.lineId,
  };
}

function defenseVariant(
  line: CorpDefenseTurnPlanningLine,
  route: PlanSchedulerPlanningRouteCandidate,
  preparationRisk?: CorpAgendaWindowRisk,
): Omit<HeadVariant, "invocation"> {
  const currentNode = line.nodes[0];
  return {
    ...(preparationRisk ? { currentObservationQuote: true as const } : {}),
    ...(currentNode?.invocation.semanticActionType === "install.card"
      ? { requiredTargetIds: [line.targetServerId] }
      : {}),
    nextMilestoneId: line.campaignQuote.nextMilestoneId,
    instanceHorizon: "multi_turn",
    campaignQuote: structuredClone(line.campaignQuote),
    evaluationValues: {
      defense: preparationRisk
        ? boundedUtility(route.stepValue)
        : boundedUtility(line.defenseValue + route.stepValue),
      economy: line.economyValue,
      flexibility: line.bluffValue,
      risk: preparationRisk
        ? scoreAgendaWindowRiskCost(preparationRisk)
        : line.fundingGapAfter,
    },
    valueClaims: structuredClone(
      preparationRisk
        ? [
            ...line.valueClaims.filter(
              (claim) => claim.evaluationDimensionId !== "defense",
            ),
            {
              claimId: `${line.lineId}:access-exposure`,
              campaignId: line.campaignQuote.campaignId,
              ownerModuleId: "corp.defend_servers" as const,
              objectiveKey: "next_runner_turn_access_exposure",
              componentKey: "joint_agenda_access_exposure",
              evaluationDimensionId: "risk",
              aggregationMode: "exclusive" as const,
              contributionKind: "exposure_cost" as const,
              beforeQuoteId: turnPlanningFingerprint(
                "corp-window-risk-before",
                {
                  actionId: route.candidate.actionId,
                  stateVersion: route.candidate.stateVersion,
                },
              ),
              afterQuoteId: line.campaignQuote.quoteId,
              amount: scoreAgendaWindowRiskCost(preparationRisk),
              dependencyKeys: [],
              conflictKeys: ["next_runner_turn_access_exposure"],
              status: "quoted" as const,
            },
          ]
        : line.valueClaims,
    ),
    evidenceCodes: [
      ...line.evidenceCodes,
      `defense_line_disposition:${line.disposition}`,
      ...(preparationRisk
        ? [
            `agenda_preparation_window:${preparationRisk.knowledge}`,
            preparationRisk.knowledge === "unknown"
              ? `agenda_preparation_unknown:${preparationRisk.reason}`
              : `agenda_preparation_point_exposure:${preparationRisk.conditionalPointExposure}`,
          ]
        : []),
      "domain_projected_campaign_quote",
    ],
    variantKey: line.lineId,
    ...(line.priorityClass ? { priorityClass: line.priorityClass } : {}),
  };
}

function invocationContainsRequiredTargets(
  invocation: CanonicalLegalActionInvocation,
  requiredTargetIds: readonly string[],
): boolean {
  if (requiredTargetIds.length === 0) return true;
  const boundTargetIds = new Set(
    invocation.boundTargets.flatMap((slot) =>
      slot.values.map((value) => value.id),
    ),
  );
  return requiredTargetIds.every((targetId) => boundTargetIds.has(targetId));
}

function genericEvaluationValues(
  route: PlanSchedulerPlanningRouteCandidate,
  economy: CorpEconomyNeedSignal | undefined,
  input: AiDecisionInput,
): Record<string, number> {
  // Technical route rank is not a second payment. The actual liquid receipt
  // contributes once even if two actions serve the same funding need.
  // Spare capacity has no funding target. Keep Economy's residual ranking
  // so a prefix of optional clicks cannot inflate a later plan's value.
  if (
    (economy?.kind === "parent_funding" ||
      economy?.kind === "reserve" ||
      (economy?.kind === "develop_liquidity" && !economy.residualCapacityOnly)) &&
    route.candidate.economyProjection?.kind === "immediate_liquid" &&
    route.candidate.economyProjection.creditRestriction === "general" &&
    route.candidate.economyProjection.timing === "immediate"
  ) {
    return {
      economy: boundedUtility(
        immediateCorpLiquidCreditGain(
          route.candidate,
          input.playerView.own.corpCreditGainDebt,
        ) * 10,
      ),
    };
  }
  if (
    economy?.kind === "parent_funding" &&
    (economy.restrictedCreditPreparations?.some(
      (p) => p.actionId === route.candidate.actionId,
    ) ||
      economy.restrictedCreditFunding?.some(
        (p) => p.request.payoutActionId === route.candidate.actionId,
      ))
  )
    return { economy: boundedUtility(route.stepValue) };
  // Generic root placement ranks establish the module order; without an
  // independent measured effect they do not establish strategic value.
  if (
    route.instance.moduleId === "corp.defend_servers" &&
    input.legalActions.some(
      (a) =>
        a.actionId === route.candidate.actionId &&
        a.type === "install_card" &&
        a.payload?.placement === "root" &&
        input.playerView.own.gripOrHq.some(
          (c) => c.instanceId === a.source && c.known && c.type === "upgrade",
        ),
    ) &&
    (route.instance.moduleState as DefenseState).signals.some(
      (signal) =>
        signal.kind === "generic" &&
        signal.phase === "install_defense_support" &&
        signal.actionIds?.includes(route.candidate.actionId),
    )
  )
    return {};
  const ownerKind = corpTurnPlanningModuleCoverage(
    route.instance.moduleId,
  )?.ownerKind;
  const dimension = {
    agenda: "agenda_progress",
    remote: "agenda_progress",
    defense: "defense",
    economy: "economy",
    virus: "defense",
    punish: "terminal_outcome",
    ambush: "terminal_outcome",
    hand: "hand_quality",
    turn_completion: "flexibility",
    maestro_action: "flexibility",
  }[ownerKind ?? "turn_completion"];
  return {
    [dimension]: boundedUtility(
      (route.instance.moduleId === "corp.execute_punish_sequence"
        ? route.stepValue
        : route.assessment.withinClassValue) + route.stepValue,
    ),
  };
}

function boundedUtility(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-10_000, Math.min(10_000, Math.round(value)));
}

export function currentTurnPlanningInvocationVariants(params: {
  stateIdentity: PlanningStateIdentity;
  action: LegalAction;
  candidate: ActionSemanticCandidate;
  selectedChoices: AiDecision["selectedChoices"] | undefined;
  allowEngineOnlyTargetRequirements?: boolean;
}): CanonicalLegalActionInvocation[] {
  const targetVariants =
    params.action.side === "runner" &&
    params.action.type === "break_subroutine" &&
    params.action.subroutineIndexes !== undefined
      ? currentGroupedRunnerBreakTargets(params.action, params.candidate)
      : targetBindingVariants(
          params.action,
          params.candidate,
          params.allowEngineOnlyTargetRequirements === true,
        );
  const boundChoices = bindTurnPlanChoices(
    params.action,
    params.selectedChoices,
  );
  if (targetVariants.length === 0 || boundChoices === undefined) return [];
  return targetVariants.map((boundTargets) =>
    buildCanonicalLegalActionInvocation({
      stateIdentity: params.stateIdentity,
      semanticActionType: params.candidate.semanticActionType,
      ...(params.candidate.sourceCardInstanceId
        ? { sourceCardInstanceId: params.candidate.sourceCardInstanceId }
        : {}),
      ...(typeof params.candidate.abilityId === "number" &&
      params.candidate.abilityBindingMethod === "canonical_capability_id"
        ? {
            sourceAbilityBinding: {
              kind: "card_spec_capability_key" as const,
              sourceAbilityId: params.candidate.abilityId,
            },
          }
        : {}),
      boundTargets,
      boundChoices,
    }),
  );
}

/**
 * A native grouped break names one source ICE and binds all listed
 * subroutines in the same command. They are not independent target choices.
 */
function currentGroupedRunnerBreakTargets(
  action: LegalAction,
  candidate: ActionSemanticCandidate,
): CanonicalLegalActionInvocation["boundTargets"][] {
  const iceId = action.payload?.iceId;
  const indexes = action.subroutineIndexes;
  if (
    typeof iceId !== "string" ||
    !iceId ||
    !Array.isArray(indexes) ||
    !indexes.length ||
    indexes.some((index) => !Number.isSafeInteger(index) || index < 0) ||
    new Set(indexes).size !== indexes.length ||
    action.payload?.subroutineIndex !== undefined ||
    action.actionId !== candidate.actionId ||
    action.expiresAtStateVersion !== candidate.stateVersion ||
    candidate.semanticActionType !== "breaker.break_subroutine" ||
    candidate.actorSide !== "runner" ||
    candidate.sourceCardInstanceId !== action.source ||
    action.source !== action.payload?.breakerId ||
    action.targetRequirements.length !== 2 ||
    action.targetRequirements.some((requirement) => requirement.visibility === "engine_only")
  ) return [];
  const encountered = action.targetRequirements.find(
    (requirement) => requirement.kind === "card" && requirement.id === "encounteredIce",
  );
  const target = action.targetRequirements.find(
    (requirement) => requirement.kind === "subroutine" && requirement.sourceIceRef === iceId,
  );
  if (!encountered || !target ||
    (encountered.targetCardRef !== undefined && encountered.targetCardRef !== iceId))
    return [];

  const ids = indexes.map((index) => `${iceId}:subroutine:${index}`);
  const selected = candidate.targetContext?.selectedTargets ?? [];
  if (
    selected.length !== ids.length ||
    !ids.every((id) =>
      selected.some((s) => s.targetKind === "subroutine" && s.targetId === id),
    )
  ) return [];
  return [[
    { slotId: encountered.id, ordering: "single", values: [{ kind: "card", id: iceId }] },
    {
      slotId: target.id,
      ordering: "unordered",
      values: ids.map((id) => ({ kind: "capability", id })),
    },
  ]];
}


function targetBindingVariants(
  action: LegalAction,
  candidate: ActionSemanticCandidate,
  allowEngineOnlyTargetRequirements = false,
): CanonicalLegalActionInvocation["boundTargets"][] {
  if (action.targetRequirements.length === 0) {
    const payload = action.payload;
    // These native offers already bind one physical target in the payload.
    // The target still defines the invocation, including its continuation.
    const sale = action.corpIceSaleQuote;
    if (
      sale?.stage === "sell" &&
      (!sale.complete ||
        sale.actionId !== action.actionId ||
        sale.stateVersion !== action.expiresAtStateVersion ||
        sale.choices[0]?.ice !== payload?.targetCardId)
    )
      return [];
    if (
      sale?.stage === "sell" ||
      (action.side === "runner" &&
        action.type === "play_event" &&
        typeof payload?.runnerHackStrengthCounterPlacement === "number" &&
        payload.runnerHackStrengthCounterPlacement > 0)
    ) {
      const target = payload?.targetCardId;
      return typeof target === "string" && target.length > 0
        ? [
            [
              {
                slotId: "targetCard",
                values: [{ kind: "card", id: target }],
                ordering: "single",
              },
            ],
          ]
        : [];
    }
    const resolvedServerId = boundActionServer(action);
    return typeof resolvedServerId === "string" && resolvedServerId.length > 0
      ? [
          [
            {
              slotId: "server",
              values: [{ kind: "server", id: resolvedServerId }],
              ordering: "single",
            },
          ],
        ]
      : [[]];
  }
  if (
    !allowEngineOnlyTargetRequirements &&
    action.targetRequirements.some(
      (requirement) => requirement.visibility === "engine_only",
    )
  ) {
    return [];
  }
  let variants: CanonicalLegalActionInvocation["boundTargets"][] = [[]];
  for (const requirement of action.targetRequirements) {
    const targets = targetsForRequirement(action, candidate, requirement);
    if (targets.length === 0) return [];
    variants = variants.flatMap((current) =>
      targets.map((target) => [
        ...current,
        {
          slotId: requirement.id,
          values: [target],
          ordering: "single" as const,
        },
      ]),
    );
    if (variants.length > 16) return [];
  }
  return variants;
}

function targetsForRequirement(
  action: LegalAction,
  candidate: ActionSemanticCandidate,
  requirement: TargetRequirement,
): PlanTargetRef[] {
  // An explicit Engine-bound target is this slot's identity, not a candidate pool.
  if (requirement.kind === "card" && requirement.targetCardRef !== undefined)
    return [{ kind: "card", id: requirement.targetCardRef }];
  const selected = (candidate.targetContext?.selectedTargets ?? []).filter(
    (target) => targetMatchesRequirement(target, requirement),
  );
  const available = (candidate.targetContext?.availableTargets ?? []).filter(
    (target) => targetMatchesRequirement(target, requirement),
  );
  const payload = payloadTargetForRequirement(action, requirement);
  const ids =
    selected.length > 0
      ? selected.map((target) => target.targetId)
      : payload
        ? [payload]
        : available.length > 0
          ? available.map((target) => target.targetId)
          : requirement.kind === "server"
            ? [...(requirement.allowedServers ?? [])]
            : requirement.kind === "side"
              ? [...(requirement.allowedSides ?? [])]
              : [];
  return [...new Set(ids)].sort().map((id) => targetRef(requirement.kind, id));
}

function targetMatchesRequirement(
  target: LegalTarget | LegalTargetSummary,
  requirement: TargetRequirement,
): boolean {
  if (requirement.kind === "server") return target.targetKind === "server";
  if (requirement.kind === "subroutine")
    return target.targetKind === "subroutine";
  if (requirement.kind === "side")
    return target.targetId === "corp" || target.targetId === "runner";
  return target.targetKind !== "server" && target.targetKind !== "choice";
}

function payloadTargetForRequirement(
  action: LegalAction,
  requirement: TargetRequirement,
): string | undefined {
  const payload = action.payload ?? {};
  const value =
    requirement.kind === "server"
      ? payload.serverId
      : requirement.kind === "subroutine"
        ? (payload.subroutineId ?? payload.iceId)
        : requirement.kind === "side"
          ? (payload.side ?? payload.targetSide)
          : (payload.cardId ??
            payload.targetCardId ??
            payload.iceId ??
            payload.resourceId);
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function targetRef(kind: TargetRequirement["kind"], id: string): PlanTargetRef {
  return {
    kind:
      kind === "server"
        ? "server"
        : kind === "subroutine"
          ? "capability"
          : kind === "side"
            ? "player"
            : "card",
    id,
  };
}

function creditObligationAfterHead(
  input: AiDecisionInput,
  head: TurnPlanningHeadCandidate,
  candidate: ActionSemanticCandidate,
  domain: CorpPlanDomain | undefined,
  projection: ReturnType<typeof boundCurrentStepProjection>,
  restrictedSpent: number,
): { minimum: number; general?: number } | undefined {
  // The actual close settles the deadline itself. Preserve the reserve on the
  // actions leading up to it, then use the exact payment from the Engine quote.
  if (
    head.moduleId === "corp.complete_turn" &&
    candidate.semanticActionType === "turn_flow.end_turn"
  )
    return undefined;
  const due = currentCorpCreditObligation(input);
  // A suggested rez reserve is part of the strategic comparison. Only
  // an actual payment deadline constrains the neutral execution binding.
  if (head.moduleId === "corp.maestro_action" && due === undefined)
    return undefined;
  // Only a proven same-turn win preempts settlement. A priority or
  // a different removal on the same board is not a score proof.
  if (head.priorityClass === "P1") {
    const root = head.rootPlanModuleId ?? head.moduleId;
    if (root === "corp.score_agenda") return undefined;
    if (
      root === "corp.respond_to_virus_pressure" &&
      head.moduleId === root &&
      domain?.virusPressure.some(
        (signal) =>
          signal.pressureId === head.rootPlanDedupeKey &&
          signal.actionId === candidate.actionId &&
          signal.stateVersion === input.playerView.stateVersion &&
          signal.opensScore?.wins,
      )
    )
      return undefined;
  }
  let protection = corpAgendaSafekeepingCreditReserve(
    input,
    domain?.scoreProjects ?? [],
    head.priorityClass,
  );
  // Defense owns the comparison. Apply it once to every discretionary
  // plan head, irrespective of which module delegated this exact payment.
  const own = input.playerView.own;
  const cost = candidate.costProfile;
  if (
    input.playerView.timingPoint === "corp_action.main" &&
    !["P1", "P2", "P3"].includes(head.priorityClass) &&
    cost.costKnownStatus === "known" &&
    cost.clickCost !== undefined &&
    due === undefined
  ) {
    const debt = own.corpCreditGainDebt ?? 0;
    const delta = exactCreditDelta(candidate, projection, debt);
    if (delta + restrictedSpent < 0) {
      const install = candidate.actionType === "install_card";
      const serverId = install
        ? currentLegalActionsById(input).get(candidate.actionId)?.payload?.serverId
        : undefined;
      const loss = corpCentralRezShortfall(
        input,
        domain?.centralDefenseAllocation,
        {
          credits: own.credits + delta - (own.installRezOnlyCredits ?? 0) + restrictedSpent,
          clicks: head.ownsCurrentTurnScoreBudget ? 0 : own.clicks - cost.clickCost,
          corpCreditGainDebt: debt,
        },
        {
          kind: "discretionary_head",
          protectTax: serverId === "new_remote" ||
            input.playerView.servers.some(s => s.id === serverId && s.root.length === 0),
          ...(install || candidate.actionType === "play_operation"
            ? { leavingHqCardId: candidate.sourceCardInstanceId } : {}),
          ...(candidate.actionType === "rez_card"
            ? { paidIceInstanceId: candidate.sourceCardInstanceId } : {}),
        },
      );
      if (loss) {
        const repriced = head.moduleId === "corp.defend_servers" &&
          domain?.defenseNeeds.some(signal => signal.kind === "generic" &&
            signal.phase === "rez_response" && signal.rezWindowVerdict === "productive" &&
            signal.actionIds?.includes(candidate.actionId))
          ? corpPersistentRezTerminalReserveAfterAction(input, candidate, protection ?? 0)
          : undefined;
        protection = Math.max(protection ?? 0, repriced ?? own.credits + delta + loss.gap);
      }
    }
  }
  if (due === undefined) return protection === undefined ? undefined : { minimum: protection };
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const repays =
    action?.type === "trigger_ability" &&
    action.source === "game_rule" &&
    action.payload?.obligationDebtAbility === "remove_obligation" &&
    action.payload.obligationDebtCountBefore === due;
  const general = repays ? due - 1 : due;
  // Protect the two independently. If the payment is only partly funded,
  // spending an install-only credit cannot worsen that shortfall.
  return { minimum: protection ?? 0, general };
}

type CurrentHeadStep = {
  candidate: ActionSemanticCandidate;
  projection: ReturnType<typeof boundCurrentStepProjection>;
  requiredCredits: ReturnType<typeof creditObligationAfterHead>;
};

function offersForHeads(params: {
  input: AiDecisionInput;
  currentSteps: ReadonlyMap<TurnPlanningHeadCandidate, CurrentHeadStep>;
  centralOptions: ReadonlyMap<string, CentralInstallOption>;
  pendingCentralInstalls: ReadonlySet<string>;
  fundingOrders: ReadonlyMap<string, CorpFundingOrder>;
  pairedInstalls: ReadonlyMap<string, ResponseDeadline>;
  scoreProjects: readonly CorpScoreProjectSignal[];
  heads: readonly TurnPlanningHeadCandidate[];
  urgentPriorityClass: string | undefined;
  urgentExactScoreRootAvailable: boolean;
  mandatoryDrawPurgeCandidateId?: string;
  preferredRootCandidateIds: ReadonlySet<string>;
  moduleSelectedActionId: string;
  moduleSelectedPlanInstanceId: string;
}): TurnRemainderSearchOffer[] {
  const candidateIdsByActionId = new Map<string, string[]>();
  for (const head of params.heads) {
    const actionId = head.currentBinding.actionId;
    candidateIdsByActionId.set(actionId, [
      ...(candidateIdsByActionId.get(actionId) ?? []),
      head.candidateId,
    ]);
  }
  const scoreProjectsById = new Map(
    params.scoreProjects.map((project) => [project.projectId, project]),
  );
  const urgentHeadIds = params.urgentPriorityClass
    ? params.heads
        .filter((head) => head.priorityClass === params.urgentPriorityClass)
        .map((head) => head.candidateId)
    : [];
  return params.heads.flatMap((head) => {
    const step = params.currentSteps.get(head);
    if (!step) return [];
    const { candidate, projection: currentStepProjection, requiredCredits: mandatoryCredits } = step;
    const paidExit = candidate.semanticActionType === "corp.defense.paid_fort_ice_strength";
    const action = paidExit
      ? params.input.legalActions.find((a) => a.actionId === candidate.actionId)
      : undefined;
    const turnExitCredits = action
      ? projectedNextRunnerWindow(params.input, action)?.own.credits
      : undefined;
    if (
      (paidExit && turnExitCredits === undefined) ||
      (head.currentObservationQuote && !currentStepProjection)
    )
      throw new PlanResolutionFailure("engine_quote_contract_failed", {
        side: "corp",
        stateVersion: params.input.playerView.stateVersion,
        timingPoint: params.input.playerView.timingPoint,
        legalActionTypes: [candidate.actionType],
        unresolvedActionIds: [candidate.actionId],
        owner: "rules_contract",
        removalCondition:
          "Certify the exact current payment and observation boundary of the native action.",
      });
    const scoreDevelopment = scoreDevelopmentForHead({
      input: params.input,
      head,
      candidate,
      project: head.rootPlanDedupeKey
        ? scoreProjectsById.get(head.rootPlanDedupeKey)
        : undefined,
      mandatoryCredits: mandatoryCredits &&
        Math.max(mandatoryCredits.minimum, mandatoryCredits.general ?? 0),
    });
    const dependencyVariants =
      params.urgentPriorityClass &&
      head.priorityClass !== params.urgentPriorityClass
        ? urgentHeadIds.map((candidateId) => [candidateId])
        : [[]];
    return dependencyVariants.map((dependencyCandidateIds) => {
      const priorityCoverage = corpPlanningHeadPriorityCoverage({
        urgentPriorityClass: params.urgentPriorityClass,
        urgentExactScoreRootAvailable: params.urgentExactScoreRootAvailable,
        head,
        ...(params.mandatoryDrawPurgeCandidateId !== undefined
          ? {
              ownsMandatoryDrawPurge:
                head.candidateId === params.mandatoryDrawPurgeCandidateId,
            }
          : {}),
      });
      const groupKey = params.fundingOrders.has(head.candidateId)
        ? undefined
        : commutativeGroupKey(candidate);
      const pendingCentralInstall =
        head.moduleId === "corp.defend_servers" &&
        params.pendingCentralInstalls.has(candidate.actionId);
      const order = params.fundingOrders.get(head.candidateId);
      const boundary = boundaryForCandidate(
        params.input,
        candidate,
        head,
        pendingCentralInstall,
        order,
      );
      const boundaryMustBeImmediate =
        boundary !== undefined &&
        head.moduleId === "corp.hand_and_agenda_management";
      const continuationScope = corpPlanningHeadContinuationScope(head);
      const central = params.centralOptions.get(head.candidateId);
      return {
        head,
        candidate,
        rootPreferenceRank: params.preferredRootCandidateIds.has(
          head.candidateId,
        )
          ? 1
          : 0,
        // Only break equal line values. The scheduler's provisional action
        // must not settle a strategic choice between two distinct targets.
        moduleCandidatePreferenceRank: central
          ? central.preferredFort
            ? central.preferredIce
              ? 2
              : 1
            : 0
          : head.currentBinding.actionId === params.moduleSelectedActionId
            ? head.executorPlanInstanceId ===
              params.moduleSelectedPlanInstanceId
              ? 2
              : 1
            : 0,
        obligationSignature:
          priorityCoverage.requiredObligationIds.join(",") || "no_urgent",
        priorityCoverage,
        ...(mandatoryCredits !== undefined
          ? {
              creditObligationAfterAction: mandatoryCredits.minimum,
              ...(mandatoryCredits.general ? { generalCreditPayment: mandatoryCredits.general } : {}),
            }
          : {}),
        ...(params.pairedInstalls.has(head.candidateId)
          ? { reserveAfterAction: params.pairedInstalls.get(head.candidateId)! }
          : order?.kind === "defense" && order.reservation
            ? { reserveAfterAction: order.reservation }
            : central
              ? {
                  reserveAfterAction: {
                    requiredCredits:
                      central.rezCredits + central.scoreReserveCredits,
                    requiredClicks: central.hardClickReserve,
                  },
                }
              : {}),
        ...(dependencyCandidateIds.length > 0
          ? { dependencyCandidateIds, rootEligible: false }
          : {}),
        ...(continuationScope ? { continuationScope } : {}),
        incompatibleCandidateIds: [
          ...new Set([
            // These are alternative uses of the same pre-installation budget.
            // Further layers and a second central require a fresh quote.
            ...(central
              ? [...params.centralOptions.keys()].filter(
                  (id) => id !== head.candidateId,
                )
              : []),
            // The P6 target uses the current LegalActions, including the
            // price of each ICE layer. Installing central ICE changes those
            // quotes. Rebuild that optional target on the next decision.
            ...(order?.kind === "liquidity" && head.priorityClass === "P6"
              ? [...params.centralOptions.keys()]
              : []),
            ...(
              candidateIdsByActionId.get(head.currentBinding.actionId) ?? []
            ).filter((candidateId) => candidateId !== head.candidateId),
            ...(boundaryMustBeImmediate
              ? params.heads
                  .map((candidateHead) => candidateHead.candidateId)
                  .filter((candidateId) => candidateId !== head.candidateId)
              : []),
          ]),
        ].sort(),
        ...(groupKey
          ? {
              commutativeGroupKey: groupKey,
              commutativityCertified: true,
            }
          : {}),
        ...(boundary ? { boundaryAfter: boundary } : {}),
        ...(currentStepProjection ? { currentStepProjection } : {}),
        ...(turnExitCredits !== undefined ? { turnExitCredits } : {}),
        ...(scoreDevelopment ? { scoreDevelopment } : {}),
      } satisfies TurnRemainderSearchOffer;
    });
  });
}

export function corpPlanningHeadContinuationScope(
  head: Pick<
    TurnPlanningHeadCandidate,
    | "rootPlanInstanceId"
    | "rootPlanModuleId"
    | "moduleId"
    | "executorPlanInstanceId"
    | "executorParentPlanInstanceId"
    | "executorParentNeedId"
    | "priorityClass"
    | "scoreWindow"
  >,
): "same_root" | undefined {
  if (
    head.rootPlanModuleId === "corp.score_agenda" &&
    head.moduleId === "corp.score_agenda" &&
    head.executorPlanInstanceId === head.rootPlanInstanceId &&
    (head.priorityClass === "P1" ||
      head.priorityClass === "P2" ||
      head.priorityClass === "P3")
  ) {
    return "same_root";
  }
  return head.executorPlanInstanceId !== undefined &&
    head.executorPlanInstanceId !== head.rootPlanInstanceId &&
    head.executorParentPlanInstanceId === head.rootPlanInstanceId &&
    head.executorParentNeedId !== undefined
    ? "same_root"
    : undefined;
}

export function corpPlanningHeadPriorityCoverage(params: {
  urgentPriorityClass: string | undefined;
  urgentExactScoreRootAvailable: boolean;
  ownsMandatoryDrawPurge?: boolean;
  head: Pick<
    TurnPlanningHeadCandidate,
    | "rootPlanInstanceId"
    | "rootPlanModuleId"
    | "moduleId"
    | "executorPlanInstanceId"
    | "scoreWindow"
    | "ownsCurrentTurnScoreBudget"
    | "priorityClass"
  >;
}): PriorityCoverage {
  if (!params.urgentPriorityClass) {
    return {
      requiredObligationIds: [],
      satisfiedObligationIds: [],
      violatedObligationIds: [],
      deferredObligationIds: [],
    };
  }
  const bandObligationId = `priority-band:${params.urgentPriorityClass}`;
  if (
    params.urgentPriorityClass === "P2" &&
    params.ownsMandatoryDrawPurge !== undefined
  ) {
    const purgeObligationId = "corp-mandatory-draw-purge";
    return {
      requiredObligationIds: [bandObligationId, purgeObligationId],
      satisfiedObligationIds: params.ownsMandatoryDrawPurge
        ? [bandObligationId, purgeObligationId]
        : [bandObligationId],
      violatedObligationIds: params.ownsMandatoryDrawPurge
        ? []
        : [purgeObligationId],
      deferredObligationIds: [],
    };
  }
  const exactScoreObligationId = params.urgentExactScoreRootAvailable
    ? `urgent-exact-score-owner:${params.urgentPriorityClass}`
    : undefined;
  const headIsUrgent = params.head.priorityClass === params.urgentPriorityClass;
  const headOwnsUrgentExactScore =
    headIsUrgent && isExactScoreRootHead(params.head);
  return {
    requiredObligationIds: [
      bandObligationId,
      ...(exactScoreObligationId ? [exactScoreObligationId] : []),
    ],
    satisfiedObligationIds: [
      bandObligationId,
      ...(exactScoreObligationId && headOwnsUrgentExactScore
        ? [exactScoreObligationId]
        : []),
    ],
    violatedObligationIds:
      exactScoreObligationId && headIsUrgent && !headOwnsUrgentExactScore
        ? [exactScoreObligationId]
        : [],
    deferredObligationIds:
      exactScoreObligationId && !headIsUrgent ? [exactScoreObligationId] : [],
  };
}

function isExactScoreRootHead(
  head: Pick<
    TurnPlanningHeadCandidate,
    | "rootPlanInstanceId"
    | "rootPlanModuleId"
    | "moduleId"
    | "executorPlanInstanceId"
    | "scoreWindow"
    | "ownsCurrentTurnScoreBudget"
  >,
): boolean {
  return (
    head.rootPlanModuleId === "corp.score_agenda" &&
    (head.scoreWindow === "same_turn_closeout" ||
      head.ownsCurrentTurnScoreBudget === true) &&
    head.moduleId === "corp.score_agenda" &&
    head.executorPlanInstanceId === head.rootPlanInstanceId
  );
}

function selectedAgendaHeadCandidateIds(
  records: readonly {
    head: TurnPlanningHeadCandidate;
    route: PlanSchedulerPlanningRouteCandidate;
  }[],
  slices: readonly {
    projectId: string;
    slice: CorpAgendaTurnPlanningSlice;
  }[],
): Set<string> {
  const selected = new Set<string>();
  for (const record of records) {
    const agenda = slices.find(
      ({ projectId }) => projectId === record.route.instance.dedupeKey,
    );
    const family = agenda?.slice.selectedFamily;
    if (
      family &&
      agenda.slice.opportunityKey.startsWith("opening-rush:") &&
      agenda.slice.lines.some(
        (line) =>
          line.family === family &&
          line.currentActionId === record.head.currentBinding.actionId,
      ) &&
      record.head.evidenceCodes.includes(`agenda_line_family:${family}`)
    ) {
      selected.add(record.head.candidateId);
    }
  }
  return selected;
}

function highestUrgentPriorityClass(
  heads: readonly TurnPlanningHeadCandidate[],
): string | undefined {
  return heads
    .map((head) => head.priorityClass)
    .filter((priorityClass) => ["P1", "P2", "P3"].includes(priorityClass))
    .sort()[0];
}

function boundaryForCandidate(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  head: TurnPlanningHeadCandidate,
  pendingCentralInstall: boolean,
  order: CorpFundingOrder | undefined,
): BoundaryActionAssessment | undefined {
  if (head && isExactScoreRootHead(head)) {
    const scoreBoundary = scoreMilestoneBoundary(input, candidate);
    if (scoreBoundary) return scoreBoundary;
  }
  const remainingActionCapacity = {
    minimum: Math.max(
      0,
      input.playerView.own.clicks - (candidate.costProfile.clickCost ?? 0),
    ),
    maximum: Math.max(
      0,
      input.playerView.own.clicks - (candidate.costProfile.clickCost ?? 0),
    ),
  };
  if (
    head.moduleId === "corp.economy" &&
    head.rootPlanModuleId === "corp.punish_campaign"
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "projection_not_supported",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["punish_funding_collected"],
      uncertainty: [{ code: "punish_route_requires_current_quote" }],
    });
  }
  if (
    head.moduleId === "corp.economy" &&
    candidate.actionType === "activated_card_ability" &&
    currentLegalActionsById(input).get(candidate.actionId)?.corpIceSaleQuote
      ?.stage === "sell"
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "projection_not_supported",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["ice_sold"],
      uncertainty: [{ code: "post_sale_protection_requires_current_quote" }],
    });
  }
  if (pendingCentralInstall) {
    return assessTurnObservationBoundary({
      boundaryKind: "projection_not_supported",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["central_ice_installed"],
      uncertainty: [
        { code: "installed_target_requires_current_rez_support_quote" },
      ],
    });
  }
  if (
    candidate.semanticActionType === "turn_flow.pass_restricted_install_window"
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "opponent_response_window",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["corp_restricted_install_priority_passed"],
      uncertainty: [{ code: "next_priority_requires_current_legal_actions" }],
    });
  }
  if (
    candidate.semanticActionType === "turn_flow.stop_restricted_action_sequence"
  ) {
    const forfeited = candidate.actionCapacityProjection?.preExistingActionCost;
    if (forfeited === undefined) return undefined;
    const remaining = Math.max(0, input.playerView.own.clicks - forfeited);
    return assessTurnObservationBoundary({
      boundaryKind: "engine_continuation",
      remainingActionCapacity: { minimum: remaining, maximum: remaining },
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["corp_restricted_install_grant_relinquished"],
      uncertainty: [{ code: "post_stop_requires_current_legal_actions" }],
    });
  }
  if (head?.moduleId === "corp.complete_turn") {
    return assessTurnObservationBoundary({
      boundaryKind: "engine_continuation",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["corp_main_action_window_closed"],
      uncertainty: [
        { code: "corp_turn_completion_requires_native_observation" },
      ],
    });
  }
  if (candidate.semanticActionType === "corp_window.decline_rez") {
    return assessTurnObservationBoundary({
      boundaryKind: "engine_continuation",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["current_corp_rez_window_closed"],
      uncertainty: [{ code: "next_run_window_requires_current_legal_actions" }],
      assumptionIds: ["current_decline_rez_route_executable"],
    });
  }
  if (
    head?.evidenceCodes.includes(
      "corp_bank_counter_change_requires_current_quote",
    )
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "projection_not_supported",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["hosted_bank_current_head_committed"],
      uncertainty: [
        { code: "changed_bank_pool_requires_current_engine_quote" },
      ],
      assumptionIds: ["current_bank_head_and_milestone_engine_quoted"],
    });
  }
  if (
    head?.moduleId === "corp.defend_servers" &&
    head.evidenceCodes.includes(
      "defense_progress_kind:score_material_capacity_release",
    )
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "projection_not_supported",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["score_material_draw_capacity_released"],
      uncertainty: [{ code: "post_capacity_release_draw_replanning_required" }],
      assumptionIds: ["score_material_capacity_release_route_executable"],
    });
  }
  if (
    order?.kind === "liquidity" &&
    candidate.semanticActionType === "economy.gain_credit" &&
    candidate.sourceKind === "basic_action"
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "projection_not_supported",
      remainingActionCapacity,
      residualTurnValueBasis: "remaining_capacity",
      immediateOutcomeCodes: ["visible_liquidity_target_revalidated"],
      uncertainty: [{ code: "post_liquidity_target_replanning_required" }],
      assumptionIds: ["current_liquidity_development_route_executable"],
    });
  }
  if (
    candidate.actionType === "draw_card" ||
    (candidate.economyProjection?.cardsDrawn ?? 0) > 0
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "private_observation",
      remainingActionCapacity,
      residualTurnValueBasis: "hand_quality_distribution",
      immediateOutcomeCodes: ["own_draw_identity_observed"],
      uncertainty: [{ code: "post_draw_replanning_required" }],
      assumptionIds: ["current_draw_route_executable"],
    });
  }
  if (
    candidate.randomBadPublicityModel?.randomOutcome ||
    candidate.actionCapacityProjection?.reliability === "random"
  ) {
    return assessTurnObservationBoundary({
      boundaryKind: "public_random_outcome",
      remainingActionCapacity,
      residualTurnValueBasis: "public_outcome_distribution",
      immediateOutcomeCodes: ["public_random_result_observed"],
      uncertainty: [{ code: "post_random_replanning_required" }],
      assumptionIds: ["current_random_route_executable"],
    });
  }
  return undefined;
}

function commutativeGroupKey(
  candidate: ActionSemanticCandidate,
): string | undefined {
  if (
    candidate.semanticActionType === "economy.gain_credit" &&
    candidate.sourceKind === "basic_action"
  ) {
    return "corp-basic-credit";
  }
  if (
    candidate.semanticActionType === "install.card" &&
    candidate.costProfile.costKnownStatus === "known" &&
    (candidate.targetContext?.selectedTargets.length ?? 0) === 1
  ) {
    return "corp-independent-current-install";
  }
  return undefined;
}

function debugForShadow(params: {
  input: AiDecisionInput;
  rulesContext: PlanningRulesContext;
  stateIdentity: PlanningStateIdentity;
  heads: TurnPlanningHeadCandidate[];
  headRecords: readonly {
    head: TurnPlanningHeadCandidate;
    assessment: ValidatedPlanAssessment;
    stepValue: number;
  }[];
  coverage: CorpTurnPlanningCoverageReport;
  search: ReturnType<typeof searchDeterministicRemainderTurnPlans>;
  selectedLine: TurnRemainderSearchLine | undefined;
  entryFrameKey: string;
  liveActionId: string;
  shadowHead: TurnPlanningHeadCandidate | undefined;
  greedyBaselineHead: TurnPlanningHeadCandidate | undefined;
  agendaSlices: Array<{
    projectId: string;
    slice: CorpAgendaTurnPlanningSlice;
  }>;
  defenseSlice: CorpDefenseTurnPlanningSlice | undefined;
  enumerationIssues: Array<{
    instanceId: string;
    moduleId: PlanModuleId;
    code: string;
  }>;
  portfolio: Extract<PlanSchedulerResult, { lane: "plan" }>["portfolio"];
  authorityMode: "shadow" | "cutover";
}): AiTurnPlanningDebug {
  const selectedLine = params.selectedLine;
  const selectedHead = params.shadowHead;
  const phases = selectedLine
    ? debugPhases(
        selectedLine,
        params.heads,
        params.portfolio,
        params.entryFrameKey,
      )
    : [];
  const agendaComparisonActionIds = new Set(
    [params.shadowHead?.currentBinding.actionId, params.liveActionId].filter(
      (actionId): actionId is string => actionId !== undefined,
    ),
  );
  const selectedAgendaSlice = params.agendaSlices.find((entry) =>
    entry.slice.lines.some(
      (line) =>
        line.currentActionId !== undefined &&
        agendaComparisonActionIds.has(line.currentActionId),
    ),
  )?.slice;
  const selectedDefenseLine = params.defenseSlice?.lines.find(
    (line) =>
      line.currentActionId === params.shadowHead?.currentBinding.actionId,
  );
  const selectedBoundary = selectedLine?.projectedFrame.pendingBoundary;

  return {
    schemaVersion: AI_TURN_PLANNING_DEBUG_SCHEMA_VERSION,
    mode: params.authorityMode,
    stateVersion: params.stateIdentity.stateVersion,
    sideSafePlanningFingerprint:
      params.stateIdentity.sideSafePlanningFingerprint,
    planningRulesFingerprint: params.rulesContext.fingerprint,
    turnKey: `corp:turn:${params.input.playerView.turnSerial ?? "unknown"}`,
    candidateAudit: {
      schemaVersion: "ai-turn-planning-candidate-audit-v1",
      provenance: "persisted_at_decision",
    },
    heads: params.headRecords.map(({ head, assessment, stepValue }) => ({
      candidateId: head.candidateId,
      moduleId: head.moduleId,
      rootPlanInstanceId: head.rootPlanInstanceId,
      ...(head.executorPlanInstanceId
        ? { executorPlanInstanceId: head.executorPlanInstanceId }
        : {}),
      actionId: head.currentBinding.actionId,
      semanticActionType: head.invocation.semanticActionType,
      ...(head.scoreWindow ? { scoreWindow: head.scoreWindow } : {}),
      ...(head.ownsCurrentTurnScoreBudget
        ? { ownsCurrentTurnScoreBudget: true as const }
        : {}),
      ...(head.currentObservationQuote
        ? { currentObservationQuote: true as const }
        : {}),
      invocationKey: head.invocation.invocationKey,
      witnessValid:
        head.executableWitness.sideSafePlanningFingerprint ===
        params.stateIdentity.sideSafePlanningFingerprint,
      selectedInLine:
        selectedLine?.steps.some(
          (step) => step.candidateId === head.candidateId,
        ) === true,
      assessment: {
        requestedPriorityClass: assessment.priorityClaim.requestedClass,
        effectivePriorityClass: assessment.priorityValidation.effectiveClass,
        readiness: assessment.readiness,
        intentFit: assessment.intentFit,
        withinClassValue: assessment.withinClassValue,
        stepValue,
        resourceGaps: assessment.resourceGaps.map((gap) => ({
          needId: gap.needId,
          capability: gap.capability,
          minimum: gap.minimum,
          available: gap.available,
          deadline: gap.deadline,
          ...(gap.requirement ? { requirement: gap.requirement } : {}),
        })),
        blockers: assessment.blockers.map((blocker) => ({
          code: blocker.code,
          owner: blocker.owner,
          removable: blocker.removable,
        })),
        evidenceCodes: [...assessment.evidenceCodes],
      },
    })),
    selectedLine: {
      lineId: selectedLine?.lineId ?? "corp-no-selected-line",
      stopReason: selectedLine
        ? debugStopReason(selectedLine)
        : "projection_not_supported",
      projectedFrameKey:
        selectedLine?.projectedFrame.projectedFrameKey ?? params.entryFrameKey,
      cursor: { phaseIndex: 0, nodeIndex: 0 },
      phases,
      ...(selectedLine?.scoreDevelopment
        ? { scoreDevelopment: selectedLine.scoreDevelopment }
        : {}),
    },
    ...(selectedLine && selectedHead
      ? {
          commitment: {
            commitmentId: turnPlanningFingerprint("shadow-commitment", {
              lineId: selectedLine.lineId,
              turnKey: params.input.playerView.turnSerial,
              stateIdentity: params.stateIdentity,
            }),
            status:
              params.authorityMode === "cutover" ? "active" : "prospective",
            cursor: {
              phaseIndex: 0,
              nodeIndex: 0,
              phaseId: phases[0]?.phaseId ?? "shadow:no-phase",
              nodeId:
                phases[0]?.nodes[0]?.nodeId ?? selectedHead.stepFingerprint,
            },
            phaseEntry: {
              phaseId: phases[0]?.phaseId ?? "shadow:no-phase",
              status:
                params.authorityMode === "cutover"
                  ? "validated"
                  : "projection_only",
              reasonCode:
                params.authorityMode === "cutover"
                  ? "cutover_initial_phase_entry_validated"
                  : "shadow_never_executes",
            },
            rematerialization: {
              status:
                params.authorityMode === "cutover"
                  ? "executable"
                  : "not_attempted",
              ...(params.authorityMode === "cutover"
                ? {
                    actionId: selectedHead.currentBinding.actionId,
                    reasonCode: "cutover_current_head_rematerialized",
                  }
                : { reasonCode: "shadow_never_executes" }),
            },
            observationClass:
              selectedLine.stopReason === "observation_boundary"
                ? "scheduled_information_boundary"
                : "expected_no_material_change",
          },
        }
      : {}),
    ...(selectedBoundary
      ? {
          boundary: {
            kind: selectedBoundary.boundaryKind,
            residualTurnValueBasis: selectedBoundary.residualTurnValueBasis,
            optionalityUnit: selectedBoundary.postBoundaryOptionality.unit,
            optionalityMinimum:
              selectedBoundary.postBoundaryOptionality.minimum,
            optionalityMaximum:
              selectedBoundary.postBoundaryOptionality.maximum,
          },
        }
      : {}),
    ...(selectedAgendaSlice
      ? { agendaComparison: agendaDebug(selectedAgendaSlice) }
      : {}),
    ...(params.defenseSlice &&
    (params.defenseSlice.lines.length > 0 ||
      params.defenseSlice.rejected.length > 0)
      ? {
          defenseComparison: {
            ...(selectedDefenseLine
              ? { selectedLineId: selectedDefenseLine.lineId }
              : params.defenseSlice.selectedLineId
                ? {
                    selectedLineId: params.defenseSlice.selectedLineId,
                  }
                : {}),
            lines: params.defenseSlice.lines.map((line) => ({
              lineId: line.lineId,
              targetServerId: line.targetServerId,
              disposition: line.disposition,
              actionCount: line.nodes.length,
              fundingGapBefore: line.fundingGapBefore,
              fundingGapAfter: line.fundingGapAfter,
              rezReadyAfterLine: line.rezReadyAfterLine,
              bluffValue: line.bluffValue,
              defenseValue: line.defenseValue,
              economyValue: line.economyValue,
              totalValue: line.totalValue,
            })),
            rejected: params.defenseSlice.rejected.map((entry) => ({
              ...entry,
            })),
          },
        }
      : {}),
    ...(params.portfolio.campaigns?.length
      ? {
          campaigns: params.portfolio.campaigns.map((campaign) => ({
            campaignId: campaign.campaignId,
            kind: campaign.kind,
            status: campaign.status,
            rootPlanInstanceId: campaign.origin.rootPlanInstanceId,
            moduleId: campaign.origin.moduleId,
            milestoneId: campaign.milestoneId,
            ...(campaign.origin.targetServerId
              ? { targetServerId: campaign.origin.targetServerId }
              : {}),
            ...(campaign.origin.targetCardInstanceId
              ? { targetCardInstanceId: campaign.origin.targetCardInstanceId }
              : {}),
            ...(campaign.origin.openingRushOpportunityKey
              ? {
                  openingRushOpportunityKey:
                    campaign.origin.openingRushOpportunityKey,
                }
              : {}),
            requoteStatus: campaign.requote.status,
            requoteReasonCode: campaign.requote.reasonCode,
            reactionStatus: campaign.reaction.status,
            openReactionWindowKinds: [...campaign.reaction.openWindowKinds],
            reactionDeadline: campaign.reaction.deadline,
            claimDisposition: campaign.reaction.claimDisposition,
            reactionReasonCode: campaign.reaction.reasonCode,
            publicOutcomes: campaign.publicOutcomes.map((outcome) => ({
              outcomeId: outcome.outcomeId,
              eventId: outcome.eventId,
              eventType: outcome.eventType,
              stateVersionAfter: outcome.stateVersionAfter,
              kind: outcome.kind,
              milestoneId: outcome.milestoneId,
              origin: outcome.origin,
              ...(outcome.targetServerId
                ? { targetServerId: outcome.targetServerId }
                : {}),
              ...(outcome.targetCardInstanceId
                ? { targetCardInstanceId: outcome.targetCardInstanceId }
                : {}),
              evidenceCode: outcome.evidenceCode,
            })),
            evidenceCodes: [...campaign.evidenceCodes],
          })),
        }
      : {}),
    shadowComparison: {
      liveActionId: params.liveActionId,
      ...(params.shadowHead
        ? {
            shadowActionId: params.shadowHead.currentBinding.actionId,
            shadowRootPlanInstanceId: params.shadowHead.rootPlanInstanceId,
          }
        : {}),
      ...(params.greedyBaselineHead
        ? {
            boundedBaselineActionId:
              params.greedyBaselineHead.currentBinding.actionId,
          }
        : {}),
      agreement:
        params.shadowHead?.currentBinding.actionId === params.liveActionId,
      comparisonClass: shadowComparisonClass(
        params.liveActionId,
        params.shadowHead,
        params.greedyBaselineHead,
      ),
      twoStepChangedHead:
        params.shadowHead !== undefined &&
        params.greedyBaselineHead !== undefined &&
        params.shadowHead.currentBinding.actionId !==
          params.greedyBaselineHead.currentBinding.actionId,
    },
    coverage: {
      status: params.coverage.status,
      coveragePercent: params.coverage.coveragePercent,
      legalActionCount: params.coverage.legalActionCount,
      productiveActionCount: params.coverage.productiveActionCount,
      explicitlyNonproductiveActionCount:
        params.coverage.explicitlyNonproductiveActionCount,
      assessmentUnknownActionCount:
        params.coverage.assessmentUnknownActionCount,
      engineWindowActionCount: params.coverage.engineWindowActionCount,
      missingActionCount: params.coverage.missingActionCount,
      conflictingActionCount: params.coverage.conflictingActionCount,
      issueCodes: [
        ...new Set(params.coverage.issues.map((issue) => issue.code)),
      ].sort(),
      missingActionIds: params.coverage.actions
        .filter((action) => action.classification === "missing")
        .map((action) => action.actionId),
      conflictingActionIds: params.coverage.actions
        .filter((action) => action.classification === "conflicting")
        .map((action) => action.actionId),
      progressRoots: params.coverage.progressRoots.map((root) => ({
        moduleId: root.moduleId,
        planInstanceId: root.planInstanceId,
        blocked: root.blocked,
        ...(root.blockerCode ? { blockerCode: root.blockerCode } : {}),
        ...(root.requiredNeedId ? { needId: root.requiredNeedId } : {}),
        ...(root.witness
          ? {
              witnessKind: root.witness.kind,
              ...(root.witness.kind === "self_head"
                ? { providerActionId: root.witness.actionId }
                : root.witness.kind === "support_head"
                  ? {
                      providerInstanceId: root.witness.providerInstanceId,
                      providerActionId: root.witness.actionId,
                      ...(root.witness.needBefore !== undefined
                        ? { needBefore: root.witness.needBefore }
                        : {}),
                      ...(root.witness.needAfter !== undefined
                        ? { needAfter: root.witness.needAfter }
                        : {}),
                      ...(root.witness.parentProgressClaimed !== undefined
                        ? {
                            parentProgress:
                              root.witness.parentProgressClaimed &&
                              root.witness.needBefore !== undefined &&
                              root.witness.needAfter !== undefined &&
                              root.witness.needAfter < root.witness.needBefore,
                          }
                        : {}),
                    }
                  : root.witness.kind === "waiting_condition"
                    ? {
                        waitingConditionCode: root.witness.conditionCode,
                        deadline: root.witness.deadline,
                      }
                    : { reasonCode: root.witness.reasonCode }),
            }
          : {}),
      })),
    },
    search: {
      headCount: params.heads.length,
      lineCount: params.search.lines.length,
      expandedNodeCount: params.search.expandedNodeCount,
      protectedPartitionCount: params.search.protectedPartitionKeys.length,
      conservativeBaselineCount:
        params.search.conservativeBaselineLineIds.length,
      maximumDepth: params.search.budget.maximumDepth,
      maximumExpandedNodes: params.search.budget.maximumExpandedNodes,
      maximumBranchesPerPartition:
        params.search.budget.maximumBranchesPerPartition,
      maximumParetoLinesPerPartition:
        params.search.budget.maximumParetoLinesPerPartition,
      selectedLineScalarValue: selectedLine?.scalarValue ?? 0,
      selectedLineStepCount: selectedLine?.steps.length ?? 0,
    },
    consideredLines: params.search.lines.map((line) => ({
      lineId: line.lineId,
      firstActionId:
        params.heads.find(
          (head) => head.candidateId === line.steps[0]?.candidateId,
        )?.currentBinding.actionId ?? "unbound",
      rootPlanInstanceId: line.rootPlanInstanceId,
      stepCount: line.steps.length,
      scalarValue: line.scalarValue,
      upperBoundValue: line.upperBoundValue,
      partitionKey: line.partitionKey,
      priorityClass: line.priorityClass,
      stopReason: debugStopReason(line),
      violatedObligationCount:
        line.priorityCoverage.violatedObligationIds.length,
      steps: line.steps.map((step) => ({
        candidateId: step.candidateId,
        semanticActionType: step.invocation.semanticActionType,
        rootPlanInstanceId: step.rootPlanInstanceId,
        nextMilestoneId: step.nextMilestoneId,
        ...(step.currentBinding
          ? { currentActionId: step.currentBinding.actionId }
          : {}),
      })),
      projectedEndState: {
        creditMinimum: line.projectedFrame.ownCredits.minimum,
        creditMaximum: line.projectedFrame.ownCredits.maximum,
        unrestrictedActionMinimum:
          line.projectedFrame.actionCapacityLedger.unrestricted.minimum,
        unrestrictedActionMaximum:
          line.projectedFrame.actionCapacityLedger.unrestricted.maximum,
        handMinimum: line.projectedFrame.ownHand.count.minimum,
        handMaximum: line.projectedFrame.ownHand.count.maximum,
        ...(line.projectedFrame.pendingBoundary
          ? {
              pendingBoundaryKind:
                line.projectedFrame.pendingBoundary.boundaryKind,
            }
          : {}),
      },
      evaluationValues: { ...line.evaluationValues },
      evidenceCodes: [...line.evidenceCodes],
    })),
    pruneEvents: params.search.pruneEvents.map((event) => ({
      candidateId: event.candidateId,
      reasonCode: event.reasonCode,
      partitionKey: event.partitionKey,
      ...(event.prefixLineId ? { prefixLineId: event.prefixLineId } : {}),
    })),
    evidenceCodes: [
      ...(params.authorityMode === "cutover"
        ? [
            "corp_turn_planner_cutover_authority",
            "legacy_single_action_selection_comparison_only",
          ]
        : [
            "corp_turn_planner_shadow_only",
            "shadow_result_never_controls_live_action",
          ]),
      "bounded_single_step_baseline_compared",
      `coverage_status:${params.coverage.status}`,
      `coverage_percent:${params.coverage.coveragePercent}`,
      ...params.search.evidenceCodes,
      ...params.enumerationIssues.map(
        (issue) => `enumeration_issue:${issue.moduleId}:${issue.code}`,
      ),
    ],
  };
}

function debugPhases(
  line: TurnRemainderSearchLine,
  heads: readonly TurnPlanningHeadCandidate[],
  portfolio: Extract<PlanSchedulerResult, { lane: "plan" }>["portfolio"],
  entryFrameKey: string,
): AiTurnPlanningDebug["selectedLine"]["phases"] {
  const groups: Array<{
    rootPlanInstanceId: string;
    steps: TurnRemainderSearchLine["steps"];
  }> = [];
  for (const step of line.steps) {
    const current = groups.at(-1);
    if (current?.rootPlanInstanceId === step.rootPlanInstanceId) {
      current.steps.push(step);
    } else {
      groups.push({
        rootPlanInstanceId: step.rootPlanInstanceId,
        steps: [step],
      });
    }
  }
  return groups.map((group, phaseIndex) => {
    const firstHead = heads.find(
      (head) => head.candidateId === group.steps[0]?.candidateId,
    );
    const phaseHeads = group.steps
      .map((step) =>
        heads.find((head) => head.candidateId === step.candidateId),
      )
      .filter((head): head is TurnPlanningHeadCandidate => head !== undefined);
    const supportBindings = phaseHeads.flatMap((head) =>
      head.executorPlanInstanceId && head.executorParentNeedId
        ? [
            {
              planInstanceId: head.executorPlanInstanceId,
              parentNeedId: head.executorParentNeedId,
              assignmentId: turnPlanningFingerprint(
                "shadow-support-assignment",
                {
                  planInstanceId: head.executorPlanInstanceId,
                  parentNeedId: head.executorParentNeedId,
                  lineId: line.lineId,
                },
              ),
            },
          ]
        : [],
    );
    const phaseId = turnPlanningFingerprint("shadow-turn-phase", {
      lineId: line.lineId,
      phaseIndex,
      rootPlanInstanceId: group.rootPlanInstanceId,
      candidateIds: group.steps.map((step) => step.candidateId),
    });
    const rootModuleId =
      firstHead?.rootPlanModuleId ??
      portfolio.instances.find(
        (instance) => instance.instanceId === group.rootPlanInstanceId,
      )?.moduleId ??
      firstHead?.moduleId;
    if (!rootModuleId) throw new Error("corp_turn_plan_phase_root_unbound");
    return {
      phaseId,
      rootPlanInstanceId: group.rootPlanInstanceId,
      rootModuleId,
      rootProvenance:
        supportBindings.length > 0 ? "admitted_support" : "resident",
      entryFrameKey:
        phaseIndex === 0
          ? entryFrameKey
          : turnPlanningFingerprint("shadow-phase-entry", {
              lineId: line.lineId,
              phaseIndex,
            }),
      completionCode: firstHead?.nextMilestoneId ?? "shadow_no_milestone",
      transitionKind:
        phaseIndex < groups.length - 1
          ? "next_bound_phase"
          : debugStopReason(line),
      supportBindings,
      nodes: group.steps.map((step) => {
        const boundary =
          step === line.steps.at(-1)
            ? line.projectedFrame.pendingBoundary?.boundaryKind
            : undefined;
        return {
          nodeId: turnPlanningFingerprint("shadow-turn-node", {
            lineId: line.lineId,
            candidateId: step.candidateId,
          }),
          semanticActionType: step.invocation.semanticActionType,
          ...(boundary ? { boundaryAfter: boundary } : {}),
        };
      }),
    };
  });
}

function debugStopReason(
  line: TurnRemainderSearchLine,
): AiTurnPlanningDebug["selectedLine"]["stopReason"] {
  if (line.stopReason === "observation_boundary") return "observation_boundary";
  if (line.stopReason === "turn_capacity_exhausted")
    return "projected_turn_end";
  if (line.stopReason === "depth_limit") return "bounded_search_horizon";
  return "projection_not_supported";
}

function agendaDebug(
  slice: CorpAgendaTurnPlanningSlice,
): NonNullable<AiTurnPlanningDebug["agendaComparison"]> {
  return {
    opportunityKey: slice.opportunityKey,
    ...(slice.selectedFamily && slice.randomizationEligibility === undefined
      ? { selectedFamily: slice.selectedFamily }
      : {}),
    selectionReason:
      slice.randomizationEligibility !== undefined
        ? "engine_randomization_pending"
        : slice.selectionReason,
    randomizationEligible: slice.randomizationEligibility !== undefined,
    lines: slice.lines.map((line) => ({
      lineId: line.lineId,
      family: line.family,
      actionCount: line.nodes.length,
      agendaProgress: line.evaluation.agendaProgress,
      defense: line.evaluation.defense,
      economy: line.evaluation.economy,
      risk: line.evaluation.risk,
      worstCaseFloor: line.evaluation.worstCaseFloor,
      expectedValue: line.evaluation.expectedValue,
      ...(line.windowRisk
        ? { windowRisk: structuredClone(line.windowRisk) }
        : {}),
    })),
  };
}

function shadowComparisonClass(
  liveActionId: string,
  shadowHead: TurnPlanningHeadCandidate | undefined,
  greedyBaselineHead: TurnPlanningHeadCandidate | undefined,
):
  | "agreement"
  | "two_step_changes_head"
  | "different_current_head"
  | "no_shadow_line" {
  if (!shadowHead) return "no_shadow_line";
  if (shadowHead.currentBinding.actionId === liveActionId) return "agreement";
  if (
    greedyBaselineHead &&
    greedyBaselineHead.currentBinding.actionId !==
      shadowHead.currentBinding.actionId
  ) {
    return "two_step_changes_head";
  }
  return "different_current_head";
}

function planBoundCorpDefenseChoices(
  route: PlanSchedulerPlanningRouteCandidate,
  action: LegalAction,
  input: AiDecisionInput,
): AiDecision["selectedChoices"] | undefined {
  if (
    route.instance.moduleId !== "corp.defend_servers" ||
    action.type !== "resolve_choice"
  ) {
    return undefined;
  }
  const moduleState = route.instance.moduleState as
    | {
        kind?: unknown;
        signals?: Array<{
          kind?: unknown;
          phase?: unknown;
          actionIds?: unknown;
          choiceResolution?: {
            kind?: unknown;
            choiceId?: unknown;
            sourceStateVersion?: unknown;
            selectedOptionId?: unknown;
            disposition?: unknown;
            selectedServerId?: unknown;
            targets?: Array<{ optionId?: unknown }>;
          };
        }>;
      }
    | undefined;
  if (
    isChoiceSourceOf(
      input.playerView.pendingChoice?.source,
      "card_implementation.score_install_hq_ice_on_distinct_forts",
    )
  )
    return {
      choiceId: input.playerView.pendingChoice.choiceId,
      selectedOptionIds: planBoundCorpScoredIceInstallOptions(
        input,
        action,
        input.playerView.pendingChoice,
        moduleState,
      ),
    };
  if (
    isChoiceSourceOf(
      input.playerView.pendingChoice?.source,
      "corp.start_of_run_redirect",
    )
  ) {
    return planBoundStartRunRedirectSelection(input, action, moduleState);
  }
  const trashSignal = moduleState?.signals?.find(
    (s) =>
      s.kind === "generic" &&
      ((s.phase === "resolve_program_trash" &&
        s.choiceResolution?.kind === "program_trash") ||
        (s.phase === "resolve_breaker_counter" &&
          s.choiceResolution?.kind === "breaker_counter") ||
        (s.phase === "resolve_subroutine_mode" &&
          (s.choiceResolution?.kind === "subroutine_mode" ||
            s.choiceResolution?.kind === "corp_paid_run_subroutine")) ||
        (s.phase === "resolve_runner_bad_publicity" &&
          s.choiceResolution?.kind === "runner_bad_publicity") ||
        (s.phase === "resolve_ice_protection_or_recovery" &&
          s.choiceResolution?.kind === "ice_protection_or_recovery") ||
        (s.phase === "resolve_marker_order" &&
          s.choiceResolution?.kind === "marker_order") ||
        (s.phase === "resolve_aardvark_interception" &&
          s.choiceResolution?.kind === "aardvark_interception") ||
        (s.phase === "resolve_paid_break_countertrace" &&
          s.choiceResolution?.kind === "paid_break_countertrace") ||
        (s.phase === "resolve_hardware_trash" &&
          s.choiceResolution?.kind === "trace_hardware_trash") ||
        (s.phase === "resolve_critical_path" &&
          s.choiceResolution?.kind === "corp_paid_rd_maintenance") ||
        (s.phase === "resolve_multicompile" &&
          s.choiceResolution?.kind === "corp_paid_multicompile") ||
        (s.phase === "resolve_sysop_root_support" &&
          s.choiceResolution?.kind === "corp_sysop_root_support") ||
        (s.phase === "resolve_archives_root_rez" &&
          s.choiceResolution?.kind === "archives_root_rez")) &&
      Array.isArray(s.actionIds) &&
      s.actionIds.length === 1 &&
      s.actionIds[0] === action.actionId,
  );
  const trashResolution = trashSignal?.choiceResolution;
  if (
    moduleState?.kind === "defense" &&
    trashResolution?.sourceStateVersion === input.playerView.stateVersion &&
    typeof trashResolution.choiceId === "string" &&
    typeof trashResolution.selectedOptionId === "string" &&
    action.choiceRequirements?.length === 1 &&
    action.choiceRequirements[0]?.choiceId === trashResolution.choiceId &&
    action.choiceRequirements[0].minSelections === 1 &&
    action.choiceRequirements[0].maxSelections === 1 &&
    action.choiceRequirements[0].optionIds.includes(
      trashResolution.selectedOptionId,
    )
  ) {
    return {
      choiceId: trashResolution.choiceId,
      selectedOptionIds: [trashResolution.selectedOptionId],
    };
  }
  const redirectSignal = moduleState?.signals?.find(
    (candidate) =>
      candidate.kind === "generic" &&
      candidate.phase === "resolve_run_redirect" &&
      Array.isArray(candidate.actionIds) &&
      candidate.actionIds.length === 1 &&
      candidate.actionIds[0] === action.actionId &&
      candidate.choiceResolution?.kind === "classic_deflector_redirect",
  );
  const redirectResolution = redirectSignal?.choiceResolution;
  const redirectRequirement = action.choiceRequirements?.[0];
  const redirectOptionId = redirectResolution?.selectedOptionId;
  const redirectChoiceIsExact =
    moduleState?.kind === "defense" &&
    redirectResolution?.sourceStateVersion === input.playerView.stateVersion &&
    typeof redirectResolution.choiceId === "string" &&
    action.choiceRequirements?.length === 1 &&
    redirectRequirement?.choiceId === redirectResolution.choiceId &&
    redirectRequirement.minSelections === 1 &&
    redirectRequirement.maxSelections === 1 &&
    typeof redirectOptionId === "string" &&
    redirectRequirement.optionIds.includes(redirectOptionId) &&
    ((redirectResolution.disposition === "decline" &&
      redirectResolution.selectedServerId === undefined &&
      redirectOptionId === "decline") ||
      (redirectResolution.disposition === "redirect" &&
        typeof redirectResolution.selectedServerId === "string" &&
        redirectOptionId === `server_${redirectResolution.selectedServerId}`));
  if (redirectChoiceIsExact) {
    return {
      choiceId: redirectResolution.choiceId as string,
      selectedOptionIds: [redirectOptionId],
    };
  }
  const signal = moduleState?.signals?.find(
    (candidate) =>
      candidate.kind === "generic" &&
      candidate.phase === "resolve_install_targets" &&
      Array.isArray(candidate.actionIds) &&
      candidate.actionIds.length === 1 &&
      candidate.actionIds[0] === action.actionId &&
      candidate.choiceResolution?.kind === "agenda_purge_install_targets",
  );
  const resolution = signal?.choiceResolution;
  const targets = resolution?.targets;
  const requirement = action.choiceRequirements?.[0];
  const optionIds =
    targets?.map((target) =>
      typeof target.optionId === "string" ? target.optionId : "",
    ) ?? [];
  if (
    moduleState?.kind !== "defense" ||
    resolution?.sourceStateVersion !== input.playerView.stateVersion ||
    typeof resolution.choiceId !== "string" ||
    action.choiceRequirements?.length !== 1 ||
    requirement?.choiceId !== resolution.choiceId ||
    !Array.isArray(targets) ||
    optionIds.length < requirement.minSelections ||
    optionIds.length > requirement.maxSelections ||
    new Set(optionIds).size !== optionIds.length ||
    optionIds.some((optionId) => !requirement.optionIds.includes(optionId))
  ) {
    return undefined;
  }
  return {
    choiceId: resolution.choiceId,
    selectedOptionIds: optionIds,
  };
}

function findRootPlanInstanceId(
  instanceId: string,
  portfolio: Extract<PlanSchedulerResult, { lane: "plan" }>["portfolio"],
): string {
  let current = portfolio.instances.find(
    (instance) => instance.instanceId === instanceId,
  );
  const visited = new Set<string>();
  while (current?.parentInstanceId && !visited.has(current.parentInstanceId)) {
    visited.add(current.instanceId);
    const parent = portfolio.instances.find(
      (instance) => instance.instanceId === current!.parentInstanceId,
    );
    if (!parent) break;
    current = parent;
  }
  return current?.instanceId ?? instanceId;
}
