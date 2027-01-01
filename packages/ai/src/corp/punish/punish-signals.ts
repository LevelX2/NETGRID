import { fortTrashDamageSignals } from "./fort-trash-damage";
import { tagThresholdDamageSignal } from "./tag-threshold-damage";
import { encounterRdExchangeSignal } from "./encounter-rd-exchange";
import { fortTrashProtectionSignal } from "./fort-trash-protection";
import { fortLastIceLoopSignal } from "./fort-last-ice-loop";
import { runnerCyberPsychosisPressureSignal } from "./runner-cyber-psychosis-pressure";
import { localInstallDieSignal } from "./local-install-die";
import { runnerDrawPressureSignal } from "./runner-draw-pressure";
import { markedProgramTrashSignal } from "./marked-program";
import { corpRemovalWouldLeaveSameTrashShield } from "../../runner/defense-recovery/installed-trash-shield";
import { damageControlActionSignal } from "./damage-control-center";
import { removingAgendaLockWouldGiveRunnerVictory } from "./agenda-lock-removal";
import { runnerRunQuotaPressureSignal } from "./runner-run-quota-pressure";
import { runnerStartAdvancementDebitSignal } from "./runner-start-advancement-debit";
import { runnerTitleRecallSignal } from "./runner-title-recall";
import {
  runnerStackRecallChoiceSignal,
  runnerStackRecallPlaySignal,
} from "./runner-stack-recall";
import { runnerPublicZoneDisruptionSignal } from "./runner-public-zone-disruption";
import { corpResourceTrashOperationProfile } from "../../runtime/corp-canonical-card-facts";
import { corpResourceTrashTargetSlots } from "./resource-trash-choice";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import {
  compactCampaignId,
  compareCampaignIdentities,
} from "../../plans/compact-plan-identity";
import type { CorpDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { corpReservedScoreServerIds } from "../../runtime/corp-scoreline/score-hand-support";
import { immediateCorpLiquidCreditGain } from "../economy/economy-routes";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { semanticCandidatesByAction } from "../../actions/semantic-candidate-index";
import { punishOrder, requiredPunishCredits } from "./punish-outlook";
import { punishCampaignPriority } from "./punish-priority";
import {
  punishRouteFundingActions,
  punishRouteProjection,
} from "./punish-route-facts";
import {
  type AiDecisionInput,
  type CorpPunishRouteQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { AI_HINTS_BY_CARD } from "../../ai-hints";

import { type ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { corpCandidateIsAmbushInstall } from "../ambush/ambush-install-facts";
import { buildBoundedCorpPunishRouteRequests } from "./punish-route-quote-input";
import { decisionDerivedValue } from "../../decision-derived-cache";
import { type CorpScorelineFeasibility } from "../../runtime/corp-scoreline-feasibility";
import {
  actionIsCurrentlyAffordable,
  candidateIsVisibleCorpAgendaInstall,
  candidateIsVisibleCorpIceInstall,
  visibleOwnDefinitionIds,
} from "../../runtime/visible-action-facts";
import { getStructuredTagPunishProfileForCard } from "../../tag-punish-ontology-consumer";
import {
  corpPunishPreparationConflictsScoreServer,
  corpDefinitionIsTraceSource,
  corpDefinitionIsTraceSupport,
  corpFortTraceSupportPlacementIsPreferred,
  corpInstallTargetProfileHasPurpose,
  corpInstalledPunishPreparationEffects,
  corpProtectedEmptyRemoteTagSourcePlacementIsPreferred,
  corpStrategicFundingPhaseBlocksPreparation,
  corpTraceSupportTargetHasVisibleTraceSource,
} from "./punish-preparation";
import {
  PUNISH_PAYOFF_CAMPAIGN_ID,
  type CorpPunishCampaignSignal,
} from "./punish-types";
import { corpPunishDevelopmentDrawNeed } from "./punish-development-draw";
import { optionalTraceSignals } from "./optional-trace";
import {
  negotiatedPunishChoiceSignals,
  negotiatedPunishPlaySignal,
} from "./negotiated-exchange";
import { corpStartTagRollSignals } from "./start-tag-roll";
import { currentCorpSourceResourceTrash } from "../../actions/corp-source-resource-trash-facts";

export function punishSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scorelineFeasibility: CorpScorelineFeasibility | undefined,
  previous: ResidentPlanPortfolio | undefined,
  scoreProjects: readonly CorpScoreProjectSignal[],
  observe?: import("../../plans/corp-decision-observation").CorpOwnerObservation[],
  defenseNeeds: readonly CorpDefenseSignal[] = [],
): CorpPunishCampaignSignal[] {
  const recallChoice = runnerStackRecallChoiceSignal(input);
  if (recallChoice) return [recallChoice];
  const negotiated = negotiatedPunishChoiceSignals(input, candidates);
  if (negotiated.length) return negotiated;
  const startTagRoll = corpStartTagRollSignals(input, candidates);
  if (startTagRoll.length > 0) return startTagRoll;
  const fortDamage = fortTrashDamageSignals(input, candidates);
  if (fortDamage.length > 0) return fortDamage;
  const optionalTrace = optionalTraceSignals(input, candidates);
  if (optionalTrace.length > 0) return optionalTrace;
  const quoted = quotedPunishSignals(input, candidates, previous, observe);
  const activationOffers = input.legalActions.flatMap((action) => {
    if (action.payload?.randomTagThresholdDamage !== true) return [];
    const candidate = candidates.find((c) => c.actionId === action.actionId);
    if (!candidate || !actionIsCurrentlyAffordable(input, action)) return [];
    const signal = tagThresholdDamageSignal(input, candidate, action);
    return signal ? [signal] : [];
  });
  const preparationAndTrash = mergeStablePunishRoots([
    ...activationOffers,
    // A replacement or second copy cannot improve this roll. On a hit,
    // re-evaluate preparation after observing damage and source consumption.
    ...preparationAndResourceTrashSignals(
      input,
      candidates,
      scorelineFeasibility,
      corpReservedScoreServerIds(input, scoreProjects),
      defenseNeeds,
      observe,
    ).filter((signal) => {
      if (signal.phase !== "prepare") return true;
      const duplicate = activationOffers.some((live) =>
        signal.sourceDefinitionIds.some((id) =>
          live.sourceDefinitionIds.includes(id),
        ),
      );
      observe?.push({
        module: "corp.punish_campaign",
        subject: signal.campaignId,
        action: signal.actionIds![0]!,
        retained: !duplicate,
        reason: duplicate
          ? "punish_activation_already_available"
          : "punish_preparation",
      });
      return !duplicate;
    }),
  ]);
  if (
    quoted.some(
      (signal) =>
        signal.routeContract?.horizon === "execute" ||
        signal.routeContract?.horizon === "fund",
    )
  )
    return [...quoted, ...preparationAndTrash];
  const need = corpPunishDevelopmentDrawNeed(input, candidates);
  if (!need) return [...quoted, ...preparationAndTrash];
  const development: CorpPunishCampaignSignal = {
    campaignId: PUNISH_PAYOFF_CAMPAIGN_ID,
    identity: {
      ownerModuleId: "corp.punish_campaign",
      objectiveKey: "engine-certified-payoff",
    },
    phase: "assemble_components",
    sourceDefinitionIds: [],
    actionIds: [],
    feasible: false,
    guarantee: "speculative",
    visibleTerminalProjection: false,
    priorityClass: "P5",
    value: Math.min(120, Math.floor((600 * need.hits) / need.population)),
    developmentDrawNeed: need,
    evidenceCode: "corp_punish_single_missing_component",
    evidenceCodes: [
      "corp_punish_single_missing_component",
      `corp_punish_draw_hits:${need.hits}/${need.population}`,
      `corp_punish_draw_missing_roles:${need.missingRoles.join(",")}`,
      ...need.lineCosts.map(
        ({ definitionId, credits, clicks }) =>
          `corp_punish_draw_line:${definitionId}:credits:${credits}:clicks:${clicks}`,
      ),
    ],
  };
  return [
    development,
    ...quoted.filter((signal) => signal.campaignId !== development.campaignId),
    ...preparationAndTrash,
  ];
}

function mergeStablePunishRoots(
  signals: readonly CorpPunishCampaignSignal[],
): CorpPunishCampaignSignal[] {
  const merged = new Map<string, CorpPunishCampaignSignal>();
  for (const signal of signals) {
    const current = merged.get(signal.campaignId);
    if (!current) {
      merged.set(signal.campaignId, structuredClone(signal));
      continue;
    }
    const semanticActionTypes = new Set(
      [
        current.initiatingSemanticActionType,
        signal.initiatingSemanticActionType,
      ].filter((value): value is string => value !== undefined),
    );
    const {
      initiatingSemanticActionType: _currentSemanticActionType,
      ...currentWithoutSemanticActionType
    } = current;
    merged.set(signal.campaignId, {
      ...currentWithoutSemanticActionType,
      sourceDefinitionIds: [
        ...new Set([
          ...current.sourceDefinitionIds,
          ...signal.sourceDefinitionIds,
        ]),
      ],
      actionIds: [
        ...new Set([...(current.actionIds ?? []), ...(signal.actionIds ?? [])]),
      ],
      ...(semanticActionTypes.size === 1
        ? { initiatingSemanticActionType: [...semanticActionTypes][0]! }
        : {}),
      feasible: current.feasible || signal.feasible,
      value: Math.max(current.value, signal.value),
      evidenceCodes: [
        ...new Set([
          ...(current.evidenceCodes ?? [current.evidenceCode]),
          ...(signal.evidenceCodes ?? [signal.evidenceCode]),
        ]),
      ],
    });
  }
  return [...merged.values()].sort((left, right) =>
    compareCampaignIdentities(left.identity, right.identity),
  );
}

function quotedPunishSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
  observe?: import("../../plans/corp-decision-observation").CorpOwnerObservation[],
): CorpPunishCampaignSignal[] {
  const quoteSet = input.playerView.corpPunishRouteQuoteSet;
  if (
    quoteSet?.complete !== true ||
    quoteSet.side !== "corp" ||
    quoteSet.stateVersion !== input.playerView.stateVersion ||
    quoteSet.timingPoint !== input.playerView.timingPoint
  ) {
    if (quoteSet)
      observe?.push({
        module: "corp.punish_campaign",
        subject: "route_set",
        action: null,
        retained: false,
        reason:
          quoteSet.incompleteReasons.join(",") ||
          "punish_quote_set_not_current",
      });
    return retainedUnknownPunishSignals(
      input,
      previous,
      quoteSet?.incompleteReasons,
    );
  }
  const routesByCampaign = new Map<string, CorpPunishRouteQuote[]>();
  for (const route of quoteSet.routes) {
    if (
      !route.complete ||
      route.stateVersion !== input.playerView.stateVersion ||
      route.campaignIdOrigin !== "request_binding" ||
      route.steps.length === 0
    ) {
      observe?.push({
        module: "corp.punish_campaign",
        subject: route.routeId,
        action: null,
        retained: false,
        reason: route.incompleteReasons.join(",") || "punish_unbound_route",
      });
      continue;
    }
    const current = routesByCampaign.get(route.campaignId) ?? [];
    current.push(route);
    routesByCampaign.set(route.campaignId, current);
  }
  return [...routesByCampaign.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .flatMap(([campaignId, routes]) => {
      const signal = selectQuotedPunishSignal(
        input,
        candidates,
        campaignId,
        routes,
        observe,
      );
      return signal ? [signal] : [];
    });
}

function retainedUnknownPunishSignals(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
  incompleteReasons: readonly string[] | undefined,
): CorpPunishCampaignSignal[] {
  if (!previous) return [];
  const reason =
    incompleteReasons && incompleteReasons.length > 0
      ? incompleteReasons.join(",")
      : "route_quote_unavailable";
  return previous.instances.flatMap((instance) => {
    if (instance.moduleId !== "corp.punish_campaign") return [];
    const previousState = instance.moduleState as
      | { kind?: unknown; signal?: CorpPunishCampaignSignal }
      | undefined;
    const previousSignal = previousState?.signal;
    const previousRoute = previousSignal?.routeContract;
    if (!previousSignal || !previousRoute) return [];
    const {
      terminalCondition: _previousTerminalCondition,
      actionIds: _previousActionIds,
      executionAlternatives: _alternatives,
      displacedActionIds: _displaced,
      initiatingSemanticActionType: _previousSemanticActionType,
      developmentDrawNeed: _previousDrawNeed,
      ...retainedSignal
    } = previousSignal;
    const {
      currentHeadStepId: _previousHeadStepId,
      currentHeadActionId: _previousHeadActionId,
      currentSourceInstanceId: _previousSource,
      currentSourceDefinitionId: _previousSourceDefinition,
      traceBidBinding: _previousBid,
      outcome: _previousOutcome,
      order: _previousOrder,
      ...retainedRoute
    } = previousRoute;
    return [
      {
        ...structuredClone(retainedSignal),
        phase: "watch_window" as const,
        actionIds: [],
        feasible: false,
        guarantee: "speculative" as const,
        visibleTerminalProjection: false,
        value: 0,
        evidenceCode: `corp_punish_route_quote_unknown:${reason}`,
        evidenceCodes: [
          `corp_punish_route_quote_state_version:${input.playerView.stateVersion}`,
          `corp_punish_route_quote_unknown:${reason}`,
        ],
        routeContract: {
          ...structuredClone(retainedRoute),
          quoteStatus: "unknown" as const,
          quoteStateVersion: input.playerView.stateVersion,
          fundingGap: 0,
          fundingActionIds: [],
          horizon: "wait" as const,
        },
      },
    ];
  });
}

function selectQuotedPunishSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  campaignId: string,
  routes: readonly CorpPunishRouteQuote[],
  observe?: import("../../plans/corp-decision-observation").CorpOwnerObservation[],
): CorpPunishCampaignSignal | undefined {
  const ranked = routes
    .map((route) => {
      const projection = punishRouteProjection(input, route);
      const opportunity = assessQuotedPunishOpportunity(
        route,
        projection?.outcome,
      );
      return {
        route,
        opportunity,
        signal: quotedPunishSignal(
          input,
          candidates,
          campaignId,
          route,
          opportunity,
          projection,
        ),
      };
    })
    .sort((left, right) => {
      const readinessOrder =
        quotedPunishSignalReadinessRank(left.signal) -
        quotedPunishSignalReadinessRank(right.signal);
      if (readinessOrder !== 0) return readinessOrder;
      const horizonOrder =
        quotedPunishHorizonRank(left.signal.routeContract?.horizon) -
        quotedPunishHorizonRank(right.signal.routeContract?.horizon);
      return horizonOrder !== 0
        ? horizonOrder
        : compareQuotedPunishRoutes(left, right);
    });
  const primary = ranked[0]?.signal;
  if (!primary) return;
  const priority = punishCampaignPriority(primary);
  const heads = new Set<string>();
  const displaced = new Set<string>();
  const alternatives: CorpPunishCampaignSignal[] = [];
  for (const { signal, route, opportunity } of ranked) {
    const contract = signal.routeContract!;
    const action = contract.currentHeadActionId;
    let retained = signal === primary;
    let reason =
      contract.horizon === "execute"
        ? "campaign_route_rank"
        : contract.horizon === "fund"
          ? "punish_funding_required"
          : opportunity.disposition === "watch"
            ? opportunity.evidenceCode
            : contract.totalClicks > input.playerView.own.clicks
              ? "punish_insufficient_clicks"
              : contract.fundingGap > 0
                ? "punish_funding_unreachable"
                : "punish_head_unavailable";
    if (contract.horizon === "execute" && action) {
      if (heads.has(action)) {
        reason = "same_current_command";
      } else if (retained) {
        heads.add(action);
      } else if (
        priority !== "P1" &&
        primary.routeContract!.horizon === "execute" &&
        punishCampaignPriority(signal) === priority
      ) {
        // The free decision compares actions. A future step is never a
        // second command, and a forced win keeps its exact delegated need.
        heads.add(action);
        alternatives.push(signal);
        retained = true;
        reason = "campaign_execution_alternative";
      } else {
        displaced.add(action);
        reason = "campaign_priority";
      }
    }
    observe?.push({
      module: "corp.punish_campaign",
      subject: route.routeId,
      action: route.steps[0]!.currentLegalAction?.actionId ?? null,
      reason,
      retained,
    });
  }
  if (displaced.size) primary.displacedActionIds = [...displaced];
  if (alternatives.length) {
    const need = `punish-execution:${campaignId}:choice`;
    for (const option of [primary, ...alternatives])
      option.routeContract!.executionNeedId = need;
    primary.executionAlternatives = alternatives;
    primary.actionIds = [...heads];
  }
  return primary;
}

// A lower ordinary priority is a recommendation, not an execution ban.
// In a free comparison the owner can issue an isolated, exact order. It
// retains its own priority and never borrows the incumbent's execution need.
export function independentPunishOrder(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  campaign: CorpPunishCampaignSignal,
  actionId: string,
) {
  const set = input.playerView.corpPunishRouteQuoteSet;
  if (
    !campaign.displacedActionIds?.includes(actionId) ||
    campaign.routeContract?.horizon !== "execute" ||
    punishCampaignPriority(campaign) === "P1" ||
    !set?.complete ||
    set.stateVersion !== input.playerView.stateVersion ||
    set.timingPoint !== input.playerView.timingPoint ||
    set.side !== "corp"
  )
    return;
  const routes = set.routes.filter(
    (q) =>
      q.complete &&
      q.campaignId === campaign.campaignId &&
      q.campaignIdOrigin === "request_binding" &&
      q.stateVersion === set.stateVersion &&
      q.steps[0]?.currentLegalAction?.actionId === actionId,
  );
  const proposed = selectQuotedPunishSignal(
    input,
    candidates,
    campaign.campaignId,
    routes,
  );
  if (
    proposed?.routeContract?.horizon !== "execute" ||
    proposed.routeContract.currentHeadActionId !== actionId
  )
    return;
  return proposed;
}

function quotedPunishSignalReadinessRank(
  signal: CorpPunishCampaignSignal,
): number {
  if (signal.visibleTerminalProjection) return 0;
  return signal.feasible ? 1 : 2;
}

function quotedPunishHorizonRank(
  horizon: "execute" | "fund" | "wait" | undefined,
): number {
  return horizon === "execute" ? 0 : horizon === "fund" ? 1 : 2;
}

type QuotedPunishOpportunityAssessment = {
  disposition: "opportunity" | "watch";
  priorityClass: "P1" | "P3" | "P4" | "P5";
  value: number;
  visibleTerminalProjection: boolean;
  evidenceCode: string;
};

const HARDWARE_TRASH_CREDIT_EQUIVALENT = 4;

const QUOTED_PUNISH_PRIORITY_RANK = {
  P1: 1,
  P3: 3,
  P4: 4,
  P5: 5,
} as const;

/**
 * Rates the strategic outcome of an Engine-certified route without turning
 * non-terminal damage into a binary rejection. The bounded value is only a
 * within-class comparison: priority remains the scheduler's cross-plan
 * authority.
 */
function assessQuotedPunishOpportunity(
  route: CorpPunishRouteQuote,
  outcome: NonNullable<CorpPunishCampaignSignal["routeContract"]>["outcome"],
): QuotedPunishOpportunityAssessment {
  if (!outcome)
    return {
      disposition: "watch",
      priorityClass: "P5",
      value: 0,
      visibleTerminalProjection: false,
      evidenceCode: "corp_punish_opportunity_watch:incomplete_public_targets",
    };
  const minimumDamage = route.damageEnvelope.effectiveDamage.minimum;
  const runnerHandCount = route.damageEnvelope.runnerHandCount;
  const hasDamageStep = route.steps.some(
    (step) =>
      step.kind === "meat_damage" ||
      step.kind === "net_damage" ||
      step.kind === "core_damage",
  );
  if (!hasDamageStep) {
    if (route.guarantee === "unknown") {
      return {
        disposition: "watch",
        priorityClass: "P5",
        value: 0,
        visibleTerminalProjection: false,
        evidenceCode: "corp_punish_opportunity_watch:guarantee_unknown",
      };
    }
    const payoff =
      outcome.creditsLost + outcome.hardwareLost * HARDWARE_TRASH_CREDIT_EQUIVALENT;
    const expiringDirectTag =
      route.tagTrigger.kind === "direct_tag_step" &&
      route.tagTrigger.status === "projected" &&
      (route.guarantee === "guaranteed" ||
        route.guarantee === "conditional_on_runner_response");
    const additionalTagPressure =
      (route.tagTrigger.kind === "existing_tag" &&
        (route.tagOutcomeEnvelope?.addedTags.maximum ?? 0) > 0) ||
      (route.tagTrigger.kind === "trace_tag_step" &&
        (route.tagOutcomeEnvelope?.addedTags.minimum ?? 0) >= 2 &&
        (route.tagOutcomeEnvelope?.addedTags.minimum ?? 0) >=
          route.responsePaymentEnvelope.totalCorpCredits.maximum);
    if (expiringDirectTag) {
      return {
        disposition: "opportunity",
        priorityClass: "P3",
        value: Math.max(
          1,
          Math.min(
            120,
            105 -
              Math.min(20, route.totalClicks * 5) -
              Math.min(
                20,
                route.responsePaymentEnvelope.totalCorpCredits.maximum * 3,
              ),
          ),
        ),
        visibleTerminalProjection: false,
        evidenceCode: "corp_punish_opportunity:expiring_direct_tag_pressure",
      };
    }
    if (additionalTagPressure) {
      const minimumAddedTags = route.tagOutcomeEnvelope!.addedTags.minimum;
      const maximumAddedTags = route.tagOutcomeEnvelope!.addedTags.maximum;
      const currentRunnerTags = route.tagOutcomeEnvelope!.currentRunnerTags;
      const guaranteeFactor = minimumAddedTags > 0 ? 1 : 0.75;
      return {
        disposition: "opportunity",
        priorityClass: currentRunnerTags <= 1 ? "P4" : "P5",
        value: Math.max(
          1,
          Math.min(
            120,
            Math.round(
              (108 + minimumAddedTags * 20 + maximumAddedTags * 6) *
                guaranteeFactor -
                Math.min(36, currentRunnerTags * 18) -
                Math.min(18, route.totalClicks * 5) -
                Math.min(
                  18,
                  route.responsePaymentEnvelope.totalCorpCredits.maximum * 4,
                ),
            ),
          ),
        ),
        visibleTerminalProjection: false,
        evidenceCode: "corp_punish_opportunity:additional_tag_pressure",
      };
    }
    if (payoff === 0) {
      return {
        disposition: "watch",
        priorityClass: "P5",
        value: 0,
        visibleTerminalProjection: false,
        evidenceCode:
          "corp_punish_opportunity_watch:no_positive_non_damage_payoff",
      };
    }
    return {
      disposition: "opportunity",
      priorityClass: "P4",
      value: Math.max(
        1,
        Math.round(
          (120 * payoff) / (payoff + 3) -
            route.totalClicks * 4 -
            route.responsePaymentEnvelope.totalCorpCredits.maximum * 2,
        ),
      ),
      visibleTerminalProjection: false,
      evidenceCode: "corp_punish_opportunity:non_damage_payoff",
    };
  }
  if (minimumDamage <= 0 || route.guarantee === "unknown") {
    return {
      disposition: "watch",
      priorityClass: "P5",
      value: 0,
      visibleTerminalProjection: false,
      evidenceCode:
        minimumDamage <= 0
          ? "corp_punish_opportunity_watch:no_positive_minimum_damage"
          : "corp_punish_opportunity_watch:guarantee_unknown",
    };
  }

  const visibleTerminalProjection = minimumDamage > runnerHandCount;
  if (
    !visibleTerminalProjection &&
    route.steps.some((step) => step.agendaPointCost !== undefined)
  ) {
    return {
      disposition: "watch",
      priorityClass: "P5",
      value: 0,
      visibleTerminalProjection: false,
      evidenceCode:
        "corp_punish_opportunity_watch:agenda_points_reserved_without_flatline",
    };
  }
  const safelyDestroyedCards = Math.min(minimumDamage, runnerHandCount);
  const destroyedHandShare =
    runnerHandCount === 0 ? 1 : safelyDestroyedCards / runnerHandCount;
  const remainingHandCount = Math.max(0, runnerHandCount - minimumDamage);
  const materialHandDestruction =
    destroyedHandShare >= 0.5 || remainingHandCount <= 1;
  const priorityClass = visibleTerminalProjection
    ? ("P1" as const)
    : materialHandDestruction
      ? route.tagTrigger.kind === "existing_tag" &&
        route.tagTrigger.currentRunnerTags > 0 &&
        (route.guarantee === "guaranteed" ||
          route.guarantee === "conditional_on_runner_response")
        ? ("P3" as const)
        : ("P4" as const)
      : ("P5" as const);
  const outcomeValue = visibleTerminalProjection
    ? 220
    : materialHandDestruction
      ? 125 + destroyedHandShare * 75 + (remainingHandCount <= 1 ? 10 : 0)
      : 12 + destroyedHandShare * 40 + Math.min(10, safelyDestroyedCards * 2);
  const guaranteeFactor =
    route.guarantee === "guaranteed"
      ? 1
      : route.guarantee === "conditional_on_runner_response"
        ? 0.94
        : 0.88;
  const responseKnowledgeFactor =
    route.responseKnowledge === "public_exact"
      ? 1
      : route.responseKnowledge === "public_bounded"
        ? 0.95
        : 0.9;
  const clickLoad = Math.min(18, route.totalClicks * 4);
  const creditLoad = Math.min(
    18,
    route.responsePaymentEnvelope.totalCorpCredits.maximum / 2,
  );
  const boundedValue = Math.max(
    1,
    Math.min(
      200,
      Math.round(
        outcomeValue * guaranteeFactor * responseKnowledgeFactor -
          clickLoad -
          creditLoad,
      ),
    ),
  );
  return {
    disposition: "opportunity",
    priorityClass,
    value: boundedValue,
    visibleTerminalProjection,
    evidenceCode: visibleTerminalProjection
      ? "corp_punish_opportunity:terminal_flatline"
      : materialHandDestruction
        ? "corp_punish_opportunity:material_hand_destruction"
        : "corp_punish_opportunity:chip_damage",
  };
}

function compareQuotedPunishRoutes(
  {
    route: left,
    opportunity: leftAssessment,
  }: {
    route: CorpPunishRouteQuote;
    opportunity: QuotedPunishOpportunityAssessment;
  },
  {
    route: right,
    opportunity: rightAssessment,
  }: {
    route: CorpPunishRouteQuote;
    opportunity: QuotedPunishOpportunityAssessment;
  },
): number {
  const priorityOrder =
    QUOTED_PUNISH_PRIORITY_RANK[leftAssessment.priorityClass] -
    QUOTED_PUNISH_PRIORITY_RANK[rightAssessment.priorityClass];
  if (priorityOrder !== 0) return priorityOrder;
  const valueOrder = rightAssessment.value - leftAssessment.value;
  if (valueOrder !== 0) return valueOrder;
  const clickOrder = left.totalClicks - right.totalClicks;
  if (clickOrder !== 0) return clickOrder;
  const creditOrder =
    left.responsePaymentEnvelope.totalCorpCredits.maximum -
    right.responsePaymentEnvelope.totalCorpCredits.maximum;
  if (creditOrder !== 0) return creditOrder;
  const minimumDamageOrder =
    right.damageEnvelope.effectiveDamage.minimum -
    left.damageEnvelope.effectiveDamage.minimum;
  if (minimumDamageOrder !== 0) return minimumDamageOrder;
  return left.routeId.localeCompare(right.routeId);
}

function quotedPunishSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  campaignId: string,
  route: CorpPunishRouteQuote,
  opportunity: QuotedPunishOpportunityAssessment,
  projection: ReturnType<typeof punishRouteProjection>,
): CorpPunishCampaignSignal {
  const outcome = projection?.outcome;
  const head = route.steps[0]!;
  const actionable = opportunity.disposition === "opportunity";
  const headActionId = head.currentLegalAction?.actionId;
  const headCandidate = headActionId
    ? semanticCandidatesByAction(input, candidates)
        .get(headActionId)
        ?.find(
          (candidate) =>
            candidate.sourceCardInstanceId === head.sourceCardInstanceId &&
            candidate.sourceDefinitionId === head.sourceCardDefinitionId,
        )
    : undefined;
  const exactHeadAction = headActionId
    ? currentLegalActionsById(input).get(headActionId)
    : undefined;
  const currentHeadAvailable =
    headCandidate !== undefined &&
    exactHeadAction?.source === head.sourceCardInstanceId;
  const fundingGap = actionable
    ? Math.max(
        0,
        requiredPunishCredits(route) -
          route.responsePaymentEnvelope.corpCreditsAvailable,
      )
    : 0;
  const fundingActionIds = punishRouteFundingActions(
    input,
    route,
    candidates,
    fundingGap,
  );
  const horizon: "execute" | "fund" | "wait" =
    actionable &&
    fundingGap === 0 &&
    route.totalClicks <= input.playerView.own.clicks &&
    currentHeadAvailable
      ? "execute"
      : fundingGap > 0 && fundingActionIds.length > 0
        ? "fund"
        : "wait";
  const terminalGuarantee =
    route.guarantee === "guaranteed" ||
    route.guarantee === "conditional_on_runner_response";
  const terminal =
    opportunity.visibleTerminalProjection &&
    terminalGuarantee &&
    horizon !== "wait";
  const phase =
    horizon === "fund"
      ? ("fund" as const)
      : horizon === "wait"
        ? ("watch_window" as const)
        : punishPhaseForQuotedHead(head.kind);
  const executionNeedId = `punish-execution:${campaignId}:${route.routeId}`;
  const fundingNeedId = `punish-funding:${campaignId}:${route.routeId}`;
  const evidenceCodes = [
    `corp_punish_route_quote_state_version:${route.stateVersion}`,
    `corp_punish_route_selected:${route.routeId}`,
    `corp_punish_route_horizon:${horizon}`,
    opportunity.evidenceCode,
  ];
  const secondaryLiquidGain = headCandidate
    ? immediateCorpLiquidCreditGain(headCandidate)
    : 0;
  return {
    campaignId,
    identity: {
      ownerModuleId: "corp.punish_campaign",
      objectiveKey: "engine-certified-payoff",
    },
    phase,
    sourceDefinitionIds: [
      ...new Set(route.steps.map((step) => step.sourceCardDefinitionId)),
    ],
    ...(horizon === "execute" && currentHeadAvailable
      ? { actionIds: [headActionId!] }
      : {}),
    ...(horizon === "execute" && headCandidate
      ? { initiatingSemanticActionType: headCandidate.semanticActionType }
      : {}),
    feasible: horizon === "execute" || horizon === "fund",
    guarantee:
      route.guarantee === "guaranteed"
        ? "visible_state_forced"
        : route.guarantee === "conditional_on_runner_response"
          ? "robust_but_reactive"
          : route.guarantee === "not_guaranteed"
            ? "belief_supported"
            : "speculative",
    ...(opportunity.priorityClass === "P3" ||
    opportunity.priorityClass === "P4" ||
    opportunity.priorityClass === "P5"
      ? { priorityClass: opportunity.priorityClass }
      : {}),
    ...(terminal ? { terminalCondition: "runner_flatline" as const } : {}),
    visibleTerminalProjection: terminal,
    value: Math.min(200, opportunity.value + secondaryLiquidGain * 6),
    evidenceCode: `corp_punish_route_selected:${route.routeId}`,
    evidenceCodes,
    routeContract: {
      contractVersion: "corp_punish_route_signal_v1",
      quoteStatus: "complete",
      quoteStateVersion: route.stateVersion,
      routeId: route.routeId,
      ...(outcome && { outcome }),
      totalClicks: route.totalClicks,
      totalActionCredits: route.totalActionCredits,
      corpResponseCredits:
        route.responsePaymentEnvelope.corpResponseCredits.maximum,
      totalCorpCredits: route.responsePaymentEnvelope.totalCorpCredits.maximum,
      fundingGap,
      fundingActionIds,
      horizon,
      executionNeedId,
      fundingNeedId,
      order: punishOrder(
        route,
        horizon === "execute" ? projection?.headTargets : undefined,
      ),
      ...(horizon === "execute" &&
      route.traceBid?.sourceStepId === head.stepId &&
      currentHeadAvailable
        ? {
            traceBidBinding: {
              sourceCardInstanceId: head.sourceCardInstanceId,
              sourceDefinitionId: head.sourceCardDefinitionId,
              quotedAtStateVersion: route.stateVersion,
              amount: route.traceBid.amount,
            },
          }
        : {}),
      ...(horizon === "execute" && currentHeadAvailable
        ? {
            currentHeadStepId: head.stepId,
            currentHeadActionId: headActionId!,
            currentSourceInstanceId: head.sourceCardInstanceId,
            currentSourceDefinitionId: head.sourceCardDefinitionId,
          }
        : {}),
    },
  };
}

function punishPhaseForQuotedHead(
  kind: CorpPunishRouteQuote["steps"][number]["kind"],
): CorpPunishCampaignSignal["phase"] {
  if (kind === "trace_tag") return "trace";
  if (kind === "tag") return "tag";
  if (
    kind === "meat_damage" ||
    kind === "net_damage" ||
    kind === "core_damage"
  ) {
    return "damage";
  }
  return "kill";
}

function preparationAndResourceTrashSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scorelineFeasibility: CorpScorelineFeasibility | undefined,
  reservedScoreServerIds: ReadonlySet<string>,
  defenseNeeds: readonly CorpDefenseSignal[],
  observe?: import("../../plans/corp-decision-observation").CorpOwnerObservation[],
): CorpPunishCampaignSignal[] {
  const runnerTagged = input.playerView.opponent.tags > 0;
  const visibleTagSource = [...visibleOwnDefinitionIds(input)].some(
    (definitionId) =>
      getStructuredTagPunishProfileForCard(definitionId)?.tagSource === true ||
      corpDefinitionIsTraceSource(definitionId),
  );
  return candidates.flatMap((candidate): CorpPunishCampaignSignal[] => {
    if (corpCandidateIsAmbushInstall(input, candidate)) return [];
    const legalAction = input.legalActions.find(
      (action) => action.actionId === candidate.actionId,
    );
    if (!legalAction || !actionIsCurrentlyAffordable(input, legalAction))
      return [];
    const debit = runnerStartAdvancementDebitSignal(
      input,
      candidate,
      legalAction,
    );
    if (debit) return [debit];
    const fortLastIceLoop = fortLastIceLoopSignal(input, candidate, legalAction);
    if (fortLastIceLoop) return [fortLastIceLoop];
    const fortTrashProtection = fortTrashProtectionSignal(input, candidate, legalAction);
    if (fortTrashProtection) return [fortTrashProtection];
    const rdExchange = encounterRdExchangeSignal(
      input,
      candidate,
      legalAction,
      defenseNeeds,
    );
    if (rdExchange) return [rdExchange];
    const cyberPsychosis = runnerCyberPsychosisPressureSignal(input, candidate, legalAction);
    if (cyberPsychosis) return [cyberPsychosis];
    const localInstallDie = localInstallDieSignal(input, candidate, legalAction);
    if (localInstallDie) return [localInstallDie];
    const damageControl = damageControlActionSignal(
      input,
      candidate,
      legalAction,
    );
    if (damageControl) return [damageControl];
    const markedProgram = markedProgramTrashSignal(input, candidate, legalAction);
    if (markedProgram) return [markedProgram];
    const drawPressure = runnerDrawPressureSignal(input, candidate, legalAction);
    if (drawPressure) return [drawPressure];
    const recall = runnerStackRecallPlaySignal(input, candidate, legalAction);
    if (recall) return [recall];
    const publicZone = runnerPublicZoneDisruptionSignal(
      input,
      candidate,
      legalAction,
    );
    if (publicZone) return [publicZone];
    const titleRecall = runnerTitleRecallSignal(input, candidate, legalAction);
    if (titleRecall) return [titleRecall];
    const negotiated = negotiatedPunishPlaySignal(
      input,
      candidate,
      legalAction,
    );
    if (negotiated) return [negotiated];
    const runQuotaPressure = runnerRunQuotaPressureSignal(
      input,
      candidate,
      legalAction,
    );
    if (runQuotaPressure) return [runQuotaPressure];
    const resourceProfile = corpResourceTrashOperationProfile(
      candidate.sourceDefinitionId,
    );
    if (
      resourceProfile &&
      (!resourceProfile.runnerTagRequired || runnerTagged) &&
      legalAction.type === "play_operation" &&
      legalAction.source === candidate.sourceCardInstanceId &&
      legalAction.payload?.cardId === legalAction.source &&
      input.playerView.own.gripOrHq.some(
        (card) =>
          card.known &&
          card.instanceId === legalAction.source &&
          card.definitionId === candidate.sourceDefinitionId,
      )
    ) {
      const targetSlotIds = corpResourceTrashTargetSlots(
        input,
        resourceProfile,
      );
      if (!targetSlotIds?.length) return [];
      return [
        {
          campaignId: compactCampaignId({
            ownerModuleId: "corp.punish_campaign",
            objectiveKey: `resource-trash-operation:${legalAction.source}`,
          }),
          identity: {
            ownerModuleId: "corp.punish_campaign",
            objectiveKey: `resource-trash-operation:${legalAction.source}`,
          },
          phase: "damage",
          sourceDefinitionIds: [candidate.sourceDefinitionId!],
          actionIds: [candidate.actionId],
          initiatingSemanticActionType: candidate.semanticActionType,
          feasible: true,
          guarantee: "robust_but_reactive",
          visibleTerminalProjection: false,
          priorityClass: "P4",
          value: 200 * targetSlotIds.length,
          evidenceCode: resourceProfile.runnerTagRequired
            ? "corp_engine_legal_tagged_resource_multi_trash"
            : "corp_engine_legal_resource_trash_after_runs",
          resourceTrashChoiceBinding: {
            sourceActionId: legalAction.actionId,
            selectedAtStateVersion: input.playerView.stateVersion,
            sourceCardInstanceId: legalAction.source,
            sourceDefinitionId: candidate.sourceDefinitionId!,
            targetSlotIds,
          },
        },
      ];
    }
    const sourceTrash = currentCorpSourceResourceTrash(input, legalAction);
    if (
      (candidate.semanticActionType === "tag.trash_runner_resource" ||
        candidate.semanticActionType === "tag.return_runner_resource") &&
      (runnerTagged || sourceTrash)
    ) {
      const targetId =
        sourceTrash?.target.instanceId ??
        candidateTargetIds(candidate)[0] ??
        (typeof legalAction.payload?.targetCardId === "string"
          ? legalAction.payload.targetCardId
          : undefined);
      if (
        !targetId ||
        removingAgendaLockWouldGiveRunnerVictory(
          input,
          legalAction,
          targetId,
        ) ||
        (candidate.semanticActionType === "tag.trash_runner_resource" &&
          corpRemovalWouldLeaveSameTrashShield(input, targetId))
      )
        return [];
      const target = input.playerView.opponent.rig?.find(
        (card) => card.instanceId === targetId,
      );
      if (!target) return [];
      const storedValue = Object.values(target.counters ?? {}).reduce(
        (sum, amount) => sum + Math.max(0, amount),
        0,
      );
      const objectiveKey = sourceTrash
        ? `resource-source-trash:${targetId}`
        : `resource-trash:${targetId}`;
      return [
        {
          campaignId: compactCampaignId({
            ownerModuleId: "corp.punish_campaign",
            objectiveKey,
          }),
          identity: {
            ownerModuleId: "corp.punish_campaign",
            objectiveKey,
          },
          phase: "damage",
          sourceDefinitionIds: sourceTrash ? [sourceTrash.definitionId] : [],
          actionIds: [candidate.actionId],
          initiatingSemanticActionType: candidate.semanticActionType,
          feasible: true,
          guarantee:
            sourceTrash && !sourceTrash.rule.trashCannotBePrevented
              ? "robust_but_reactive"
              : "visible_state_forced",
          visibleTerminalProjection: false,
          value:
            sourceTrash?.rule.kind === "corp_return_installed_runner_resource"
              ? 230 + storedValue * 15 - sourceTrash.rule.cost.credits * 12
              : 400 + storedValue * 20,
          evidenceCode: sourceTrash
            ? sourceTrash.rule.kind === "corp_return_installed_runner_resource"
              ? "corp_engine_legal_paid_source_resource_return"
              : "corp_engine_legal_paid_source_resource_trash"
            : storedValue > 0
              ? "corp_tagged_runner_visible_credit_bank_trash"
              : "corp_tagged_runner_visible_resource_trash",
        },
      ];
    }
    if (
      (candidate.semanticActionType !== "install.card" &&
        candidate.semanticActionType !== "corp_window.rez") ||
      candidateIsVisibleCorpIceInstall(input, candidate) ||
      candidateIsVisibleCorpAgendaInstall(input, candidate) ||
      legalAction.type === "rez_ice" ||
      !corpPunishCandidateHasVisibleEffect(input, candidate)
    )
      return [];

    const profile = getStructuredTagPunishProfileForCard(
      candidate.sourceDefinitionId,
    );
    const preparation = corpInstalledPunishPreparationEffects(
      candidate.sourceDefinitionId,
    );
    if (!preparation) return [];
    const preparesTagSource =
      preparation.tagSource && profile?.tagSource === true;
    const tagPunishPayoff =
      preparation.taggedPayoff &&
      profile?.payoff === true &&
      profile.requiresRunnerTagged;
    const targetBoundTraceSupport =
      preparation.traceSupport &&
      corpDefinitionIsTraceSupport(candidate.sourceDefinitionId) &&
      corpTraceSupportTargetHasVisibleTraceSource(input, candidate);
    function exclude(reason: string): CorpPunishCampaignSignal[] {
      observe?.push({
        module: "corp.punish_campaign",
        subject: candidate.sourceCardInstanceId ?? candidate.actionId,
        action: candidate.actionId,
        reason,
        retained: false,
      });
      return [];
    }
    if (
      !preparesTagSource &&
      !tagPunishPayoff &&
      !(targetBoundTraceSupport && visibleTagSource)
    )
      return exclude("punish_no_supported_trigger");
    if (tagPunishPayoff && !runnerTagged) return exclude("punish_missing_tag");
    if (
      profile?.requiresScoredAgenda &&
      (input.playerView.own.scoreArea.length === 0 ||
        scorelineFeasibility?.remainingMandatoryDraws === 0)
    )
      return exclude("punish_no_score_payment_window");
    if (
      scorelineFeasibility?.feasible === true &&
      scorelineFeasibility.currentAgendaPoints >=
        scorelineFeasibility.pointsToWin - 1
    )
      return exclude("punish_score_preferred");
    if (
      corpPunishPreparationConflictsScoreServer(
        input,
        candidate,
        reservedScoreServerIds,
      )
    )
      return exclude("punish_score_server_reserved");
    if (
      corpStrategicFundingPhaseBlocksPreparation(input, candidate, legalAction)
    )
      return exclude("punish_funding_reserve");

    if (
      candidate.semanticActionType === "install.card" &&
      ((corpInstallTargetProfileHasPurpose(
        candidate,
        "establish_tag_source_in_protected_empty_remote",
      ) &&
        !corpProtectedEmptyRemoteTagSourcePlacementIsPreferred(
          input,
          candidate,
        )) ||
        (targetBoundTraceSupport &&
          corpInstallTargetProfileHasPurpose(
            candidate,
            "establish_fort_trace_support",
          ) &&
          !corpFortTraceSupportPlacementIsPreferred(input, candidate)))
    )
      return exclude("punish_placement_preference");
    // A replacement in the same main slot adds no tag source. An install
    // in a separate fort remains a distinct preparation for the same card.
    if (
      preparesTagSource &&
      legalAction.type === "install_card" &&
      legalAction.payload?.rootReplacement === "asset_to_asset" &&
      input.playerView.servers
        .find((server) => server.id === legalAction.payload?.serverId)
        ?.root.some(
          (card) =>
            card.known &&
            card.type === "asset" &&
            card.definitionId === candidate.sourceDefinitionId,
        )
    )
      return exclude("punish_replaces_same_source");

    const stableSourceId =
      candidate.sourceCardInstanceId ?? candidate.sourceDefinitionId;
    const stablePurpose = preparesTagSource
      ? "tag-source"
      : tagPunishPayoff
        ? "tag-payoff"
        : targetBoundTraceSupport
          ? "trace-support"
          : undefined;
    if (!stableSourceId || !stablePurpose) return [];
    const value = profile?.requiresScoredAgenda
      ? 180
      : scorelineFeasibility?.deadline === "current_turn_only"
        ? 220
        : 150;
    return [
      {
        campaignId: compactCampaignId({
          ownerModuleId: "corp.punish_campaign",
          objectiveKey: `prepare:${stableSourceId}:${stablePurpose}`,
        }),
        identity: {
          ownerModuleId: "corp.punish_campaign",
          objectiveKey: `prepare:${stableSourceId}:${stablePurpose}`,
        },
        phase: "prepare",
        sourceDefinitionIds: candidate.sourceDefinitionId
          ? [candidate.sourceDefinitionId]
          : [],
        actionIds: [candidate.actionId],
        initiatingSemanticActionType: candidate.semanticActionType,
        feasible: true,
        guarantee: "robust_but_reactive",
        visibleTerminalProjection: false,
        ...(profile === undefined ? { priorityClass: "P5" as const } : {}),
        value,
        evidenceCode: profile
          ? `tag_punish_ontology_prepare:${candidate.sourceDefinitionId}`
          : `visible_prepare_action`,
      },
    ];
  });
}

export function corpDefinitionSupportsPunishPlan(
  definitionId: number | undefined,
): boolean {
  if (!definitionId) return false;
  const hint = AI_HINTS_BY_CARD.get(definitionId);
  return (
    getStructuredTagPunishProfileForCard(definitionId) !== undefined ||
    hint?.lineSupport?.includes("corp.tag_trace_punish") === true ||
    hint?.strategyAnchors?.includes("corp.tag_trace_punish") === true
  );
}

export function corpConditionalPunishTagSourceHasNoVisiblePayoff(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  const exactTagSource = candidate.functionalEffects?.some(
    (effect) => effect.kind === "tag_source" && effect.scope === "runner",
  );
  if (exactTagSource !== true) return false;
  return ![...visibleOwnDefinitionIds(input)].some((definitionId) => {
    const profile = getStructuredTagPunishProfileForCard(definitionId);
    return (
      profile?.payoff === true &&
      (profile.requiresRunnerTagged ||
        (input.playerView.own.scoreArea.some(
          (card) => card.definitionId === definitionId,
        ) &&
          AI_HINTS_BY_CARD.get(definitionId)?.effects?.some(
            (effect) => effect.firstTagReceiptDamage,
          )))
    );
  });
}

export function corpPunishQuoteRequestExists(input: AiDecisionInput): boolean {
  // A validated reply also proves discovery when the Engine could not
  // certify the effect. Without a reply, share discovery for this input only.
  const quotes = input.playerView.corpPunishRouteQuoteSet;
  if (quotes && (quotes.routes.length > 0 || quotes.incompleteReasons.length > 0))
    return true;
  return decisionDerivedValue(input, corpPunishQuoteRequestExists, () =>
    buildBoundedCorpPunishRouteRequests(input).length > 0,
  );
}

function corpPunishCandidateHasVisibleEffect(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  if (!candidate.sourceDefinitionId) return true;
  const hint = AI_HINTS_BY_CARD.get(candidate.sourceDefinitionId);
  const runnerCreditPunish = hint?.effects?.some(
    (effect) =>
      effect.scope === "runner" &&
      effect.resource === "credits" &&
      (effect.kind === "counter_economy" ||
        effect.kind === "tag_punish_payoff"),
  );
  if (!runnerCreditPunish) return true;
  const hasIndependentVisiblePayoff = hint?.effects?.some(
    (effect) =>
      !(
        effect.scope === "runner" &&
        effect.resource === "credits" &&
        (effect.kind === "counter_economy" ||
          effect.kind === "tag_punish_payoff")
      ),
  );
  return (
    input.playerView.opponent.credits > 0 ||
    hasIndependentVisiblePayoff === true
  );
}
