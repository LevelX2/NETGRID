import { isOneShotTagAvoidance, readOneShotTagAvoidance, turnEndTagResults } from "./chronicle-tag-shield";
import { readRunRewind } from "./chronicle-run-rewind";
import { assertFortVirusCounterEffectKind, isFortVirusCounterEffect } from "./event-details/counters";
import { isPublicResolvedGameEffectId } from "@netgrid/shared";
import { reportedRigEffect } from "./access-rig-trash";
import { eventFollowups } from "./event-followups";
import { publicityTradeItem } from "./chronicle-runner-bad-publicity";
import { activatedRun } from "./activated-run";
import { isNegativeBreakerTrash } from "./accessed-ice-installation";
import { germanChronicleTranslate } from "./german-chronicle";
import { RunPaymentScope, runStartLoss, runDecisionPaymentProblem } from "./run-credit-payment";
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
import { turnStartSideFor } from "./grouping";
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
import { reportedAdvancementEffect } from "./chronicle-advancement-placement";
import { shouldMergeCardResolverEffect } from "./card-summary";
import { turnStartOrderChronicleItem, corpTurnStartQuestion, isTurnStartTagRollEffect, turnStartTagRollReceipts, turnStartTagRollOwnsReceived, turnStartTagRollDecisionItem } from "./chronicle-turn-start-order";
import { chronicleTurnNarration } from "./chronicle-narration";
import { formatChronicleEffect } from "./effect";
import { maintenancePaymentParts } from "./maintenance-payment-chronicle";
import {
  breakerPayment,
  pumpPayment,
  breakCostReceiptProblem,
} from "./breaker-payment";
import { reportedChoiceEffect, type ChoiceEvent } from "./resolved-choices";

export function formatChronicleEffectItems(
  event: ChoiceEvent,
  side: ChronicleViewer,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate = germanChronicleTranslate,
  context: Omit<ChronicleContext, "side"> & {
    eventItemSuppressed: boolean;
    nextEvent?: PublicGameEvent | undefined;
  },
): ChronicleItem[] {
  const runPayments = context.runPayments ?? new RunPaymentScope();
  if (breakCostReceiptProblem(event) || runDecisionPaymentProblem(event, runPayments)) return [];
  // A malformed fort receipt must not silently disappear in the generic
  // numeric effect parser, or collapse two physical sources by one ID.
  const rawEffects = event.publicPayload.resolvedEffects;
  turnEndTagResults(event);
  if (Array.isArray(rawEffects)) {
    for (const effect of rawEffects) {
      if (!effect) continue;
      if (isOneShotTagAvoidance(effect)) {
        const receipt = readOneShotTagAvoidance(event, effect);
        if (!receipt || !isPublicResolvedGameEffectId(effect.effectId) ||
            rawEffects.filter(candidate => candidate?.effectId === effect.effectId).length !== 1 ||
            rawEffects.filter(candidate => candidate?.tagPrevention?.kind === receipt.kind &&
              "grantId" in candidate.tagPrevention && candidate.tagPrevention.grantId === receipt.grantId).length !== 1)
          throw Error("chronicle_tag_avoidance_effect_id_invalid");
      }
      if (!isFortVirusCounterEffect(effect)) continue;
      assertFortVirusCounterEffectKind(effect);
      if (!isPublicResolvedGameEffectId(effect.effectId) ||
          rawEffects.filter(candidate => candidate?.effectId === effect.effectId).length !== 1)
        throw Error("chronicle_fort_virus_counter_effect_id_invalid");
    }
  }
  const turnEndTrashItems = endTurnTrashChronicleItems(event, cardPresentationsById, t);
  const rollReceipts = turnStartTagRollReceipts(event, cardPresentationsById);
  const effects = resolvedEffectsFromPayload(rawEffects);
  const payload = event.publicPayload;
  const actionType = stringValue(payload.actionType) ?? event.type;
  const opening = cardRunOpening(event);
  const mergedRecurringCreditPayoutCounters =
    recurringCreditPayoutCounterEffects(effects);
  const paidReserves = (pumpPayment(event) ?? breakerPayment(event))?.reserves;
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
  const rewind = readRunRewind(event);
  const displayedEffects = effects.filter(
    (effect) =>
      (!isTurnStartTagRollEffect(effect) || (rollReceipts.results.has(effect.effectId) && !event.rejectedRollEffectIds?.has(effect.effectId))) &&
      !(rewind !== undefined && effect.kind === "resolve_subroutine" &&
        effect.subroutineType === "rewind_run_to_rezzed_ice_by_die") &&
      effect.effectId !== endTurnTrashId &&
      effect.effectId !== reserveEffectId &&
      !paidReserves?.some((source) => source.effectId === effect.effectId) &&
      !reportedRigEffect(payload, effect) &&
      !reportedChoiceEffect(event, effect) &&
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
      !reportedAdvancementEffect(payload, effect) &&
      effect.effectId !== opening?.start?.effectId &&
      effect.effectId !== opening?.restriction?.effectId &&
      // Only a visible action can own the loss. A choice rendered entirely
      // through effects still needs the consequence of its marker.
      (!isNegativeBreakerTrash(effect) ||
        context.eventItemSuppressed) &&
      effect.effectId !== opening?.roll?.effectId &&
      !mergedRecurringCreditPayoutCounters.has(effect) &&
      !(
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
  const decision = turnStartTagRollDecisionItem(event, t, cardPresentationsById);
  const effectItems: ChronicleItem[] = decision ? [decision] : [];
  let afterRunStart = 0;
  for (const effect of displayedEffects) {
    const item = turnEndTrashItems.find(item => item.id === `${event.eventId}:effect:${effect.effectId}`)
      ?? formatChronicleEffect(event, effect, side, t, cardPresentationsById, context.runGroupServerId, runPayments);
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
  const tax = encounterTaxChronicleItem(event, side, cards, t, { ...context, runPayments });
  const pass = insideJobAutoPassChronicleItem(event, side, cards, t, context.runGroupServerId);
  const tags = rollReceipts.hasResult || turnStartTagRollOwnsReceived(event, rollReceipts.received) ? undefined : tagGainChronicleItem(event, side, effects, cards, t);
  if (tax || pass || tags || accessDamage)
    effectItems.splice(afterRunStart, 0, ...[tax, pass, tags, accessDamage].filter((i): i is ChronicleItem => !!i));
  const terminal = terminalFlatlineChronicleItem(event, side, t);
  const order = turnStartOrderChronicleItem(event, side, t, cards);
  const question = corpTurnStartQuestion(event, t, cards);
  const followups = eventFollowups(event, cards, t, context.runGroupServerId, context.nextEvent);

  // The same run can close the Runner's turn and start the Corp's.
  // Partition by the recorded boundary, preserving order within each turn.
  const current: ChronicleItem[] = [];
  const next: ChronicleItem[] = [];
  const narration = { ...context, ...(cards ? { cardPresentationsById: cards } : {}) };
  for (const item of [
    ...effectItems, trade, order, question,
    ...followups.map(f => f.item), terminal,
  ]) {
    if (!item) continue;
    const turnSide = turnStartSideFor(event, item);
    (turnSide ? next : current).push(chronicleTurnNarration(
      item, side, turnSide ? { ...narration, turnSide } : narration, t,
    ));
  }
  return current.concat(next);
}
