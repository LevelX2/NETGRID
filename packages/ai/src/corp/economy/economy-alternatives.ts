import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { corpImmediateEconomyGainFromHint } from "../../runtime/corp-canonical-credit-facts";
import type { AiDecisionInput, LegalAction, PlayerView } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import {
  economyProjectionIsExact,
  exactCreditDelta,
} from "../../plans/turn-projection";
import { visibleCorpOperationSources } from "../../runtime/corp-operation-origin";
import type { CorpEconomyNeedSignal } from "./economy-types";

/** Printed conditional opportunity only: actual next play is always a new
 * native offer. No unseen identity, ordering, seed or probability is used. */
export function fixedIncomeOpportunity(id: number) {
  const card = planningCardByDefinitionId(id),
    hint = AI_HINTS_BY_CARD.get(id);
  const cost = planningCardFactsByDefinitionId(id)?.playCost,
    abilities = card?.engine.abilities;
  if (
    card?.side !== "corp" ||
    card.cardType !== "operation" ||
    cost?.kind !== "fixed" ||
    !Number.isSafeInteger(cost.credits) ||
    cost.credits < 0 ||
    hint?.quality?.hintReviewed !== true ||
    hint.quality.needsHumanReview === true ||
    abilities?.length !== 1
  )
    return;
  const ability = abilities[0];
  if (
    ability?.kind !== "on_play" ||
    ability.costs !== "printed" ||
    ability.condition !== undefined ||
    ability.effects.length !== 1
  )
    return;
  const effect = ability.effects[0];
  if (
    effect?.kind !== "gain_credits" ||
    effect.per !== undefined ||
    effect.condition !== undefined ||
    effect.recipient !== "controller" ||
    effect.visibility !== "public" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount <= cost.credits ||
    corpImmediateEconomyGainFromHint(hint) !== effect.amount
  )
    return;
  return { cost: cost.credits, net: effect.amount - cost.credits };
}

// A price names a possible use of funds, never a future LegalAction. Keep
// the private copy here, even when reaching the price takes several steps.
export function operationFundingTargets(input: AiDecisionInput) {
  const available = corpGeneralCredits(input.playerView.own);
  return new Map(
    visibleCorpOperationSources(input).flatMap((card) => {
      const terms =
        card.definitionId === undefined
          ? undefined
          : fixedIncomeOpportunity(card.definitionId);
      return terms && terms.cost > available
        ? [[card.instanceId, terms] as const]
        : [];
    }),
  );
}

export function economyBalance(own: PlayerView["own"]) {
  return {
    general: corpGeneralCredits(own),
    installRezOnly: own.installRezOnlyCredits ?? 0,
    forfeit: own.corpCreditGainDebt ?? 0,
    dueAtTurnEnd: own.corpEndTurnCreditObligation?.creditsDue ?? 0,
  };
}

// A source may be retained, assigned to another plan or recommended against.
// Its immediate receipt has the same terms regardless of that preference.
export function immediateReceipt(
  candidate: ActionSemanticCandidate,
  debt: number,
) {
  if (!economyProjectionIsExact(candidate)) return;
  const p = candidate.economyProjection;
  if (
    p.grossLiquidCreditGain === undefined ||
    p.netLiquidCreditGain === undefined
  )
    return;
  const net = exactCreditDelta(candidate, undefined, debt);
  return {
    gross: p.grossLiquidCreditGain,
    intercepted: p.netLiquidCreditGain - net,
    net,
    upfront: p.creditCost,
    clicks: p.clickCost,
    cardsConsumed: p.cardsConsumed,
    cardsDrawn: p.cardsDrawn,
  };
}

// Ordinary Corp gains can be allocated before interception. The chosen
// liquid route is usable only after the Engine's separate resolution.
export function hasCreditAllocation(view: PlayerView) {
  return view.servers.some((s) =>
    s.root.some(
      (c) =>
        c.rezzed &&
        c.known &&
        c.definitionId &&
        planningCardByDefinitionId(c.definitionId)?.engine
          .remainingReplacementLongtail?.kind ===
          "basic_credit_diversion_to_recurring_credits",
    ),
  );
}

type Diversion = {
  divertedCredits: number;
  hostedCredits: number;
  requiredPayoutTurns: number;
};

// Only amounts and terms reach the evaluator. Identity and authority stay
// with the head's invocation. In particular a pending allocation cannot be
// spent, and paying into storage does not create liquid income.
export function economyAlternative(
  view: PlayerView,
  candidate: ActionSemanticCandidate,
  action: LegalAction,
  needs: readonly CorpEconomyNeedSignal[],
  diversion?: Diversion,
) {
  const before = economyBalance(view.own);
  const projection = candidate.economyProjection;
  if (diversion)
    return {
      before,
      kind: "diversion" as const,
      timing: "allocation_choice" as const,
      diverted: diversion.divertedCredits,
      stored: diversion.hostedCredits,
      payoutTurns: diversion.requiredPayoutTurns,
    };
  if (projection?.restrictedCreditPayout)
    return {
      before,
      kind: "restricted" as const,
      timing: "immediate" as const,
      ...projection.restrictedCreditPayout,
    };
  // A declined repair can still be a legal direct command. The quote
  // describes a restored ability, never an automatic future withdrawal.
  if (candidate.semanticActionType === "card_state.repair") {
    const repair = needs.find(
      (n) => n.kind === "restore_income" && n.actionIds[0] === action.actionId,
    );
    if (repair?.kind === "restore_income") {
      const q = repair.quote;
      return {
        before,
        kind: "repair" as const,
        timing: q.futureActivations,
        upfront: q.currentCost.credits,
        clicks: q.currentCost.clicks,
        clicksAfter: q.actionsAfterRepair,
        currentPerAction: q.currentIncomePerAction,
        restoredPerAction: q.restoredIncome.creditedGain,
      };
    }
  }
  const capacity = candidate.actionCapacityProjection;
  if (
    (action.type === "trigger_ability" ||
      action.type === "activated_card_ability") &&
    capacity?.reliability === "guaranteed" &&
    capacity.timing === "immediate" &&
    capacity.followupActionCapacity > 0
  ) {
    return {
      before,
      kind: "capacity" as const,
      timing: capacity.timing,
      additionalActions: capacity.followupActionCapacity,
      restriction: capacity.restriction,
      allowedActions: [...capacity.allowedActionTypes],
      countersSpent: capacity.sourceCounterCost ?? 0,
    };
  }
  const receipt = immediateReceipt(candidate, before.forfeit);
  if (!receipt) {
    if (projection?.storedCreditsAdded)
      return {
        before,
        kind: "deposit" as const,
        timing: "setup" as const,
        stored: projection.storedCreditsAdded,
      };
    return { before, kind: "other" as const };
  }
  const withdrawal =
    action.type === "activated_card_ability"
      ? needs.find(
          (n) =>
            n.kind === "convert_visible_card_payout" &&
            n.actionIds[0] === action.actionId,
        )
      : undefined;
  const payout =
    withdrawal?.kind === "convert_visible_card_payout"
      ? withdrawal.conversion.payoutSource
      : undefined;
  const source =
    action.type === "gain_credit" && action.source === "basic_action"
      ? ("basic" as const)
      : action.type === "play_operation"
        ? ("operation" as const)
        : action.corpIceSaleQuote?.stage === "sell"
          ? ("ice_sale" as const)
          : (payout ??
            (projection?.sourcePool === "finite"
              ? ("hosted_credit_pool" as const)
              : action.type === "activated_card_ability"
                ? ("activation" as const)
                : ("other" as const)));
  const timing = hasCreditAllocation(view)
    ? ("allocation_choice" as const)
    : ("immediate" as const);
  const stock =
    source === "hosted_credit_pool"
      ? view.servers
          .flatMap((s) => s.root)
          .find((card) => card.known && card.instanceId === action.source)
          ?.counters?.bit
      : undefined;
  return {
    before,
    kind: "receipt" as const,
    timing,
    ...(stock !== undefined ? { stockBefore: stock } : {}),
    source,
    ...receipt,
    generalAfter: before.general + receipt.net,
    ...(projection?.storedCreditsTaken !== undefined
      ? { withdrawn: projection.storedCreditsTaken }
      : {}),
  };
}
