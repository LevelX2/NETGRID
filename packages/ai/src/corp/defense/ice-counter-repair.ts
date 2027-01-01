import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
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

/** Defense owns the entire paid selection. Gains on different forts are
 * conditional protection opportunities, never a guaranteed combined run tax. */
export function assessIceCounterRepair(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[] | undefined,
  allocation?: CorpCentralDefenseAllocation,
): { signal?: CorpGenericDefenseSignal; evidenceCode: string } | undefined {
  if (
    (candidate.actionType !== "activated_card_ability" &&
      candidate.actionType !== "play_operation") ||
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
  const raw = ability?.effects[0];
  const operation =
    action?.type === "play_operation" &&
    action.payload?.cardImplementationEffectKind === "repair_ice_counters";
  const alternative =
    operation && raw?.kind === "repair_maintained_cards"
      ? raw.alternativeIceRepair
      : undefined;
  const activated =
    action?.type === "activated_card_ability" &&
    (raw?.kind === "remove_all_counters_from_own_same_fort_ice" ||
      raw?.kind ==="remove_all_counters_from_source_ice" ||
      raw?.kind === "remove_all_counters_from_own_ice")
      ? raw
      : undefined;
  if (!ability || (!alternative && !activated)) return;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      unresolvedActionIds: [candidate.actionId],
      owner: "rules_contract",
      removalCondition:
        "Supply exact current source/fort/ICE/counter/cost-bound Engine quotes for the entire repair selection.",
    });
  };
  if (!Array.isArray(scoreProjects) || !action) return fail();
  const ids = [
    action.payload?.targetCardId,
    action.payload?.iceCounterSecondTargetId,
  ].filter((id) => id !== undefined);
  const definitions = [
    action.payload?.targetDefinitionId,
    action.payload?.iceCounterSecondTargetDefinitionId,
  ];
  if (
    ids.length < 1 ||
    ids.length > (activated?.maxTargets ?? 1) ||
    new Set(ids).size !== ids.length ||
    (ids.length === 1 &&
      (definitions[1] !== undefined ||
        action.payload?.corpIceCounterRepairSecondQuoteJson !== undefined))
  )
    return fail();
  let quotes: VisibleCorpIceCounterRepairQuote[];
  try {
    quotes = [
      action.payload?.corpIceCounterRepairQuoteJson,
      ...(ids.length === 2
        ? [action.payload?.corpIceCounterRepairSecondQuoteJson]
        : []),
    ].map((json) => validateIceCounterRepairQuote(JSON.parse(String(json))));
  } catch {
    return fail();
  }
  const view = input.playerView;
  const sourceFort = view.servers.find((s) =>
    [...s.root, ...s.ice].some((c) => c.instanceId === action.source),
  );
  const source = operation
    ? view.own.gripOrHq.find((c) => c.instanceId === action.source)
    : ((sourceFort && [...sourceFort.root, ...sourceFort.ice].find((c) => c.instanceId === action.source)) ??
      view.own.scoreArea.find((c) => c.instanceId === action.source));
  const globalRepair =
    operation || activated?.kind === "remove_all_counters_from_own_ice";
  if (
    input.side !== "corp" ||
    action.side !== "corp" ||
    !actionMatchesCurrentDecision(input, action) ||
    view.run ||
    view.timingPoint !== "corp_action.main" ||
    !source?.known ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    (sourceFort && !source.rezzed) ||
    (!globalRepair && !sourceFort) ||
    source.maintenance ||
    source.definitionId !== candidate.sourceDefinitionId
  )
    return fail();
  let totalValue = 0,
    totalTax = 0,
    anyDenial = false,
    urgent = false;
  for (const [index, q] of quotes.entries()) {
    const fort = view.servers.find((s) => s.id === q.targetServerId);
    const target = fort?.ice.find(
      (c) => c.instanceId === q.targetIceInstanceId,
    );
    if (
      !target?.known ||
      target.owner !== "corp" ||
      target.controller !== "corp" ||
      target.definitionId !== q.targetDefinitionId ||
      (!globalRepair && sourceFort?.id !== fort?.id) ||
      q.stateVersion !== view.stateVersion ||
      q.actionId !== action.actionId ||
      q.sourceCardInstanceId !== action.source ||
      q.sourceDefinitionId !== source.definitionId ||
      q.capabilityKey !== ability.capabilityKey ||
      q.targetIceInstanceId !== ids[index] ||
      q.targetDefinitionId !== definitions[index] ||
      (operation
        ? q.countersRemoved !== action.payload?.iceRepairAmount ||
          q.countersRemoved < 1 ||
          !alternative ||
          q.counterType !== alternative.counterType ||
          q.countersRemoved > alternative.maxCounters ||
          q.countersRemoved > (target.counters?.[q.counterType] ?? 0)
        : q.countersRemoved !== target.counters?.[q.counterType]) ||
      q.creditCost !== actionCreditCost(action) ||
      q.clickCost !== actionClickCost(action) ||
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
      q.after.encounterStrength <= q.before.encounterStrength
    )
      return deferred("no_strength_defense_gain");
    const before = q.beforeExchange!,
      after = q.afterExchange!;
    if (!before?.complete || !after?.complete)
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
    if (!denial && addedTax <= 0)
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
    anyDenial ||= denial;
    totalTax += addedTax;
    totalValue += denial ? 160 : addedTax * 8;
    urgent ||=
      denial &&
      fort.root.some(
        (c) =>
          c.known &&
          c.type === "agenda" &&
          typeof c.agendaPoints === "number" &&
          c.agendaPoints + view.opponent.agendaPoints >= view.agendaPointsToWin,
      );
  }
  const q = quotes[0]!;
  if (!anyDenial && totalTax < q.creditCost + q.clickCost)
    return {
      evidenceCode: `corp_ice_counter_repair_deferred_insufficient_visible_break_tax:${q.targetServerId}:${q.targetIceInstanceId}`,
    };
  const signal: CorpGenericDefenseSignal = {
    kind: "generic",
    // One operation can quote several repair amounts for the same ICE.
    // Keep each amount paired with its own single LegalAction and appraisal.
    defenseId: `repair-ice-counters:${q.sourceCardInstanceId}:${ids.join(":")}${operation ? `:amount:${q.countersRemoved}` : ""}`,
    phase: "repair_ice_counters",
    serverId: q.targetServerId,
    sourceDefinitionIds: [q.sourceDefinitionId],
    sourceCardInstanceId: q.sourceCardInstanceId,
    targetIceInstanceId: q.targetIceInstanceId,
    actionIds: [q.actionId],
    urgent,
    value: totalValue,
    evidenceCode: `corp_ice_counter_repair_${anyDenial ? "conditional_break_denial" : "material_break_tax"}:${q.targetServerId}:${ids.join(":")}`,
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
