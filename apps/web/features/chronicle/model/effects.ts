import { reportedRigEffect } from "./access-rig-trash";
import { eventFollowups } from "./event-followups";
import { publicityTradeItem } from "./chronicle-runner-bad-publicity";
import { activatedRun } from "./activated-run";
import { isNegativeBreakerTrash } from "./accessed-ice-installation";
import { shouldSuppressChronicleEventItem } from "./projection";
import { germanChronicleTranslate } from "./german-chronicle";
import { runStartLoss } from "./run-credit-payment";
import { paymentSupport } from "./payment-support";
import { endTurnSourceTrash } from "./leave-play-payment";
import type { PublicGameEvent } from "@netgrid/shared";
import type { PublicCardPresentationsById } from "../../cards/public-card-presentation";
import type {
  ChronicleTranslate,
  ChronicleContext,
  ChronicleItem,
  ChronicleViewer,
} from "./types";
import { resolvedEffectsFromPayload, stringValue } from "./payload";
import { cardRunOpening } from "./card-run-opening";
import { chronicleStartTurnEffectGroupFromEvent } from "./grouping";
import {
  endTurnTrashChronicleItems,
  recurringCreditPayoutCounterEffects,
  encounterTaxChronicleItem,
  withForgoneAction,
  insideJobAutoPassChronicleItem,
  tagGainChronicleItem,
  terminalFlatlineChronicleItem,
} from "./effect-details";
import { hasAccessInstalledTrashResult } from "./chronicle-access-trash";
import { accessDamageItem } from "./effect-outcomes";
import { isAdvancementPlacementEffect } from "./chronicle-advancement-placement";
import { shouldMergeCardResolverEffect } from "./card-summary";
import { turnStartOrderChronicleItem, turnStartWithdrawal } from "./chronicle-turn-start-order";
import { chronicleTurnNarration } from "./chronicle-narration";
import { formatChronicleEffect } from "./effect";
import { maintenancePaymentParts } from "./maintenance-payment-chronicle";
import { breakerPayment, pumpPayment } from "./breaker-payment";
import { hasCreditDecision, reportedChoiceEffect } from "./resolved-choices";

export function formatChronicleEffectItems(
  event: PublicGameEvent,
  side: ChronicleViewer,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
  context: Omit<ChronicleContext, "side"> & {
    eventItemSuppressed?: boolean;
    nextEvent?: PublicGameEvent | undefined;
  } = {},
): ChronicleItem[] {
  const effects = resolvedEffectsFromPayload(
    event.publicPayload.resolvedEffects,
  );
  if (hasCreditDecision(event) || effects.some(effect => effect.kind === "resolve_subroutine"))
    translate ??= germanChronicleTranslate;
  const payload = event.publicPayload;
  const actionType = stringValue(payload.actionType) ?? event.type;
  const opening = cardRunOpening(event);
  const followups: ChronicleItem[] = eventFollowups(
    event, cardPresentationsById, translate, context.runGroupServerId, context.nextEvent,
  ).map(({ item }) => item);
  // A run can close the Runner's turn and start the Corp's in one event.
  // Keep the order within each turn, including simultaneous income and choices.
  function inTurnOrder(items: ChronicleItem[]): ChronicleItem[] {
    if (!followups.length || !payload.nextTurnSide) return items;
    const current: ChronicleItem[] = [];
    const next: ChronicleItem[] = [];
    for (const item of items) {
      const group = chronicleStartTurnEffectGroupFromEvent(event, context.turnNumber, item, translate);
      (group ? next : current).push(item);
    }
    return [...current, ...next];
  }
  const t = translate ?? germanChronicleTranslate;
  const turnEndTrashItems = endTurnTrashChronicleItems(event, cardPresentationsById, t);
  const mergedRecurringCreditPayoutCounters =
    recurringCreditPayoutCounterEffects(effects);
  const paidReserves = pumpPayment(event)?.reserves ??
    (translate ? breakerPayment(event)?.reserves : undefined);
  const reserveEffectId = actionType === "repair_card"
    ? maintenancePaymentParts(payload)?.reserve?.effectId
    : undefined;
  const endTurnTrashId = endTurnSourceTrash(payload)?.effectId;
  const supportId = paymentSupport(event, side)?.effectId;
  const runLossId = runStartLoss(event)?.effectId;
  const activation = activatedRun(event);
  const accessSource = payload.ambushDefinitionId ?? payload.accessEffectSourceDefinitionId;
  // Only the event's public summary survives the spectator filter for this access.
  // Read the same resolved damage for everyone, never the number of cards archived.
  const corpTrash = payload.selfDestructTrashedCount !== undefined;
  const accessDamage = corpTrash && payload.damageResolved === true
    ? accessDamageItem(`${event.eventId}:access-damage`, side, t, cardPresentationsById, {
        sourceDefinitionId: accessSource, amount: payload.damageAmount,
        damageType: payload.damageType, cardsTrashed: payload.cardsTrashed,
      })
    : undefined;
  const displayedEffects = effects.filter(
    (effect) =>
      effect.effectId !== endTurnTrashId &&
      effect.effectId !== reserveEffectId &&
      !paidReserves?.some((source) => source.effectId === effect.effectId) &&
      !reportedRigEffect(payload, effect) &&
      !(translate && reportedChoiceEffect(event, effect)) &&
      !(
        payload.eventModificationWindowOpened === true &&
        payload.imminentEventType === "damage" &&
        typeof payload.damagePreventionSourceDefinitionIds === "string" &&
        payload.damagePreventionSourceDefinitionIds.length > 0 &&
        effect.kind === "resolve_subroutine" &&
        (effect.subroutineType === "do_damage" ||
          (effect.subroutineType === "random_damage" && effect.randomDamageApplied === undefined)) &&
        effect.cardsTrashed === undefined &&
        effect.sourceDefinitionId === (payload.eventModificationCauseDefinitionId ?? payload.sourceDefinitionId)
      ) &&
      !(
        effect.reason === "access_effect" && effect.sourceDefinitionId === accessSource &&
        ((effect.kind === "trash_card" && hasAccessInstalledTrashResult(payload) &&
          effect.side === (corpTrash ? "corp" : "runner")) ||
         (effect.kind === "damage" && accessDamage && effect.side === "runner"))
      ) &&
      !(
        translate &&
        isAdvancementPlacementEffect(effect) &&
        (payload.advancementCounterChoiceResolved === true ||
          payload.normalAdvanceOutcomes !== undefined)
      ) &&
      effect.effectId !== opening?.start?.effectId &&
      effect.effectId !== opening?.restriction?.effectId &&
      // Only a visible action can own the loss. A choice rendered entirely
      // through effects still needs the consequence of its marker.
      (!isNegativeBreakerTrash(effect) ||
        (context.eventItemSuppressed ?? shouldSuppressChronicleEventItem(event))) &&
      effect.effectId !== opening?.roll?.effectId &&
      !mergedRecurringCreditPayoutCounters.has(effect) &&
      !(
        translate &&
        typeof payload.subroutineModeSelected === "string" &&
        effect.kind === "resolve_subroutine" &&
        effect.visibility === "public" &&
        effect.sourceDefinitionId === payload.sourceDefinitionId &&
        effect.subroutineIndex === payload.subroutineIndex
      ) &&
      !shouldMergeCardResolverEffect(event, effect) &&
      effect.effectId !== activation?.effectId &&
      effect.effectId !== activation?.roll?.effectId &&
      effect.effectId !== runLossId &&
      effect.effectId !== supportId,
  );
  const effectItems: ChronicleItem[] = [];
  let afterRunStart = 0;
  for (const effect of displayedEffects) {
    const item = formatChronicleEffect(event, effect, side, t, cardPresentationsById, context.runGroupServerId);
    if (item.visibility === "public") {
      if (effect.kind === "add_tags" && effect.amount && effect.amount > 0)
        item.impact = { kind: "tag_gain", amount: effect.amount };
      if (effect.kind === "damage" && effect.reason === "access_effect")
        item.impact = { kind: "access_damage" };
    }
    const result = effect.kind === "resolve_subroutine" ? withForgoneAction(item, effect, t) : item;
    if (Array.isArray(result)) effectItems.push(...result);
    else effectItems.push(result);
    // An immediate encounter can share the action with ordered run-start effects.
    if (effect.reason === "run_start" || effect.reason === "run_start_random_strength_bonus")
      afterRunStart = effectItems.length;
  }
  const cards = cardPresentationsById;
  const trade = context.eventItemSuppressed ? publicityTradeItem(event, cards, t) : undefined;
  const tax = encounterTaxChronicleItem(event, side, cards, t, context);
  const pass = insideJobAutoPassChronicleItem(event, side, cards, t, context.runGroupServerId);
  const tags = tagGainChronicleItem(event, side, effects, cards, t);
  if (tax || pass || tags || accessDamage)
    effectItems.splice(afterRunStart, 0, ...[tax, pass, tags, accessDamage].filter((i): i is ChronicleItem => !!i));
  const terminal = terminalFlatlineChronicleItem(event, side, t);
  const after = translate && turnStartOrderChronicleItem(event, side, translate, cards);
  const withdrawal = translate && payload.nextTurnSide === "corp"
    ? turnStartWithdrawal(event, translate, cards) : undefined;
  const items = inTurnOrder([
    ...effectItems, trade, ...turnEndTrashItems,
    after, withdrawal, ...followups, terminal,
  ].filter((item): item is ChronicleItem => item !== undefined));
  if (!translate) return items;
  return items.map((item) => {
    const startTurnGroup = chronicleStartTurnEffectGroupFromEvent(
      event, context.turnNumber, item, translate,
    );
    return chronicleTurnNarration(item, side, {
      ...context,
      ...(cards ? { cardPresentationsById: cards } : {}),
      ...(startTurnGroup ? { turnSide: startTurnGroup.kind } : {}),
    }, translate);
  });
}
