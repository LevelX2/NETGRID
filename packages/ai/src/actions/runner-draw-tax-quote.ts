import type {
  AiDecisionInput,
  LegalAction,
  RunnerDrawTaxQuote,
} from "@netgrid/shared";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";

const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
export function validateRunnerDrawTaxQuote(
  action: LegalAction,
): RunnerDrawTaxQuote | undefined {
  const q = action.runnerDrawTaxQuote;
  if (q === undefined) return;
  const fail = (): never => {
    throw Error("invalid_runner_draw_tax_quote");
  };
  const kind =
    action.type === "activated_card_ability" ? "activated" : "on_play";
  const ability =
    q &&
    planningCardByDefinitionId(q.sourceDefinitionId)?.engine.abilities?.find(
      (a) =>
        a.kind === kind &&
        a.capabilityKey === action.payload?.cardImplementationAbilityKey,
    );
  if (
    !q ||
    q.schemaVersion !== 1 ||
    action.side !== "runner" ||
    !["play_event", "activated_card_ability"].includes(action.type) ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !integer(q.stateVersion) ||
    q.sourceCardInstanceId !== action.source ||
    action.payload?.cardId !== action.source ||
    !integer(q.sourceDefinitionId) ||
    !q.sourceDefinitionId ||
    !ability ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef.sourceAbilityId !==
      canonicalCapabilityId(q.sourceDefinitionId, ability.capabilityKey) ||
    q.assumption !== "pay_available_credits_for_direct_draw_taxes" ||
    !integer(q.creditsBeforeAction) ||
    !q.cost ||
    !integer(q.cost.clicks) ||
    !integer(q.cost.credits) ||
    q.cost.clicks !== action.costs.reduce((n, c) => n + (c.clicks ?? 0), 0) ||
    q.cost.credits !== action.costs.reduce((n, c) => n + (c.credits ?? 0), 0)
  )
    return fail();
  const base = {
    schemaVersion: 1 as const,
    actionId: q.actionId,
    stateVersion: q.stateVersion,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    assumption: q.assumption,
    creditsBeforeAction: q.creditsBeforeAction,
    cost: { ...q.cost },
  };
  if (q.complete === false) {
    if (
      ![
        "unsupported_effect_sequence",
        "payment_support_required",
        "credit_gain_replacement",
      ].includes(q.reason) ||
      [
        "drawCount",
        "sourceCount",
        "projectedCreditsPaid",
        "projectedTagsAdded",
        "creditsAfterResourceEffectsAndTaxes",
      ].some((k) => k in q)
    )
      return fail();
    return { ...base, complete: false, reason: q.reason };
  }
  if (
    q.complete !== true ||
    !integer(q.drawCount) ||
    !integer(q.sourceCount) ||
    !integer(q.creditsAfterResourceEffectsAndTaxes) ||
    !integer(q.projectedCreditsPaid) ||
    !integer(q.projectedTagsAdded) ||
    q.projectedCreditsPaid + q.projectedTagsAdded !==
      q.drawCount * q.sourceCount ||
    q.drawCount !== action.payload.projectedGrossDrawCount ||
    q.sourceCount !== action.payload.visibleDrawTaxSourceCount
  )
    return fail();
  return {
    ...base,
    complete: true,
    drawCount: q.drawCount,
    sourceCount: q.sourceCount,
    projectedCreditsPaid: q.projectedCreditsPaid,
    projectedTagsAdded: q.projectedTagsAdded,
    creditsAfterResourceEffectsAndTaxes: q.creditsAfterResourceEffectsAndTaxes,
  };
}

export function currentRunnerDrawTaxQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (!["play_event", "activated_card_ability"].includes(action.type))
    return validateRunnerDrawTaxQuote(action);
  const activated = action.type === "activated_card_ability";
  const source = (
    activated ? input.playerView.own.rig : input.playerView.own.gripOrHq
  )?.find((c) => c.known && c.instanceId === action.source);
  const ability =
    source?.definitionId &&
    planningCardByDefinitionId(source.definitionId)?.engine.abilities?.find(
      (a) =>
        a.kind === (activated ? "activated" : "on_play") &&
        a.capabilityKey === action.payload?.cardImplementationAbilityKey,
    );
  const needed =
    ability &&
    ability.effects.some((e) => e.kind === "draw_cards") &&
    ability.effects.some((e) =>
      [
        "gain_credits",
        "lose_credits",
        "gain_credits_for_runner_trash_history",
      ].includes(e.kind),
    );
  const q = validateRunnerDrawTaxQuote(action);
  if (!q) {
    if (needed) throw Error("runner_draw_tax_quote_missing");
    return;
  }
  if (
    input.side !== "runner" ||
    !source ||
    source.definitionId !== q.sourceDefinitionId ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    (activated && (source.rezzed !== true || source.maintenance === true)) ||
    input.playerView.stateVersion !== q.stateVersion ||
    input.playerView.own.credits !== q.creditsBeforeAction
  )
    throw Error("runner_draw_tax_quote_frame_invalid");
  return q;
}
