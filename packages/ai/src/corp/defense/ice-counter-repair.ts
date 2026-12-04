import type {
  AiDecisionInput,
  VisibleCorpIceCounterRepairQuote,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { sameStructure } from "./current-encounter-strength-quote";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { validateIceCounterRepairQuote } from "./ice-counter-repair-quote";

/** Defense owns repair spending; its next-run gain is conditional, not a
 * guaranteed return. Repair only material tax/denial and preserve score cash. */
export function assessIceCounterRepair(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[] | undefined,
  allocation?: CorpCentralDefenseAllocation,
): { signal?: CorpGenericDefenseSignal; evidenceCode: string } | undefined {
  if (
    candidate.actionType !== "activated_card_ability" ||
    !candidate.sourceDefinitionId
  )
    return;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  const ability = planningCardByDefinitionId(
    candidate.sourceDefinitionId,
  )?.engine.abilities?.find(
    (a) => a.capabilityKey === action?.payload?.cardImplementationAbilityKey,
  );
  if (
    !ability?.effects.some(
      (e) =>
        e.kind === "remove_all_counters_from_own_same_fort_ice" ||
        e.kind === "remove_all_counters_from_own_ice",
    )
  )
    return;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [candidate.actionId],
      owner: "rules_contract",
      removalCondition:
        "Supply the exact current source/fort/ICE/counter/cost-bound Engine repair quote.",
    });
  };
  if (!Array.isArray(scoreProjects)) return fail();
  let q: VisibleCorpIceCounterRepairQuote;
  try {
    q = validateIceCounterRepairQuote(
      JSON.parse(String(action?.payload?.corpIceCounterRepairQuoteJson)),
    );
  } catch {
    return fail();
  }
  const view = input.playerView,
    fort = view.servers.find((s) => s.id === q.targetServerId);
  const globalRepair =
    ability.effects[0]?.kind === "remove_all_counters_from_own_ice";
  const source = (globalRepair ? view.own.scoreArea : fort?.root)?.find(
    (c) => c.instanceId === q.sourceCardInstanceId,
  );
  const target = fort?.ice.find((c) => c.instanceId === q.targetIceInstanceId);
  if (
    !action ||
    input.side !== "corp" ||
    action.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    view.run ||
    view.timingPoint !== "corp_action.main" ||
    !source?.known ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    (!globalRepair && !source.rezzed) ||
    source.maintenance ||
    source.definitionId !== q.sourceDefinitionId ||
    !target?.known ||
    target.owner !== "corp" ||
    target.controller !== "corp" ||
    target.definitionId !== q.targetDefinitionId ||
    q.stateVersion !== view.stateVersion ||
    q.actionId !== action.actionId ||
    q.sourceCardInstanceId !== action.source ||
    q.sourceDefinitionId !== candidate.sourceDefinitionId ||
    q.capabilityKey !== ability.capabilityKey ||
    q.targetIceInstanceId !== action.payload?.targetCardId ||
    q.targetDefinitionId !== action.payload?.targetDefinitionId ||
    q.countersRemoved !== target.counters?.[q.counterType] ||
    q.creditCost !== action.costs.reduce((n, c) => n + (c.credits ?? 0), 0) ||
    q.clickCost !== action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0) ||
    q.creditCost !== candidate.costProfile.creditCost ||
    q.clickCost !== candidate.costProfile.clickCost
  )
    return fail();
  const deferred = (reason: string) => ({
    evidenceCode: `corp_ice_counter_repair_deferred_${reason}:${q.targetServerId}:${q.targetIceInstanceId}`,
  });
  if (!q.complete) return deferred(`unresolved_${q.reason}_future_unknown`);
  if (
    !target.rezzed ||
    target.maintenance ||
    !sameStructure(q.before, target.effectiveRunQuote) ||
    typeof q.before.encounterStrength !== "number" ||
    typeof q.after.encounterStrength !== "number" ||
    q.corpCreditsAfter !== view.own.credits - q.creditCost ||
    q.corpClicksAfter !== view.own.clicks - q.clickCost
  )
    return fail();
  if (
    q.remainingEndTheRunCount === 0 ||
    q.after.encounterStrength! <= q.before.encounterStrength!
  )
    return deferred("no_strength_defense_gain");
  const before = q.beforeExchange!,
    after = q.afterExchange!;
  if (!before.complete || !after.complete)
    return deferred("break_exchange_unknown");
  if (
    before.runnerBreakUnavailable ||
    !before.runnerBreak.canPayFromCurrentCredits
  )
    return deferred("current_break_already_denied");
  const denial =
    !!after.runnerBreakUnavailable ||
    !after.runnerBreak.canPayFromCurrentCredits;
  const addedTax = after.runnerBreak
    ? after.runnerBreak.normalCreditsRequired -
      before.runnerBreak.normalCreditsRequired
    : 0;
  if (!denial && addedTax < q.creditCost + q.clickCost)
    return deferred("insufficient_visible_break_tax");
  if (
    !fort ||
    (fort.id !== "hq" &&
      fort.id !== "rd" &&
      !fort.root.some((c) => c.known && c.type === "agenda"))
  )
    return deferred("no_current_protected_target");
  if (
    !corpCardRoutePreservesScoreReserve(
      input,
      candidate,
      fort.id,
      scoreProjects,
    ).preservesReserve ||
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      q.corpCreditsAfter,
      q.corpClicksAfter,
    )
  )
    return deferred("score_or_central_reserve_required");
  const signal: CorpGenericDefenseSignal = {
    kind: "generic",
    defenseId: `repair-ice-counters:${q.sourceCardInstanceId}:${q.targetIceInstanceId}`,
    phase: "repair_ice_counters",
    serverId: fort.id,
    sourceDefinitionIds: [q.sourceDefinitionId],
    sourceCardInstanceId: q.sourceCardInstanceId,
    targetIceInstanceId: q.targetIceInstanceId,
    actionIds: [q.actionId],
    urgent:
      denial &&
      fort.root.some(
        (c) =>
          c.known &&
          c.type === "agenda" &&
          typeof c.agendaPoints === "number" &&
          c.agendaPoints + view.opponent.agendaPoints >= view.agendaPointsToWin,
      ),
    value: denial ? 160 : addedTax * 8,
    evidenceCode: `corp_ice_counter_repair_${denial ? "conditional_break_denial" : "material_break_tax"}:${fort.id}:${q.targetIceInstanceId}`,
  };
  return { signal, evidenceCode: signal.evidenceCode };
}

export function iceCounterRepairSignal(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation?: CorpCentralDefenseAllocation,
): CorpGenericDefenseSignal | undefined {
  return assessIceCounterRepair(input, candidate, scoreProjects, allocation)
    ?.signal;
}
