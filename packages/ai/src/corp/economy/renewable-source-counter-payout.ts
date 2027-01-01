import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";

export function currentCorpRenewableCounterPayout(
  input: AiDecisionInput,
  action: LegalAction | undefined,
):
  | {
      payoutSource: "renewable_source_counter";
      expectedGrossCreditGain: number;
    }
  | undefined {
  const p = action?.payload;
  const counter = p?.cardImplementationSourceCounterType;
  if (
    input.side !== "corp" ||
    !action ||
    action.type !== "activated_card_ability" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.costs.length !== 0 ||
    (counter !== "quality" && counter !== "ldl") ||
    !p ||
    p.cardImplementationSourceCounterCost !== 1 ||
    p.cardId !== action.source ||
    p.gainCreditsAmount !== 1
  )
    return;
  const card = input.playerView.servers
    .flatMap((s) => s.root)
    .find(
      (c) =>
        c.instanceId === action.source &&
        c.known &&
        c.rezzed &&
        c.controller === "corp" &&
        c.maintenance !== true &&
        (c.counters?.[counter] ?? 0) > 0,
    );
  if (!card?.definitionId) return;
  const spec = planningCardByDefinitionId(card.definitionId)?.engine;
  const utility = spec?.corpUtility;
  if (
    !spec ||
    (utility?.kind !== "recurring_liquid_counter_pool" &&
      utility?.kind !== "run_start_liquid_counter_pool") ||
    utility.counterType !== counter
  )
    return;
  const ability = spec.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      canonicalCapabilityId(card.definitionId!, a.capabilityKey) ===
        action.abilityRef?.sourceAbilityId,
  );
  if (
    action.abilityRef?.sourceCardInstanceId !== card.instanceId ||
    ability?.kind !== "activated" ||
    ability.costs.length !== 1 ||
    ability.costs[0]?.kind !== "source_counter" ||
    ability.costs[0].counterType !== counter ||
    ability.costs[0].amount !== 1 ||
    ability.effects.length !== 1 ||
    ability.effects[0]?.kind !== "gain_credits" ||
    ability.effects[0].per !== undefined ||
    ability.effects[0].amount !== 1 ||
    ability.effects[0].recipient !== "controller"
  )
    return;
  return {
    payoutSource: "renewable_source_counter",
    expectedGrossCreditGain: 1,
  };
}

/** Free rez only prepares a public marker, never pays the cash directly. */
export function currentCorpRenewableCounterRez(
  input: AiDecisionInput,
  action: LegalAction | undefined,
): { deferredCredits: number } | undefined {
  if (
    input.side !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    (input.playerView.own.corpCreditGainDebt ?? 0) > 0 ||
    !action ||
    action.type !== "rez_card" ||
    !actionMatchesCurrentDecision(input, action) ||
    action.costs.some((c) => (c.credits ?? 0) !== 0 || (c.clicks ?? 0) !== 0)
  )
    return;
  const card = input.playerView.servers
    .flatMap((s) => s.root)
    .find(
      (c) =>
        c.instanceId === action.source &&
        c.known &&
        !c.rezzed &&
        c.controller === "corp",
    );
  if (!card?.definitionId) return;
  const spec = planningCardByDefinitionId(card.definitionId)?.engine;
  const utility = spec?.corpUtility;
  if (
    !spec ||
    utility?.kind !== "recurring_liquid_counter_pool" ||
    spec.lifecycle?.on_rez?.length !== 1 ||
    spec.lifecycle.on_rez[0]?.kind !== "add_counters_to_source" ||
    spec.lifecycle.on_rez[0].counterType !== utility.counterType ||
    spec.lifecycle.on_rez[0].amount !== 1
  )
    return;
  const conversion = spec.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      a.timing === "corp_paid" &&
      a.costs.length === 1 &&
      a.costs[0]?.kind === "source_counter" &&
      a.costs[0].counterType === utility.counterType &&
      a.costs[0].amount === 1 &&
      a.effects.length === 1 &&
      a.effects[0]?.kind === "gain_credits" &&
      a.effects[0].per === undefined &&
      a.effects[0].recipient === "controller" &&
      a.effects[0].amount === 1,
  );
  return conversion ? { deferredCredits: 1 } : undefined;
}
