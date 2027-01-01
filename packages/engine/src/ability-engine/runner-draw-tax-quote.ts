import { actionClickCost, actionCreditCost } from "../mechanics/action-cost";
import type {
  GameState,
  LegalAction,
  RunnerDrawTaxQuote,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { stateDependentCreditEffect } from "@netgrid/cards/engine";
import {
  activatedAbilityBindingForLegalAction,
  onPlayAbilityBindingForDefinition,
} from "./card-capability-binding";
import { printedCostOnPlayImplementation } from "./card-implementation-runtime-shared";
import { onPlayDamageCost } from "./on-play-damage-cost";
import { executeCardImplementationEffects } from "./effect-interpreter";
import {
  runnerDirectDrawProjectionPayload,
  visibleRunnerDrawTaxSourceIds,
} from "./runner-draw-projection";
import {
  projectRunnerDrawTaxes,
  runnerDrawTaxCost,
} from "../mechanics/runner-draw-tax";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";

export type RunnerDrawTaxQuoteDependencies = Pick<
  CardImplementationRuntimeDependencies,
  "gainCredits" | "spendCredits"
> & {
  cloneStateForQuote: (state: GameState) => GameState;
  payCosts: (
    state: GameState,
    action: LegalAction,
    cost: { clicks: number; credits: number },
  ) => boolean;
};

/** Ordered public resource effects only. No card identity is read from the
 * draw pile, and no future draw or tag response is executed or invented. */
export function runnerDrawTaxQuote(
  state: GameState,
  action: LegalAction,
  deps: RunnerDrawTaxQuoteDependencies,
  activation?: { ability: ActivatedCardAbilityImplementation },
): RunnerDrawTaxQuote | undefined {
  return quoteOrderedResourceEffects(state, action, deps, activation);
}

/** A matching printed payment window must be closed on a private working copy.
 * This entry point owns both copies; callers cannot opt their input into mutation. */
export function runnerDrawTaxQuoteAfterClosingPrintedPayment(
  state: GameState,
  action: LegalAction,
  deps: RunnerDrawTaxQuoteDependencies,
  closePayment: (state: GameState, action: LegalAction) => void,
): RunnerDrawTaxQuote | undefined {
  const working = {
    state: deps.cloneStateForQuote(state),
    action: structuredClone(action),
  };
  closePayment(working.state, working.action);
  return quoteOrderedResourceEffects(
    working.state,
    working.action,
    deps,
    undefined,
    working,
  );
}

function quoteOrderedResourceEffects(
  state: GameState,
  action: LegalAction,
  deps: RunnerDrawTaxQuoteDependencies,
  activation?: { ability: ActivatedCardAbilityImplementation },
  working?: { state: GameState; action: LegalAction },
): RunnerDrawTaxQuote | undefined {
  if (action.side !== "runner" || (action.type !== "play_event" && !activation))
    return;
  const source = state.cardInstances[action.source];
  const definition = source && CARD_DEFINITIONS_BY_ID[source.definitionId];
  const binding =
    definition &&
    (activation
      ? activatedAbilityBindingForLegalAction(definition, action)
      : onPlayAbilityBindingForDefinition(definition));
  const onPlay = definition && printedCostOnPlayImplementation(definition);
  const effects = activation?.ability.effects ?? onPlay?.effects;
  if (!effects) return;
  const deferredIndex =
    effects?.findIndex(
      (e, index) =>
        index > 0 && e.kind === "remove_tags" && e.mode === "up_to_amount",
    ) ?? -1;
  const deferred = deferredIndex > 0 ? effects?.[deferredIndex] : undefined;
  const resources = deferred ? effects!.slice(0, deferredIndex) : effects;
  const hasDraw = effects.some((effect) => effect.kind === "draw_cards");
  const hasCreditFormula =
    effects?.some(
      (effect) => stateDependentCreditEffect(effect) !== undefined,
    ) === true;
  if (
    !hasCreditFormula &&
    (!hasDraw ||
      !(
        deferred ||
        effects.some((e) =>
          [
            "gain_credits",
            "lose_credits",
            "gain_credits_for_runner_trash_history",
          ].includes(e.kind),
        )
      ))
  )
    return;
  if (
    !source ||
    !binding ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef.sourceAbilityId !== binding.sourceAbilityId ||
    action.payload?.cardImplementationAbilityKey !== binding.capabilityKey
  )
    throw Error("runner_draw_tax_quote_action_unbound");
  const cost = {
    clicks: actionClickCost(action),
    credits: actionCreditCost(action),
  };
  const base = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceCardInstanceId: action.source,
    sourceDefinitionId: source.definitionId,
    assumption: "pay_available_credits_for_direct_draw_taxes" as const,
    creditsBeforeAction: state.runner.credits,
    cost,
  };
  if (
    state.run ||
    state.pendingChoice ||
    state.runnerCostPenaltySupportWindow ||
    (hasCreditFormula &&
      !activation &&
      onPlay &&
      onPlayDamageCost(onPlay) !== undefined) ||
    (!activation &&
      action.costs.some((c) =>
        Object.keys(c).some(
          (k) =>
            k !== "clicks" &&
            k !== "credits" &&
            !(
              k === "trashInstalledCardId" &&
              action.runnerInstalledCardCostQuote?.complete
            ),
        ),
      )) ||
    (deferred &&
      (activation !== undefined ||
        deferredIndex !== effects.length - 1 ||
        deferred.kind !== "remove_tags" ||
        deferred.recipient !== "runner" ||
        deferred.mode !== "up_to_amount" ||
        !Number.isSafeInteger(deferred.amount) ||
        deferred.amount! <= 0)) ||
    !resources!.every((e) =>
      [
        "gain_credits",
        "lose_credits",
        "gain_credits_for_runner_trash_history",
        "draw_cards",
        "discard_from_grip",
      ].includes(e.kind),
    )
  )
    return { ...base, complete: false, reason: "unsupported_effect_sequence" };
  const projected = working?.state ?? deps.cloneStateForQuote(state);
  const paymentAction = working?.action ?? structuredClone(action);
  if (
    !deps.payCosts(projected, paymentAction, cost) ||
    projected.pendingChoice ||
    projected.runnerCostPenaltySupportWindow
  )
    return { ...base, complete: false, reason: "payment_support_required" };
  let remaining = state.runner.stack.length,
    drawCount = 0,
    paid = 0,
    tags = 0,
    ordinal = 0,
    creditsGained = 0;
  let sourceCount: number | undefined;
  for (const [index, effect] of resources!.entries()) {
    if (effect.kind === "draw_cards") {
      if (!["controller", "runner"].includes(effect.recipient))
        return {
          ...base,
          complete: false,
          reason: "unsupported_effect_sequence",
        };
      const draw = runnerDirectDrawProjectionPayload(
        projected,
        [effect.amount],
        remaining,
      );
      if (
        draw.projectedPostDrawDispositionCount > 0 &&
        effects.filter((e) => e.kind === "draw_cards").length > 1
      )
        return {
          ...base,
          complete: false,
          reason: "unsupported_effect_sequence",
        };
      const taxes = projectRunnerDrawTaxes(
        draw.projectedGrossDrawCount,
        visibleRunnerDrawTaxSourceIds(projected).map((id) =>
          runnerDrawTaxCost(projected, id),
        ),
        projected.runner.credits,
      );
      deps.spendCredits(projected, "runner", taxes.creditsPaid);
      paid += taxes.creditsPaid;
      tags += taxes.tagsAdded;
      drawCount += draw.projectedGrossDrawCount;
      remaining -= draw.projectedGrossDrawCount;
      sourceCount = draw.visibleDrawTaxSourceCount;
      continue;
    }
    // Discard changes hand composition, not the credit/tax prefix. Its exact
    // count is published by the common ordered hand projection; identities
    // remain behind the observation boundary.
    if (effect.kind === "discard_from_grip") continue;
    const result = executeCardImplementationEffects(
      projected,
      {
        sourceCardId: action.source,
        sourceDefinitionId: source.definitionId,
        controller: "runner",
        effectIndexOffset: index,
        creditGainOrdinalOffset: ordinal,
        isEffectSuspended: () =>
          Boolean(projected.pendingCorpCreditGainReplacement),
        gainCredits: (side, amount, gainOrdinal, kind) => {
          const gain = deps.gainCredits(projected, {
            side,
            amount,
            kind,
            sourceCardId: action.source,
            sourceDefinitionId: source.definitionId,
            gainOrdinal,
            reason: "card_resolver",
          });
          if (side === "runner") creditsGained += gain.creditedAmount;
          return gain;
        },
      },
      [effect],
    );
    ordinal = result.creditGainOrdinal;
    if (result.suspendedAtEffectIndex !== undefined)
      return { ...base, complete: false, reason: "credit_gain_replacement" };
  }
  if (sourceCount === undefined) {
    if (hasDraw) throw Error("runner_draw_tax_quote_draw_missing");
    // A recognized resource-only sequence has exactly zero draw obligations.
    sourceCount = 0;
  }
  return {
    ...base,
    complete: true,
    drawCount,
    sourceCount,
    projectedCreditsPaid: paid,
    projectedTagsAdded: tags,
    creditsAfterResourceEffectsAndTaxes: projected.runner.credits,
    ...(hasCreditFormula ? { projectedCreditsGained: creditsGained } : {}),
    ...(deferred?.kind === "remove_tags" && deferred.mode === "up_to_amount"
      ? {
          deferredTagRemoval: {
            mode: "up_to_amount" as const,
            amount: deferred.amount!,
            precedingEffectCount: deferredIndex,
          },
        }
      : {}),
  };
}
