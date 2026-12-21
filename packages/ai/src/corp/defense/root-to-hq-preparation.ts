import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  CorpRootToHqQuote,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { validateCorpRootToHqQuote } from "../../actions/corp-root-to-hq-facts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";

function failBinding(
  input: AiDecisionInput,
  actionId: string,
  reason: string,
): never {
  throw new PlanResolutionFailure("engine_quote_contract_failed", {
    side: input.side,
    stateVersion: input.playerView.stateVersion,
    timingPoint: input.playerView.timingPoint,
    legalActionTypes: input.legalActions.map((a) => a.type),
    owner: "rules_contract",
    unresolvedActionIds: [actionId],
    removalCondition: `Supply the complete current root rescue binding (${reason}), including capability, source, fort, targets, version and costs.`,
  });
}

export function isCorpRootToHqSource(
  definitionId: number | undefined,
): boolean {
  return (
    definitionId !== undefined &&
    planningCardByDefinitionId(
      definitionId,
    )?.engine.successfulRunFollowups?.some(
      (f) => f.kind === "corp_root_to_hq",
    ) === true
  );
}

/** Only validates the Engine fact against this exact current view. No utility here. */
export function currentCorpRootToHqQuote(
  input: AiDecisionInput,
  action: LegalAction,
): CorpRootToHqQuote | undefined {
  const q = validateCorpRootToHqQuote(action);
  if (!q) return;
  const fort = input.playerView.servers.find((s) => s.id === q.targetServerId);
  const expectedTargets = visibleInstalledRoot(fort).filter(
    (c) =>
      c.instanceId !== q.sourceCardInstanceId &&
      c.known &&
      c.owner === "corp" &&
      c.controller === "corp" &&
      ["agenda", "asset", "node"].includes(c.type!),
  );
  const source =
    q.context === "install"
      ? input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === q.sourceCardInstanceId,
        )
      : visibleInstalledRoot(fort).find((c) => c.instanceId === q.sourceCardInstanceId);
  if (
    input.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.runId !== (input.playerView.run?.runId ?? null) ||
    !source?.known ||
    source.definitionId !== q.sourceDefinitionId ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    q.sourceRezzed !== (source.rezzed === true) ||
    q.sourceInMaintenance !== (source.maintenance === true) ||
    JSON.stringify(q.rootOrder) !==
      JSON.stringify(visibleInstalledRoot(fort).map((c) => c.instanceId)) ||
    JSON.stringify(q.iceOrder) !==
      JSON.stringify(fort?.ice.map((c) => c.instanceId) ?? []) ||
    (q.complete &&
      (q.targets.length !== expectedTargets.length ||
        q.targets.some((t) => {
          const c = visibleInstalledRoot(fort).find((c) => c.instanceId === t.cardInstanceId);
          return (
            !c?.known ||
            c.definitionId !== t.definitionId ||
            c.owner !== "corp" ||
            c.controller !== "corp" ||
            !["agenda", "asset", "node"].includes(c.type!)
          );
        })))
  )
    return failBinding(input, action.actionId, "current_board");
  return q;
}

/** Bounded preservation utility. The budget fact is conditional; an ambush or
 * unknown access effect is never treated as an ordinary threatened asset.
 * Returning also loses advancement, installed counters and the rez investment;
 * entering maintenance forfeits the source until another paid action repairs it. */
export function corpRootToHqPreservationValue(
  input: AiDecisionInput,
  q: CorpRootToHqQuote,
  target: VisibleCard,
  expense: number,
): number {
  if (!q.complete) return 0;
  const removal = q.targets.find(
    (t) => t.cardInstanceId === target.instanceId,
  )?.removal;
  if (
    !removal?.complete ||
    !removal.affordable ||
    !target.known ||
    target.definitionId === undefined
  )
    return 0;
  const spec = planningCardByDefinitionId(target.definitionId);
  const source = planningCardByDefinitionId(q.sourceDefinitionId);
  if (
    !spec ||
    !source?.engine.maintenance ||
    (spec.engine.accessEffects?.length ?? 0) > 0
  )
    return 0;
  const points = spec.engine.characteristics.numeric.agendaPoints;
  const agenda = target.type === "agenda" && points !== null;
  const preventsWin =
    agenda && input.playerView.opponent.agendaPoints + points >= 7;
  const preservation = agenda ? points * 10 + (preventsWin ? 1000 : 0) : 6;
  const rebuild =
    2 * (target.advancementCounters ?? 0) +
    (target.rezzed ? (target.rezCost ?? 0) : 0) +
    Object.values(target.counters ?? {}).reduce((n, v) => n + (v ?? 0), 0);
  const repair = source.engine.maintenance.repair;
  const disabledSource = repair.actions + repair.credits / 2;
  return preservation - rebuild - expense - disabledSource;
}

export function corpRootToHqPreparationSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation?: CorpCentralDefenseAllocation,
): CorpGenericDefenseSignal | undefined {
  if (
    !isCorpRootToHqSource(candidate.sourceDefinitionId) ||
    !["install_card", "rez_card", "repair_card"].includes(candidate.actionType)
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (!action) return failBinding(input, candidate.actionId, "action");
  const q = currentCorpRootToHqQuote(input, action);
  if (
    !q ||
    q.context === "resolve" ||
    candidate.sourceCardInstanceId !== q.sourceCardInstanceId ||
    candidate.sourceDefinitionId !== q.sourceDefinitionId
  )
    return failBinding(input, candidate.actionId, "quote_or_source");
  const effects = candidate.cardContextFunctionalEffects?.filter(
    (e) => e.rootToHqRescue?.capabilityId === q.capabilityId,
  );
  if (
    effects?.length !== 1 ||
    effects[0]!.kind !== "remote_protection" ||
    effects[0]!.amount !== 1 ||
    effects[0]!.rootToHqRescue!.activationCredits !== q.activationCredits ||
    effects[0]!.rootToHqRescue!.entersMaintenance !== true
  )
    return failBinding(input, candidate.actionId, "compiled_capability");
  if (!q.complete || !q.activationFundedAfterPreparation) return;
  if (
    candidate.costProfile.costKnownStatus !== "known" ||
    candidate.costProfile.additionalCosts.length ||
    candidate.costProfile.creditCost !== q.currentCost.credits ||
    candidate.costProfile.clickCost !== q.currentCost.clicks
  )
    return failBinding(input, candidate.actionId, "current_cost");
  const fort = input.playerView.servers.find((s) => s.id === q.targetServerId);
  const expense =
    q.currentCost.credits + q.remainingRezCredits + q.activationCredits;
  if (
    expense > input.playerView.own.credits ||
    q.currentCost.clicks > input.playerView.own.clicks
  )
    return;
  const values = q.targets
    .map((t) => {
      const card = fort!.root.find((c) => c.instanceId === t.cardInstanceId)!;
      return corpRootToHqPreservationValue(
        input,
        q,
        card,
        expense + q.currentCost.clicks,
      );
    })
    .filter((v) => v > 0);
  // One ready copy per worthwhile receiver is sufficient on the current board.
  const readyCopies = visibleInstalledRoot(fort).filter(
    (c) =>
      c.instanceId !== q.sourceCardInstanceId &&
      c.rezzed &&
      !c.maintenance &&
      isCorpRootToHqSource(c.definitionId),
  ).length;
  if (!values.length || readyCopies >= values.length) return;
  const funded = {
    ...candidate,
    costProfile: { ...candidate.costProfile, creditCost: expense },
  };
  if (
    !corpCardRoutePreservesScoreReserve(
      input,
      funded,
      q.targetServerId,
      scoreProjects,
    ).preservesReserve ||
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      input.playerView.own.credits - expense,
      input.playerView.own.clicks - q.currentCost.clicks,
    )
  )
    return;
  return {
    kind: "generic",
    phase: "prepare_access_protection",
    defenseId: `root-to-hq-preparation:${q.actionId}:${q.sourceCardInstanceId}:${q.targetServerId}`,
    serverId: q.targetServerId,
    sourceDefinitionIds: [q.sourceDefinitionId],
    sourceCardInstanceId: q.sourceCardInstanceId,
    actionIds: [q.actionId],
    urgent: input.playerView.run !== undefined,
    value: Math.max(...values),
    evidenceCode: `corp_root_to_hq_conditional_preparation:${q.context}`,
  };
}

/** Defense owns the decision to defer an optional repair even when the
 * Runner's access budget cannot be quoted from the current visible state. */
export function corpRootToHqRepairDisposition(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation?: CorpCentralDefenseAllocation,
):
  | {
      classification: "explicitly_nonproductive" | "assessment_unknown";
      evidenceCode: string;
    }
  | undefined {
  if (
    candidate.actionType !== "repair_card" ||
    !isCorpRootToHqSource(candidate.sourceDefinitionId)
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (!action) return failBinding(input, candidate.actionId, "repair_action");
  const quote = currentCorpRootToHqQuote(input, action);
  if (!quote) return failBinding(input, candidate.actionId, "repair_quote");
  if (!quote.complete) {
    if (quote.reason !== "unproven_runner_visibility") return;
    if (
      candidate.sourceCardInstanceId !== quote.sourceCardInstanceId ||
      candidate.sourceDefinitionId !== quote.sourceDefinitionId ||
      !quote.sourceInMaintenance ||
      candidate.costProfile.costKnownStatus !== "known" ||
      candidate.costProfile.additionalCosts.length ||
      candidate.costProfile.creditCost !== quote.currentCost.credits ||
      candidate.costProfile.clickCost !== quote.currentCost.clicks
    )
      return failBinding(input, candidate.actionId, "repair_quote_binding");
    const fort = input.playerView.servers.find(
      (server) => server.id === quote.targetServerId,
    );
    if (!fort) return;
    const otherRoot = visibleInstalledRoot(fort).filter(
      (card) => card.instanceId !== quote.sourceCardInstanceId,
    );
    if (
      !otherRoot.every(
        (card) =>
          card.known &&
          card.owner === "corp" &&
          card.controller === "corp" &&
          card.type !== undefined,
      )
    )
      return;
    if (
      !otherRoot.some((card) => ["agenda", "asset", "node"].includes(card.type!))
    )
      return {
        classification: "explicitly_nonproductive",
        evidenceCode:
          "corp_root_to_hq_repair_has_no_current_preservation_receiver",
      };
    return {
      classification: "assessment_unknown",
      evidenceCode: "corp_root_to_hq_repair_deferred_unproven_runner_visibility",
    };
  }
  if (
    corpRootToHqPreparationSignal(input, candidate, scoreProjects, allocation)
  )
    return;
  return {
    classification: "explicitly_nonproductive",
    evidenceCode:
      "corp_root_to_hq_repair_has_no_current_funded_preservation_need",
  };
}
