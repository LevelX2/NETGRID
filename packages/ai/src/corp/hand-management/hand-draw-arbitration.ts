import {
  corpEconomyPriorityClass,
  economyImmediateOperationStepValue,
  economyOperationThresholdStepValue,
} from "../economy/economy-evaluation";
import { corpGenericDefensePriorityClass } from "../../plans/corp-defense-funding-contract";
import { corpScorePriorityClass } from "../score/corp-score-priority";
import { corpScoreProjectAssessmentIsUnknown } from "../score/score-project-signals";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { type AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";

import { type CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  currentCorpSearchDrawIncome,
  exactCurrentBasicCorpDrawCandidate,
  exactCurrentCorpDrawAdmissionProjection,
} from "../../runtime/corp-draw-action-facts";
import {
  assessCorpDrawAdmission,
  type CorpDrawAdmissionAssessment,
  type CorpDrawAdmissionPriority,
  type CorpDrawCapacityReleaseRoute,
} from "../../runtime/corp-draw-admission";
import {
  type CorpHandDomainRouteClaimInput,
  type CorpHandInventoryFacts,
} from "./hand-inventory-facts";
import { handReleaseCapacity, requiredHandCards } from "./hand-reserve";
import { corpHandPriorityClass } from "./hand-management-plan-module";
import { corpDefenseSignalOwnsAction } from "../defense/defense-discovery-support";
import { corpTerminalCentralDrawFundingHead } from "../defense/terminal-central-draw-funding";

export function corpHandDomainRouteClaims(
  domain: CorpPlanDomain,
): CorpHandDomainRouteClaimInput[] {
  const claims: CorpHandDomainRouteClaimInput[] = [];
  const add = (claim: {
    ownerModuleId: `corp.${string}`;
    dedupeKey: string;
    actionIds?: readonly string[];
    sourceInstanceIds?: readonly (string | undefined)[];
    readiness: CorpHandDomainRouteClaimInput["readiness"];
    evidenceCode: string;
    parentNeedId?: string;
  }) => {
    claims.push({
      ownerModuleId: claim.ownerModuleId,
      planInstanceId: planInstanceIdForProposal({
        moduleId: claim.ownerModuleId,
        dedupeKey: claim.dedupeKey,
      }),
      ...(claim.parentNeedId ? { parentNeedId: claim.parentNeedId } : {}),
      readiness: claim.readiness,
      actionIds: [...new Set(claim.actionIds ?? [])].sort(),
      sourceInstanceIds: [
        ...new Set(
          (claim.sourceInstanceIds ?? []).filter(
            (instanceId): instanceId is string => Boolean(instanceId),
          ),
        ),
      ].sort(),
      evidenceCode: claim.evidenceCode,
    });
  };

  for (const signal of domain.scoreProjects) {
    const actionIds = signal.actionIds ?? [];
    add({
      ownerModuleId: "corp.score_agenda",
      dedupeKey: signal.projectId,
      actionIds,
      sourceInstanceIds: [
        signal.agendaInstanceId,
        signal.setupNeed?.sourceCardInstanceId,
        signal.counterBank?.sourceCardInstanceId,
      ],
      readiness:
        signal.feasible && actionIds.length > 0
          ? "executable_now"
          : (signal.fundingGap ?? 0) > 0
            ? "executable_with_support"
            : corpScoreProjectAssessmentIsUnknown(signal)
              ? "assessment_unknown"
              : "blocked",
      evidenceCode: signal.evidenceCode,
      ...(signal.setupNeed?.needId
        ? { parentNeedId: signal.setupNeed.needId }
        : {}),
    });
  }
  for (const signal of domain.economyNeeds) {
    const sourceInstanceId =
      "sourceInstanceId" in signal ? signal.sourceInstanceId : undefined;
    const supportRequired = "gap" in signal && signal.gap > 0;
    add({
      ownerModuleId: "corp.economy",
      dedupeKey: signal.needId,
      actionIds: signal.actionIds,
      sourceInstanceIds: [sourceInstanceId],
      readiness:
        signal.actionIds.length > 0
          ? "executable_now"
          : supportRequired
            ? "executable_with_support"
            : "blocked",
      evidenceCode: signal.evidenceCode,
      ...("parentNeedId" in signal && signal.parentNeedId
        ? { parentNeedId: signal.parentNeedId }
        : {}),
    });
  }
  for (const signal of domain.defenseNeeds) {
    const actionIds =
      signal.kind === "generic" ? (signal.actionIds ?? []) : [signal.actionId];
    const sourceInstanceId =
      signal.kind === "score_protection_install" ||
      signal.kind === "score_protection_staging_install"
        ? signal.sourceCardInstanceId
        : undefined;
    add({
      ownerModuleId: "corp.defend_servers",
      dedupeKey: "server-defense-portfolio",
      actionIds,
      sourceInstanceIds: [sourceInstanceId],
      readiness: actionIds.length > 0 ? "executable_now" : "blocked",
      evidenceCode: signal.evidenceCode,
      ...(signal.kind !== "generic"
        ? { parentNeedId: signal.parentNeedId }
        : {}),
    });
  }
  for (const signal of domain.punishCampaigns) {
    const actionIds = [
      ...(signal.actionIds ?? []),
      ...(signal.routeContract?.currentHeadActionId
        ? [signal.routeContract.currentHeadActionId]
        : []),
    ];
    add({
      ownerModuleId: "corp.punish_campaign",
      dedupeKey: signal.campaignId,
      actionIds,
      readiness:
        signal.feasible && actionIds.length > 0
          ? "executable_now"
          : signal.routeContract && signal.routeContract.fundingGap > 0
            ? "executable_with_support"
            : "blocked",
      evidenceCode: signal.evidenceCode,
      ...(signal.routeContract?.executionNeedId
        ? { parentNeedId: signal.routeContract.executionNeedId }
        : {}),
    });
  }
  for (const signal of domain.ambushes) {
    add({
      ownerModuleId: "corp.ambush_and_bluff",
      dedupeKey: signal.ambushId,
      actionIds: signal.actionIds,
      sourceInstanceIds: [signal.sourceInstanceId],
      readiness:
        signal.actionIds.length > 0 && signal.affordableOrSupportable
          ? "executable_now"
          : !signal.affordableOrSupportable
            ? "executable_with_support"
            : "blocked",
      evidenceCode: signal.evidenceCode,
    });
  }
  for (const signal of domain.handManagement) {
    const { actionIds } = signal;
    add({
      ownerModuleId: "corp.hand_and_agenda_management",
      dedupeKey: signal.handPlanId,
      actionIds,
      sourceInstanceIds: [signal.sourceInstanceId],
      readiness:
        signal.routeAllowed === false
          ? "blocked"
          : actionIds.length > 0
            ? "executable_now"
            : "blocked",
      evidenceCode: signal.evidenceCode,
      ...(signal.parentNeedId ? { parentNeedId: signal.parentNeedId } : {}),
    });
  }
  return claims;
}

export function arbitrateCorpHandConversionBeforeDraw(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  domain: CorpPlanDomain,
  facts: CorpHandInventoryFacts,
): CorpPlanDomain {
  let releaseRoutes: CorpDrawCapacityReleaseRoute[] | undefined;
  const assessments: CorpDrawAdmissionAssessment[] = [];
  let capacity: ReturnType<typeof handReleaseCapacity> | undefined;
  const consequenceFacts = {
    knownAgendaCount: facts.pressure.agendaCount,
    remainingDeckCardsBeforeDraw: input.playerView.own.stackOrRdCount,
  };
  const assess = (params: {
    routeId: string;
    ownerModuleId: CorpDrawAdmissionAssessment["ownerModuleId"];
    actionId: string;
    purpose: CorpDrawAdmissionAssessment["purpose"];
    priorityClass: CorpDrawAdmissionPriority;
    remainingAttempts: 0 | 1;
    parentProvidesExactSameTurnCapacityRelease?: boolean;
    terminalNeedBeforeMandatoryDraw?: boolean;
    possibleMatchpointAfterMandatoryDraw?: boolean;
    currentFundingHeadActionId?: string;
    punishSearch?: NonNullable<
      Parameters<typeof assessCorpDrawAdmission>[0]["punishSearch"]
    >;
  }) => {
    const candidate = candidates.find(
      (entry) => entry.actionId === params.actionId,
    );
    const drawProjection = candidate
      ? exactCurrentCorpDrawAdmissionProjection(input, candidate)
      : undefined;
    const consumption = candidate?.economyProjection?.cardsConsumed;
    const source =
      consumption === 1 ? candidate?.sourceCardInstanceId : undefined;
    const income =
      candidate && drawProjection
        ? currentCorpSearchDrawIncome(input, candidate, drawProjection)
        : undefined;
    const cost = candidate?.costProfile.creditCost;
    capacity ??= handReleaseCapacity(input, requiredHandCards(domain));
    const { available } = capacity(
      source,
      income !== undefined && cost !== undefined ? income - cost : undefined,
    );
    const knownNonAgendaCleanupCandidates = Math.max(
      0,
      available -
        (drawProjection?.hqCardsRecycledBeforeDrawCount ?? 0) -
        (source === undefined &&
        consumption !== undefined &&
        Number.isSafeInteger(consumption) &&
        consumption > 0
          ? consumption
          : 0),
    );
    const assessment = assessCorpDrawAdmission({
      ...params,
      handSize: facts.pressure.handSize,
      maximumHandSize: facts.pressure.maximumHandSize,
      currentClicks: input.playerView.own.clicks,
      drawProjection,
      capacityReleaseRoutes: (releaseRoutes ??=
        corpExactHandCapacityReleaseRoutes(input, candidates, domain, facts)),
      parentProvidesExactSameTurnCapacityRelease:
        params.parentProvidesExactSameTurnCapacityRelease ?? false,
      consequenceFacts: {
        ...consequenceFacts,
        mandatoryBaseDrawCount:
          drawProjection?.mandatoryBaseDrawCount ??
          input.playerView.corpMandatoryBaseDrawQuote?.baseCount,
        mandatoryGrossDrawCount:
          drawProjection?.mandatoryGrossDrawCount ??
          input.playerView.corpMandatoryGrossDrawCount,
        safeDiscardCandidateCount: knownNonAgendaCleanupCandidates,
        terminalNeedBeforeMandatoryDraw:
          params.terminalNeedBeforeMandatoryDraw ?? false,
      },
    });
    assessments.push(assessment);
    return assessment.disposition === "admitted";
  };

  const currentFundingByDeferredDraw = new Map(
    domain.economyNeeds.flatMap((signal) => {
      if (signal.kind !== "parent_funding") return [];
      const route = signal.fundingRouteAssessment;
      const deferral = route?.scoreProtectionDrawDeferral;
      return deferral?.stateVersion === input.playerView.stateVersion &&
        route?.headActionId &&
        signal.actionIds.includes(route.headActionId)
        ? [[deferral.defenseId, route.headActionId] as const]
        : [];
    }),
  );
  const basicDraw = candidates.find((candidate) =>
    exactCurrentBasicCorpDrawCandidate(input, candidate),
  );
  const defenseNeeds: CorpPlanDomain["defenseNeeds"] =
    domain.defenseNeeds.flatMap((signal): CorpPlanDomain["defenseNeeds"] => {
      if (signal.kind === "score_protection_draw") {
        const currentFundingHead = currentFundingByDeferredDraw.get(
          signal.defenseId,
        );
        return assess({
          routeId: signal.defenseId,
          ownerModuleId: "corp.defend_servers",
          actionId: signal.actionId,
          purpose: "score_defense_answer_search",
          priorityClass: signal.delegatedPriorityClass,
          remainingAttempts: signal.drawAttemptState.remainingAttempts,
          parentProvidesExactSameTurnCapacityRelease:
            signal.cleanupReplacementDraw === true,
          terminalNeedBeforeMandatoryDraw:
            signal.delegatedPriorityClass === "P1" ||
            signal.delegatedPriorityClass === "P2",
          ...(currentFundingHead
            ? { currentFundingHeadActionId: currentFundingHead }
            : {}),
        })
          ? [signal]
          : [];
      }
      if (
        signal.kind !== "generic" ||
        signal.phase !== "draw_for_ice" ||
        !signal.actionIds ||
        signal.actionIds.length === 0
      ) {
        return [signal];
      }
      const fundingHead =
        basicDraw && signal.actionIds.includes(basicDraw.actionId)
          ? corpTerminalCentralDrawFundingHead(input, signal, domain)
          : undefined;
      const admittedActionIds = signal.actionIds.filter((actionId) =>
        assess({
          routeId: `${signal.defenseId}:${actionId}`,
          ...(fundingHead && actionId === basicDraw?.actionId
            ? { currentFundingHeadActionId: fundingHead }
            : {}),
          ownerModuleId: "corp.defend_servers",
          actionId,
          purpose: "central_defense_answer_search",
          priorityClass: corpGenericDefensePriorityClass([signal]),
          remainingAttempts: signal.drawAttemptState?.remainingAttempts ?? 0,
          terminalNeedBeforeMandatoryDraw:
            signal.urgent === true && signal.centralPressure === "terminal",
        }),
      );
      return [{ ...signal, actionIds: admittedActionIds }];
    });
  const handManagement = domain.handManagement.map((signal) => {
    if (signal.phase === "search_agenda") {
      return {
        ...signal,
        actionIds: signal.actionIds.filter((actionId) =>
          assess({
            routeId: signal.handPlanId,
            ownerModuleId: "corp.hand_and_agenda_management",
            actionId,
            purpose: "agenda_search",
            possibleMatchpointAfterMandatoryDraw:
              signal.searchDraw.possibleMatchpointAfterMandatoryDraw,
            priorityClass: corpHandPriorityClass(signal),
            remainingAttempts: 1,
          }),
        ),
      };
    }
    if (signal.phase !== "draw_for_plan" || signal.actionIds.length === 0) {
      return signal;
    }
    const priorityClass = corpEffectiveHandPriorityClass(domain, signal);
    const need = signal.punishDrawNeed;
    if (!need) {
      throw new PlanResolutionFailure("missing_plan_module_coverage", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        unresolvedActionIds: signal.actionIds,
        owner: "plan_module",
        removalCondition:
          "Bind a Hand draw to the current Punish component need.",
      });
    }
    const punishSearch = {
      nextMandatoryDrawCount: need.nextMandatoryDrawCount,
      spareNonAgendaCount: input.playerView.own.gripOrHq.filter((card) => {
        if (
          !card.known ||
          !card.definitionId ||
          !card.type ||
          card.type === "agenda" ||
          need.protectedHqCardIds.includes(card.instanceId)
        )
          return false;
        const record = facts.records.find(
          (entry) => entry.sourceInstanceId === card.instanceId,
        );
        return (
          record !== undefined &&
          record.planningDisposition !== "assessment_unknown" &&
          !record.domainClaims.some(
            (claim) =>
              claim.readiness === "executable_now" ||
              claim.parentNeedId !== undefined,
          )
        );
      }).length,
      competingActionIds: corpPunishDrawCompetingActions(
        input,
        domain,
        defenseNeeds,
      ),
    };
    const admittedActionIds = signal.actionIds.filter((actionId) =>
      assess({
        routeId: `${signal.handPlanId}:${actionId}`,
        ownerModuleId: "corp.hand_and_agenda_management",
        actionId,
        purpose: "punish_component_search",
        priorityClass,
        remainingAttempts: signal.drawAttemptState?.remainingAttempts ?? 0,
        terminalNeedBeforeMandatoryDraw:
          priorityClass === "P1" || priorityClass === "P2",
        punishSearch,
      }),
    );
    return { ...signal, actionIds: admittedActionIds };
  });
  return {
    ...domain,
    defenseNeeds,
    handManagement,
    drawArbitrations: assessments.sort(
      (left, right) =>
        left.routeId.localeCompare(right.routeId) ||
        left.actionId.localeCompare(right.actionId),
    ),
  };
}

function corpPunishDrawCompetingActions(
  input: AiDecisionInput,
  domain: CorpPlanDomain,
  defenseNeeds: CorpPlanDomain["defenseNeeds"],
): string[] {
  return input.legalActions
    .filter(
      (action) =>
        actionMatchesCurrentDecision(input, action) &&
        (domain.scoreProjects.some(
          (signal) =>
            signal.feasible &&
            signal.agendaInstanceId &&
            signal.actionIds?.includes(action.actionId),
        ) ||
          defenseNeeds.some(
            (signal) =>
              corpDefenseSignalOwnsAction(signal, action.actionId) &&
              (signal.kind === "score_protection_terminal_install" ||
                signal.kind === "score_protection_install" ||
                signal.kind === "score_protection_staging_install" ||
                signal.kind === "score_protection_draw" ||
                (signal.kind === "generic" &&
                  (signal.urgent ||
                    signal.centralPressure === "acute" ||
                    signal.centralPressure === "terminal"))),
          )),
    )
    .map((action) => action.actionId)
    .sort();
}

function corpExactHandCapacityReleaseRoutes(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  domain: CorpPlanDomain,
  facts: CorpHandInventoryFacts,
): CorpDrawCapacityReleaseRoute[] {
  const routesByActionId = new Map<
    string,
    Omit<CorpDrawCapacityReleaseRoute, "clickCost" | "netHandDelta">
  >();
  for (const signal of domain.economyNeeds) {
    const priorityClass = corpEconomyPriorityClass(signal);
    const withinClassValue =
      signal.kind === "convert_immediate_operation"
        ? economyImmediateOperationStepValue(
            signal,
            input.playerView.own.corpCreditGainDebt ?? 0,
          )
        : signal.kind === "prepare_immediate_operation"
          ? economyOperationThresholdStepValue(signal)
          : 0;
    for (const actionId of signal.actionIds) {
      routesByActionId.set(actionId, {
        actionId,
        priorityClass,
        withinClassValue,
      });
    }
  }
  for (const signal of domain.defenseNeeds) {
    if (
      signal.kind !== "generic" ||
      signal.phase !== "install_ice" ||
      signal.installRoute?.progressKind !== "score_material_capacity_release"
    ) {
      continue;
    }
    for (const actionId of signal.actionIds ?? []) {
      if (routesByActionId.has(actionId)) continue;
      routesByActionId.set(actionId, {
        actionId,
        priorityClass: "P5",
        withinClassValue: signal.value,
      });
    }
  }
  for (const signal of domain.handManagement) {
    const priorityClass = corpEffectiveHandPriorityClass(domain, signal);
    for (const actionId of signal.actionIds ?? []) {
      if (routesByActionId.has(actionId)) continue;
      routesByActionId.set(actionId, {
        actionId,
        priorityClass,
        withinClassValue: signal.value,
      });
    }
  }
  return facts.records
    .flatMap((record) => record.actionHandDeltas)
    .flatMap((delta) => {
      if (delta.netHandDelta >= 0) return [];
      const route = routesByActionId.get(delta.actionId);
      const candidate = candidates.find(
        (entry) => entry.actionId === delta.actionId,
      );
      const legalActionCurrent = input.legalActions.some(
        (action) =>
          action.actionId === delta.actionId &&
          actionMatchesCurrentDecision(input, action),
      );
      if (
        !route ||
        !candidate ||
        !legalActionCurrent ||
        candidate.costProfile.costKnownStatus !== "known" ||
        candidate.costProfile.additionalCosts.length > 0 ||
        !Number.isSafeInteger(candidate.costProfile.clickCost) ||
        (candidate.costProfile.clickCost ?? 0) <= 0
      ) {
        return [];
      }
      return [
        {
          ...route,
          clickCost: candidate.costProfile.clickCost!,
          netHandDelta: delta.netHandDelta,
        },
      ];
    })
    .sort(
      (left, right) =>
        left.priorityClass.localeCompare(right.priorityClass) ||
        left.actionId.localeCompare(right.actionId),
    );
}

function corpEffectiveHandPriorityClass(
  domain: CorpPlanDomain,
  signal: CorpPlanDomain["handManagement"][number],
): CorpDrawAdmissionPriority {
  if (signal.parentPlanInstanceId) {
    const parent = domain.scoreProjects.find(
      (project) =>
        planInstanceIdForProposal({
          moduleId: "corp.score_agenda",
          dedupeKey: project.projectId,
        }) === signal.parentPlanInstanceId,
    );
    if (parent) return corpScorePriorityClass(parent);
  }
  return corpHandPriorityClass(signal);
}
