import { runEndFollowups } from "./run-end-followups";
import { activatedRun } from "./activated-run";
import { isNegativeBreakerTrash, negativeBreakerTrashText } from "./accessed-ice-installation";
import { shouldSuppressChronicleEventItem } from "./projection";
import { germanChronicleTranslate } from "./german-chronicle";
import { runStartLoss } from "./run-credit-payment";
import { paymentSupport } from "./payment-support";
import { endTurnSourceTrash } from "./leave-play-payment";
import type { PublicGameEvent, PublicResolvedGameEffect } from "@netgrid/shared";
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
  successfulRunCreditGainChronicleItem,
  aiBoonRunStrengthChronicleItem,
  encounterTaxChronicleItem,
  traceHardwareWreckerChronicleItem,
  runnerForgoneActionChronicleItem,
  insideJobAutoPassChronicleItem,
  tagGainChronicleItem,
  terminalFlatlineChronicleItem,
} from "./effect-details";
import { hasAccessInstalledTrashResult } from "./chronicle-access-trash";
import { isAdvancementPlacementEffect } from "./chronicle-advancement-placement";
import { shouldMergeCardResolverEffect } from "./card-summary";
import { turnStartOrderChronicleItem } from "./chronicle-turn-start-order";
import { endTurnCreditPayoutChronicleItem } from "./effect-outcomes";
import { formatSemanticChronicleEffect } from "./localized-effect";
import { chronicleEffectDetail } from "./effect-detail";
import { chronicleTurnNarration } from "./chronicle-narration";
import { formatChronicleEffect } from "./effect";
import { deflectionItem } from "./deflection";
import { maintenancePaymentParts } from "./maintenance-payment-chronicle";
import { breakerPayment, pumpPayment } from "./breaker-payment";
import { reportedChoiceEffect } from "./resolved-choices";

export function formatChronicleEffectItems(
  event: PublicGameEvent,
  side: ChronicleViewer,
  cardPresentationsById?: PublicCardPresentationsById,
  translate?: ChronicleTranslate,
  context: Omit<ChronicleContext, "side"> & { eventItemSuppressed?: boolean } = {},
): ChronicleItem[] {
  const effects = resolvedEffectsFromPayload(
    event.publicPayload.resolvedEffects,
  );
  const payload = event.publicPayload;
  const actionType = stringValue(payload.actionType) ?? event.type;
  const opening = cardRunOpening(event);
  const followups: ChronicleItem[] = runEndFollowups(event, cardPresentationsById, translate, context.runGroupServerId)
    .map(({ item }) => item);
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
  const turnEndTrashItems = endTurnTrashChronicleItems(
    event,
    cardPresentationsById,
    translate,
  );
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
  const displayedEffects = effects.filter(
    (effect) =>
      effect.effectId !== endTurnTrashId &&
      effect.effectId !== reserveEffectId &&
      !paidReserves?.some((source) => source.effectId === effect.effectId) &&
      !(translate && reportedChoiceEffect(event, effect)) &&
      !(
        payload.eventModificationWindowOpened === true &&
        payload.imminentEventType === "damage" &&
        typeof payload.damagePreventionSourceDefinitionIds === "string" &&
        payload.damagePreventionSourceDefinitionIds.length > 0 &&
        effect.kind === "resolve_subroutine" &&
        effect.subroutineType === "do_damage" &&
        effect.sourceDefinitionId === payload.sourceDefinitionId
      ) &&
      !(
        translate &&
        hasAccessInstalledTrashResult(payload) &&
        effect.kind === "trash_card" &&
        effect.reason === "access_effect" &&
        effect.sourceDefinitionId === payload.ambushDefinitionId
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
  function breakerTrashItem(effect: PublicResolvedGameEffect): ChronicleItem {
    const t = translate ?? germanChronicleTranslate;
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "card", importance: "normal", visibility: "public",
      ...negativeBreakerTrashText(effect, cardPresentationsById, t),
      chips: [], cardDetailLines: [], groupLabel: t("group.card"),
    };
  }
  const successfulRunCreditItem = successfulRunCreditGainChronicleItem(
    event,
    side,
    cardPresentationsById,
    translate,
  );
  const encounterTaxItem = encounterTaxChronicleItem(
    event, side, cardPresentationsById, translate, context,
  );
  const traceHardwareWreckerItem = traceHardwareWreckerChronicleItem(
    event, side, cardPresentationsById, translate,
  );
  // This trace ends the run before it deals its own damage.
  const afterRun = payload.runEndDamagePosition === "beforeActionDamage";
  if (afterRun && traceHardwareWreckerItem) followups.push(traceHardwareWreckerItem);
  if (translate) {
    const turnStartOrderItem = turnStartOrderChronicleItem(
      event,
      side,
      translate,
      cardPresentationsById,
    );
    const extraItems = [
      aiBoonRunStrengthChronicleItem(event, translate),
      encounterTaxItem,
      endTurnCreditPayoutChronicleItem(
        event,
        side,
        cardPresentationsById,
        translate,
      ),
      afterRun ? undefined : traceHardwareWreckerItem,
      runnerForgoneActionChronicleItem(event, effects, translate),
    ].filter((item): item is ChronicleItem => item !== undefined);
    const insideJobAutoPassItem = insideJobAutoPassChronicleItem(
      event,
      side,
      cardPresentationsById,
      translate,
    );
    const effectItems = displayedEffects.map((effect) => {
      if (isNegativeBreakerTrash(effect)) return breakerTrashItem(effect);
      if (
        effect.kind === "resolve_subroutine" && effect.subroutineType === "deflect_run" &&
        effect.visibility === "public"
      ) return deflectionItem(event, effect, side, cardPresentationsById, translate, context.runGroupServerId);
      const item = formatSemanticChronicleEffect(
        event,
        effect,
        side,
        translate,
        cardPresentationsById,
        context.runGroupServerId,
      );
      return {
        ...item,
        ...chronicleEffectDetail(
          event,
          effect,
          item,
          side,
          translate,
          cardPresentationsById,
          context.runGroupServerId,
        ),
      };
    });
    const tagGainItem = tagGainChronicleItem(
      event,
      side,
      effects,
      cardPresentationsById,
      translate,
    );
    const terminalItem = terminalFlatlineChronicleItem(event, side, translate);
    return inTurnOrder([
      ...extraItems,
      ...(insideJobAutoPassItem ? [insideJobAutoPassItem] : []),
      ...(successfulRunCreditItem ? [successfulRunCreditItem] : []),
      ...(tagGainItem ? [tagGainItem] : []),
      ...effectItems,
      ...turnEndTrashItems,
      ...(turnStartOrderItem ? [turnStartOrderItem] : []),
      ...followups,
      ...(terminalItem ? [terminalItem] : []),
    ]).map((item) => {
      const startTurnGroup = chronicleStartTurnEffectGroupFromEvent(
        event,
        context.turnNumber,
        item,
        translate,
      );
      return chronicleTurnNarration(
        item,
        side,
        {
          ...context,
          ...(cardPresentationsById ? { cardPresentationsById } : {}),
          ...(startTurnGroup ? { turnSide: startTurnGroup.kind } : {}),
        },
        translate,
      );
    });
  }
  const effectItems = displayedEffects.map((effect) =>
    isNegativeBreakerTrash(effect) ? breakerTrashItem(effect) :
      formatChronicleEffect(event, effect, side, cardPresentationsById),
  );
  const payloadItem = endTurnCreditPayoutChronicleItem(
    event,
    side,
    cardPresentationsById,
  );
  const tagGainItem = tagGainChronicleItem(
    event,
    side,
    effects,
    cardPresentationsById,
  );
  const aiBoonRunStrengthItem = aiBoonRunStrengthChronicleItem(event);
  const insideJobAutoPassItem = insideJobAutoPassChronicleItem(
    event,
    side,
    cardPresentationsById,
  );
  const runnerForgoneActionItem = runnerForgoneActionChronicleItem(
    event,
    effects,
  );
  const terminalItem = terminalFlatlineChronicleItem(event, side);
  return inTurnOrder([
    ...(aiBoonRunStrengthItem ? [aiBoonRunStrengthItem] : []),
    ...(insideJobAutoPassItem ? [insideJobAutoPassItem] : []),
    ...(encounterTaxItem ? [encounterTaxItem] : []),
    ...(successfulRunCreditItem ? [successfulRunCreditItem] : []),
    ...(payloadItem ? [payloadItem] : []),
    ...(!afterRun && traceHardwareWreckerItem ? [traceHardwareWreckerItem] : []),
    ...(tagGainItem ? [tagGainItem] : []),
    ...effectItems,
    ...turnEndTrashItems,
    ...(runnerForgoneActionItem ? [runnerForgoneActionItem] : []),
    ...followups,
    ...(terminalItem ? [terminalItem] : []),
  ]);
}
