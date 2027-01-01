import { actionCreditCost } from "../../runtime/action-cost";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { isRemoteServerId } from "@netgrid/shared";
import { semanticCandidatesByAction } from "../../actions/semantic-candidate-index";
import { punishExecutionForAction } from "./punish-route-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { corpCentralRezShortfall } from "../defense/corp-defense-domain-signals";
import { currentCorpCreditObligation } from "../../plans/corp-credit-obligation";
import { corpAgendaSafekeepingCreditReserve } from "../defense/agenda-safekeeping-reserve";
import { readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  candidateTargets,
  state,
} from "../../plans/corp-tactical-module-support";
import type { PlanInstance } from "../../plans/plan-kernel-types";
import type {
  PlanMaterialization,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import type { CorpPunishCampaignSignal, PunishState } from "./punish-types";

export function corpPunishCampaignOwnsCandidate(
  signal: CorpPunishCampaignSignal,
  candidate: ActionSemanticCandidate,
): boolean {
  if (candidate.actorSide !== "corp") return false;
  const sourceDefinitionId = candidate.sourceDefinitionId;
  if (signal.routeContract) {
    if (candidate.stateVersion === undefined) return false;
    const current = punishExecutionForAction(
      signal,
      candidate.actionId,
      candidate.stateVersion,
    );
    return (
      !!current &&
      current.initiatingSemanticActionType === candidate.semanticActionType &&
      current.routeContract?.currentSourceInstanceId ===
        candidate.sourceCardInstanceId &&
      sourceDefinitionId !== undefined &&
      current.routeContract?.currentSourceDefinitionId === sourceDefinitionId
    );
  }
  if (
    !signal.feasible ||
    (signal.actionIds !== undefined &&
      !signal.actionIds.includes(candidate.actionId)) ||
    !punishCapability(signal).semanticActionTypes.includes(
      candidate.semanticActionType,
    )
  ) {
    return false;
  }
  return (
    signal.sourceDefinitionIds.length === 0 ||
    candidate.semanticActionType === "choice.resolve" ||
    (sourceDefinitionId !== undefined &&
      signal.sourceDefinitionIds.includes(sourceDefinitionId))
  );
}

/** Optional zero-click preparation is not a productive head when its exact
 * native payment would spend already proven protection funding. */
export function corpPunishPreparationCustodyRejection(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  signal: CorpPunishCampaignSignal,
  projects: readonly CorpScoreProjectSignal[],
  domain?: Pick<CorpPlanDomain, "centralDefenseAllocation">,
): string | undefined {
  if (
    input.side !== "corp" ||
    input.playerView.activeSide !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.own.clicks !== 0 ||
    input.playerView.pendingChoice ||
    input.playerView.run ||
    signal.phase !== "prepare" ||
    signal.routeContract ||
    signal.visibleTerminalProjection ||
    candidate.actionType !== "rez_card" ||
    candidate.semanticActionType !== "corp_window.rez" ||
    !corpPunishCampaignOwnsCandidate(signal, candidate)
  )
    return undefined;
  const priority = signal.priorityClass ?? "P4";
  const reserve = corpAgendaSafekeepingCreditReserve(input, projects, priority);
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const cost = candidate.costProfile;
  const credits = input.playerView.own.credits;
  if (
    !action ||
    !actionMatchesCurrentDecision(input, action) ||
    action.timingPoint !== "corp_action.main" ||
    action.type !== "rez_card" ||
    action.payload?.rootRez !== true ||
    action.source !== candidate.sourceCardInstanceId ||
    action.payload.cardId !== action.source ||
    typeof action.payload.serverId !== "string" ||
    cost.costKnownStatus !== "known" ||
    cost.clickCost !== 0 ||
    cost.additionalCosts.length !== 0 ||
    !Number.isSafeInteger(cost.creditCost) ||
    (cost.creditCost ?? 0) <= 0 ||
    action.costs.some((c) => Object.keys(c).some((k) => k !== "credits")) ||
    actionCreditCost(action) !==
      cost.creditCost
  )
    return undefined;
  const server = input.playerView.servers.find(
    (s) => s.id === action.payload?.serverId,
  );
  const source = server?.root.find(
    (c) => c.instanceId === action.source && c.known && !c.rezzed,
  );
  if (
    !server ||
    !source ||
    source.definitionId === undefined ||
    source.definitionId !== candidate.sourceDefinitionId
  )
    return undefined;
  const own = input.playerView.own;
  const definition = planningCardByDefinitionId(source.definitionId);
  // Same current discretionary central claim as the TurnPlanner. Only an
  // ordinary independent paid root rez with no immediate effect or alternate
  // money source can use the native credit price alone.
  if (
    domain &&
    !["P1", "P2", "P3"].includes(priority) &&
    candidate.stateVersion === input.playerView.stateVersion &&
    isRemoteServerId(server.id) &&
    credits >= cost.creditCost! &&
    (own.installRezOnlyCredits ?? 0) === 0 &&
    (own.corpCreditGainDebt ?? 0) === 0 &&
    currentCorpCreditObligation(input) === undefined &&
    (definition?.cardType === "asset" || definition?.cardType === "upgrade") &&
    !definition.engine.variableRez &&
    !definition.engine.rezTargetBinding &&
    !definition.engine.lifecycle?.on_rez?.length &&
    cost.paidBy === "corp" &&
    candidate.economyProjection?.kind === "non_economy" &&
    candidate.economyProjection.creditRestriction === "general" &&
    candidate.economyProjection.creditCost === cost.creditCost &&
    candidate.economyProjection.clickCost === 0 &&
    (candidate.economyProjection.grossLiquidCreditGain ?? 0) === 0 &&
    (candidate.economyProjection.netLiquidCreditGain ?? 0) <= 0 &&
    !action.costs.some(
      (entry) => !Number.isSafeInteger(entry.credits) || entry.credits! < 0,
    ) &&
    !candidate.economyProjection.restrictedCreditPayout &&
    corpCentralRezShortfall(
      input,
      domain.centralDefenseAllocation,
      { credits: credits - cost.creditCost!, clicks: 0, corpCreditGainDebt: 0 },
      {
        kind: "discretionary_head",
        protectTax: false,
        paidIceInstanceId: action.source,
      },
    )
  )
    return "corp_punish_preparation_spends_terminal_central_reserve";

  if (
    reserve === undefined ||
    reserve <= 0 ||
    credits - cost.creditCost! >= Math.min(credits, reserve)
  )
    return undefined;
  const held = projects.filter(
    (p) => p.phase === "hold_safekept_agenda" && p.safekeeping,
  );
  // A preparation on the protected fort or a changed receiver quote needs a
  // new Defense assessment, not an ordinary independent payment rejection.
  if (!held.length || held.some((p) => p.serverId === server?.id))
    return undefined;
  const quote = readCorpActionRiskProjection(input, action);
  if (
    !quote.complete ||
    quote.projectedView.own.credits !== credits - cost.creditCost! ||
    quote.projectedView.own.clicks !== 0 ||
    quote.projectedView.pendingChoice ||
    !quote.projectedView.servers
      .find((s) => s.id === server?.id)
      ?.root.some(
        (c) =>
          c.instanceId === source.instanceId &&
          c.definitionId === source.definitionId &&
          c.rezzed,
      )
  )
    return undefined;
  for (const project of held) {
    const before = input.playerView.servers.find(
      (s) => s.id === project.serverId,
    );
    const after = quote.projectedView.servers.find(
      (s) => s.id === project.serverId,
    );
    if (
      !before?.root.some((c) => c.instanceId === project.agendaInstanceId) ||
      !after?.root.some((c) => c.instanceId === project.agendaInstanceId)
    )
      return undefined;
    for (const selected of project.safekeeping!.protection.selectedRezCosts) {
      const current = before.ice.find(
        (c) => c.instanceId === selected.iceInstanceId,
      )?.effectiveRezCostQuote;
      const next = after.ice.find(
        (c) => c.instanceId === selected.iceInstanceId,
      )?.effectiveRezCostQuote;
      if (
        !current?.complete ||
        !next?.complete ||
        current.expiresAtStateVersion !== input.playerView.stateVersion ||
        next.expiresAtStateVersion !== quote.projectedView.stateVersion ||
        current.cardId !== selected.iceInstanceId ||
        next.cardId !== selected.iceInstanceId ||
        current.targetServerId !== project.serverId ||
        next.targetServerId !== project.serverId ||
        current.finalCredits !== selected.credits ||
        next.finalCredits !== selected.credits ||
        current.mandatoryAdditionalCosts.agendaPoints !==
          selected.agendaPoints ||
        next.mandatoryAdditionalCosts.agendaPoints !== selected.agendaPoints
      )
        return undefined;
    }
  }
  return "corp_punish_preparation_spends_agenda_custody_reserve";
}

export function punishMaterialization(
  instance: PlanInstance,
  context: PlanSchedulerContext,
): PlanMaterialization {
  const current = state<PunishState>(instance);
  const next = current.signal.routeContract
    ? undefined
    : punishNextCapability(current.signal.phase);
  return {
    step: {
      stepId: `${instance.instanceId}:${current.signal.phase}`,
      capability: punishCapability(current.signal),
      purpose: `Execute punish phase ${current.signal.phase}.`,
    },
    candidates: punishCandidates(context, current.signal),
    ...(next
      ? {
          continuation: {
            continuationId: `${instance.instanceId}:branch`,
            trigger: "outcome_observed" as const,
            nextCapability: next,
            target: { kind: "player" as const, id: "runner" },
            purpose:
              "Continue only after observing tag, prevention or damage outcome.",
          },
        }
      : {}),
  };
}

function punishCapability(signal: CorpPunishCampaignSignal) {
  if (signal.startTagRollChoice)
    return {
      capabilityId: "resolve_optional_start_tag_roll",
      semanticActionTypes: ["choice.resolve"],
    };
  if (signal.stackRecallChoice)
    return {
      capabilityId: "resolve_runner_stack_recall",
      semanticActionTypes: ["choice.resolve"],
    };
  if (signal.negotiatedChoice)
    return {
      capabilityId: "resolve_negotiated_exchange",
      semanticActionTypes: ["choice.resolve"],
    };
  if (signal.fortTrashDamageChoice)
    return {
      capabilityId: "resolve_fort_trash_damage",
      semanticActionTypes: ["choice.resolve"],
    };
  if (signal.optionalTraceChoice)
    return {
      capabilityId: "resolve_optional_trace",
      semanticActionTypes: ["choice.resolve"],
    };
  if (signal.executionAlternatives) {
    const routes = [signal, ...signal.executionAlternatives];
    return {
      capabilityId: signal.routeContract!.executionNeedId,
      semanticActionTypes: [
        ...new Set(routes.map((r) => r.initiatingSemanticActionType!)),
      ],
      requiredSourceDefinitionIds: [
        ...new Set(routes.flatMap((r) => r.sourceDefinitionIds)),
      ],
    };
  }
  if (signal.routeContract?.currentHeadActionId) {
    return {
      capabilityId: `execute_punish_route:${signal.routeContract.routeId}:${signal.routeContract.currentHeadStepId ?? "head"}`,
      semanticActionTypes: signal.initiatingSemanticActionType
        ? [signal.initiatingSemanticActionType]
        : [],
      ...(signal.sourceDefinitionIds.length > 0
        ? { requiredSourceDefinitionIds: signal.sourceDefinitionIds }
        : {}),
    };
  }
  const phaseSemantic = {
    prepare: ["install.card", "corp_window.rez", "play.corp_operation"],
    watch_window: [],
    assemble_components: [],
    fund: ["economy.gain_credit"],
    trace: ["trace.initiate", "choice.resolve"],
    tag: ["tag.apply", "choice.resolve"],
    damage: ["damage.net", "damage.meat", "choice.resolve"],
    kill: ["damage.net", "damage.meat"],
  }[signal.phase];
  const semantic = [
    ...new Set([
      ...phaseSemantic,
      ...(signal.initiatingSemanticActionType
        ? [signal.initiatingSemanticActionType]
        : []),
    ]),
  ];
  return {
    capabilityId: `punish_${signal.phase}`,
    semanticActionTypes: semantic,
    ...(signal.sourceDefinitionIds.length > 0
      ? { requiredSourceDefinitionIds: signal.sourceDefinitionIds }
      : {}),
  };
}

function punishNextCapability(phase: CorpPunishCampaignSignal["phase"]) {
  if (phase === "trace")
    return {
      capabilityId: "resolve_trace_tag",
      semanticActionTypes: ["tag.apply", "choice.resolve"],
    };
  if (phase === "tag")
    return {
      capabilityId: "convert_tag_damage",
      semanticActionTypes: ["damage.net", "damage.meat"],
    };
  if (phase === "damage")
    return {
      capabilityId: "resolve_damage_outcome",
      semanticActionTypes: ["choice.resolve"],
    };
  return undefined;
}

export function punishCandidates(
  context: PlanSchedulerContext,
  signal: CorpPunishCampaignSignal,
): PlanMaterialization["candidates"] {
  if (signal.routeContract) {
    const index = semanticCandidatesByAction(
      context.input,
      context.actionCandidates,
    );
    return [signal, ...(signal.executionAlternatives ?? [])].flatMap(
      (current) => {
        const id = current.routeContract?.currentHeadActionId;
        if (
          !id ||
          current.routeContract?.quoteStateVersion !==
            context.input.playerView.stateVersion
        )
          return [];
        return (index.get(id) ?? [])
          .filter((candidate) =>
            corpPunishCampaignOwnsCandidate(current, candidate),
          )
          .map((candidate) => ({ candidate, stepValue: current.value }));
      },
    );
  }
  return context.actionCandidates
    .filter(
      (candidate) =>
        corpPunishCampaignOwnsCandidate(signal, candidate) &&
        !corpPunishPreparationCustodyRejection(
          context.input,
          candidate,
          signal,
          (context.domain as CorpPlanDomain | undefined)?.scoreProjects ?? [],
          context.domain as CorpPlanDomain | undefined,
        ),
    )
    .map((candidate) => ({
      candidate,
      stepValue:
        signal.value +
        (signal.phase === "prepare"
          ? corpPrepareTargetValue(context, candidate)
          : 0),
    }));
}

function corpPrepareTargetValue(
  context: PlanSchedulerContext,
  candidate: ActionSemanticCandidate,
): number {
  if (candidate.semanticActionType !== "install.card") return 0;
  const target = candidateTargets(candidate).find(
    (targetId) => targetId === "new_remote" || isRemoteServerId(targetId),
  );
  if (!target || target === "new_remote") return 0;
  const server = context.input.playerView.servers.find(
    (current) => current.id === target,
  );
  return (server?.ice.length ?? 0) > 0 ? 50 : 10;
}
