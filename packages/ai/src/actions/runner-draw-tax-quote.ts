import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import { currentRunnerHeapPlaySource } from "./runner-heap-play-source";
import type {
  AiDecisionInput,
  LegalAction,
  RunnerDrawTaxQuote,
} from "@netgrid/shared";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
  stateDependentCreditEffect,
} from "@netgrid/cards/planning";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
function quoteFailure(action: LegalAction, removalCondition: string): never {
  throw new PlanResolutionFailure("engine_quote_contract_failed", {
    side: action.side,
    stateVersion: action.expiresAtStateVersion,
    timingPoint: action.timingPoint,
    legalActionTypes: [action.type],
    unresolvedActionIds: [action.actionId],
    owner: "action_semantics",
    removalCondition,
  });
}
export function validateRunnerDrawTaxQuote(
  action: LegalAction,
): RunnerDrawTaxQuote | undefined {
  const q = action.runnerDrawTaxQuote;
  if (q === undefined) return;
  const fail = (): never => {
    return quoteFailure(
      action,
      "Supply the exact ordered resource/tax quote and its declared deferred tag-removal response.",
    );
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
    q.cost.clicks !== actionClickCost(action) ||
    q.cost.credits !== actionCreditCost(action)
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
    cost: { clicks: q.cost.clicks, credits: q.cost.credits },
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
        "projectedCreditsGained",
        "deferredTagRemoval",
      ].some((k) => k in q)
    )
      return fail();
    return { ...base, complete: false, reason: q.reason };
  }
  const hasCreditFormula = ability.effects.some(
    (effect) => stateDependentCreditEffect(effect) !== undefined,
  );
  const hasDraw = ability.effects.some(
    (effect) => effect.kind === "draw_cards",
  );
  if (
    q.complete !== true ||
    !integer(q.drawCount) ||
    !integer(q.sourceCount) ||
    !integer(q.creditsAfterResourceEffectsAndTaxes) ||
    !integer(q.projectedCreditsPaid) ||
    !integer(q.projectedTagsAdded) ||
    q.projectedCreditsPaid + q.projectedTagsAdded !==
      q.drawCount * q.sourceCount ||
    (hasDraw
      ? q.drawCount !== action.payload.projectedGrossDrawCount ||
        q.sourceCount !== action.payload.visibleDrawTaxSourceCount
      : !hasCreditFormula || q.drawCount !== 0 || q.sourceCount !== 0) ||
    (hasCreditFormula
      ? !integer(q.projectedCreditsGained) ||
        q.projectedCreditsGained !== action.payload.gainCreditsAmount
      : q.projectedCreditsGained !== undefined)
  )
    return fail();
  const deferredIndex = ability.effects.findIndex(
    (e, index) =>
      index > 0 && e.kind === "remove_tags" && e.mode === "up_to_amount",
  );
  const deferred =
    deferredIndex > 0 ? ability.effects[deferredIndex] : undefined;
  if (deferred?.kind === "remove_tags") {
    const d = q.deferredTagRemoval;
    if (
      kind !== "on_play" ||
      !d ||
      d.mode !== "up_to_amount" ||
      !integer(d.amount) ||
      d.amount === 0 ||
      d.amount !== deferred.amount ||
      d.precedingEffectCount !== deferredIndex ||
      deferredIndex !== ability.effects.length - 1
    )
      return fail();
  } else if (q.deferredTagRemoval !== undefined) return fail();
  return {
    ...base,
    complete: true,
    drawCount: q.drawCount,
    sourceCount: q.sourceCount,
    projectedCreditsPaid: q.projectedCreditsPaid,
    projectedTagsAdded: q.projectedTagsAdded,
    creditsAfterResourceEffectsAndTaxes: q.creditsAfterResourceEffectsAndTaxes,
    ...(q.projectedCreditsGained !== undefined
      ? { projectedCreditsGained: q.projectedCreditsGained }
      : {}),
    ...(q.deferredTagRemoval
      ? {
          deferredTagRemoval: {
            mode: q.deferredTagRemoval.mode,
            amount: q.deferredTagRemoval.amount,
            precedingEffectCount: q.deferredTagRemoval.precedingEffectCount,
          },
        }
      : {}),
  };
}

export function currentRunnerDrawTaxQuote(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (!["play_event", "activated_card_ability"].includes(action.type))
    return validateRunnerDrawTaxQuote(action);
  const activated = action.type === "activated_card_ability";
  const heapPlay = !activated && (
    action.payload?.runnerHeapTopPlayGrantSourceId !== undefined ||
    action.payload?.runnerHeapTopPlayGrantDefinitionId !== undefined
  );
  const source = heapPlay
    ? currentRunnerHeapPlaySource(input, action)
    : (activated ? input.playerView.own.rig : input.playerView.own.gripOrHq)
        ?.find((c) => c.known && c.instanceId === action.source);
  if (heapPlay && !source)
    quoteFailure(action, "Bind the current top event to its active heap play grant.");
  const ability =
    source?.definitionId &&
    planningCardByDefinitionId(source.definitionId)?.engine.abilities?.find(
      (a) =>
        a.kind === (activated ? "activated" : "on_play") &&
        a.capabilityKey === action.payload?.cardImplementationAbilityKey,
    );
  const orderedDraw =
    ability &&
    ability.effects.some((effect) => effect.kind === "draw_cards") &&
    (ability.effects.some(
      (effect, index) =>
        index > 0 &&
        effect.kind === "remove_tags" &&
        effect.mode === "up_to_amount",
    ) ||
      ability.effects.some((effect) =>
        [
          "gain_credits",
          "lose_credits",
          "gain_credits_for_runner_trash_history",
        ].includes(effect.kind),
      ));
  const needed =
    orderedDraw ||
    (ability &&
      ability.effects.some(
        (effect) => stateDependentCreditEffect(effect) !== undefined,
      ));
  const q = validateRunnerDrawTaxQuote(action);
  if (!q) {
    if (needed)
      quoteFailure(
        action,
        "Supply the current Engine quote for ordered draw resources and the deferred response.",
      );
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
    quoteFailure(
      action,
      "Bind the ordered draw quote to the current entitled source, version and actual pre-action budget.",
    );
  return q;
}
