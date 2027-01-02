import {
  isPublicResolvedGameEffectId,
  type PublicGameEvent,
  type PublicResolvedGameEffect,
} from "@netgrid/shared";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
  requirePublicCardTitle,
} from "../../cards/public-card-presentation";
import type {
  ChronicleTranslate,
  ChronicleContext,
  ChronicleItem,
  ChronicleViewer,
} from "./types";
import {
  stringValue,
  positiveIntegerValue,
  numberValue,
} from "./payload";
import {
  cardDefinitionIdValue,
} from "../../cards/card-definition-id";
import { semanticChronicleSubject, ensurePeriod, uniqueChips } from "./wording";
import { choiceTagGain } from "./resolved-choices";
import { INSIDE_JOB_ID } from "./card-ids";
import { encounterTax } from "./run-credit-payment";
import { runnerReservePaymentText } from "./credit-payment";
import { chronicleServerLabel, runTargetInHeading } from "./chronicle-public-location";
import {
  tagGainAmountFromPublicPayload,
  nonNegativePayloadCount,
  runnerTagsAfterTagGain,
} from "./damage-and-tags";
import {
  citySurveillanceOutcome,
  shouldMergeCardResolverEffect,
} from "./card-summary";

export function endTurnTrashChronicleItems(
  event: PublicGameEvent,
  cards: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): ChronicleItem[] {
  const payload = event.publicPayload;
  const raw = Array.isArray(payload.resolvedEffects) ? payload.resolvedEffects : [];
  const effects = raw.filter(effect => effect?.reason === "delayed_corp_installed_trash_at_turn_end");
  // The retired CSV was never the public mutation receipt. Do not recover
  // a result from it, or turn a missing current result into an ordinary trash.
  if (!effects.length && (payload.corpInstalledCardsTrashedAtTurnEnd !== undefined ||
      payload.corpInstalledCardTrashAtTurnEndDefinitionIds !== undefined))
    throw Error("chronicle_delayed_corp_trash_unbound");
  return effects.map(effect => {
    if (effect.kind !== "trash_card" || effect.side !== "corp" ||
        effect.visibility !== "public" || effect.amount !== 1 || effect.atTurnStart ||
        !isPublicResolvedGameEffectId(effect.effectId) ||
        raw.filter(candidate => candidate?.effectId === effect.effectId).length !== 1 ||
        effect.sourceCardInstanceId !== undefined || effect.targetCardInstanceId !== undefined ||
        effect.sourceDefinitionId !== undefined || effect.sourceTitle !== undefined)
      throw Error("chronicle_delayed_corp_trash_unbound");
    const hidden = effect.redactedKind === "installed_card";
    const cardDefinitionId = cardDefinitionIdValue(effect.cardDefinitionId);
    if (hidden ? effect.cardDefinitionId !== undefined || effect.cardTitle !== undefined
        : effect.redactedKind !== undefined || cardDefinitionId === undefined)
      throw Error("chronicle_delayed_corp_trash_unbound");
    const card = hidden ? undefined : publicCardTitle(cardDefinitionId, cards);
    if (!hidden && !card) throw Error("chronicle_delayed_corp_trash_unbound");
    return {
      id: `${event.eventId}:effect:${effect.effectId}`,
      category: "card",
      importance: "important",
      visibility: "public",
      icon: "discard",
      actor: "corp",
      title: card ? t("effect.cardTrashedAtTurnEnd", { card })
        : t("details.hiddenTrash", { side: "corp" }),
      chips: [t("effect.trashAtTurnEndChip")],
      ...(card && cardDefinitionId !== undefined ? { cardDefinitionId, cardTitle: card } : {}),
      cardDetailLines: [],
      groupLabel: t("group.card"),
    };
  });
}

export function recurringCreditPayoutCounterEffects(
  effects: PublicResolvedGameEffect[],
): Set<PublicResolvedGameEffect> {
  const payoutReason = "installed_economy_start_of_corp_turn";
  const matchedGains = new Set<PublicResolvedGameEffect>();
  const countersToMerge = new Set<PublicResolvedGameEffect>();

  for (const counterEffect of effects) {
    const sourceCardInstanceId = stringValue(
      counterEffect.sourceCardInstanceId,
    );
    const removed = positiveIntegerValue(counterEffect.removedCounterAmount);
    if (
      counterEffect.kind !== "counter_change" ||
      counterEffect.reason !== payoutReason ||
      counterEffect.counterType !== "recurring_credit" ||
      counterEffect.visibility !== "public" ||
      !sourceCardInstanceId ||
      !removed
    )
      continue;

    const matchingGain = effects.find(
      (candidate) =>
        !matchedGains.has(candidate) &&
        candidate.kind === "gain_credits" &&
        candidate.reason === payoutReason &&
        candidate.visibility === "public" &&
        candidate.side === counterEffect.side &&
        candidate.sourceDefinitionId === counterEffect.sourceDefinitionId &&
        candidate.sourceCardInstanceId === sourceCardInstanceId &&
        numberValue(candidate.amount) === removed,
    );
    if (!matchingGain) continue;
    matchedGains.add(matchingGain);
    countersToMerge.add(counterEffect);
  }

  return countersToMerge;
}

export function terminalFlatlineChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  translate: ChronicleTranslate,
): ChronicleItem | undefined {
  if (event.publicPayload.gameEndReason !== "flatline") return undefined;
  const outcome =
    side === "observer"
      ? "flatlineObserved"
      : side === "runner"
        ? "flatlineLost"
        : "flatlineWon";
  return {
    id: `${event.eventId}:game-end:flatline`,
    category: "danger",
    importance: "critical",
    visibility: "public",
    actor: "runner",
    title: translate(`outcome.${outcome}`),
    chips: [translate("effect.flatline")],
    cardDetailLines: [],
    groupLabel: translate("group.danger"),
  };
}

export function withForgoneAction(
  item: ChronicleItem,
  effect: PublicResolvedGameEffect,
  t: ChronicleTranslate,
): ChronicleItem | ChronicleItem[] {
  const number = positiveIntegerValue(effect.runnerForgoneActionOrdinal);
  if (item.visibility === "redacted" ||
      (effect.subroutineType !== "end_the_run_and_runner_forgoes_next_action" &&
       !(number && effect.subroutineType === "set_runner_forgo_next_action"))) return item;
  const source = item.cardTitle;
  if (!source) throw Error("chronicle_forgone_action_source_missing");
  return [item, {
    id: `${item.id}:runner-forgone-action`,
    category: "danger", importance: "important", visibility: item.visibility, actor: "runner",
    title: number ? t("details.runnerForgone", { number, source })
      : t("details.runnerForgonePending", { source }),
    chips: number ? [source, t("details.actionNumber", { number })] : [source],
    ...(item.cardDefinitionId ? { cardDefinitionId: item.cardDefinitionId } : {}),
    cardTitle: source, cardDetailLines: [], groupLabel: t("group.danger"),
  }];
}

export function encounterTaxChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  cardPresentationsById: PublicCardPresentationsById | undefined,
  translate: ChronicleTranslate,
  context: Omit<ChronicleContext, "side"> = {},
): ChronicleItem | undefined {
  const tax = encounterTax(event, context.runPayments);
  if (!tax || (tax.status === "pending" && context.encounterFundingSettled))
    return;
  const name = (id: typeof tax.source) => publicCardTitle(id, cardPresentationsById);
  const source = name(tax.source);
  const card = name(tax.ice);
  if (!source || !card) throw Error("chronicle_encounter_tax_card_missing");
  const server = chronicleServerLabel(tax.server, translate);
  const p = event.publicPayload;
  // After an immediate pass, runDestination describes the *next* ICE.
  const position =
    (p.actionType ?? event.type) !== "continue_run" || p.serverId !== tax.server
      ? undefined
      : p.runPhase === "movement"
        ? positiveIntegerValue(p.passedIcePosition)
        : p.runPhase === "encounter_ice" && p.runDestination === "ice"
          ? positiveIntegerValue(p.runDestinationIcePosition)
          : undefined;
  const grouped = context.runGroupServerId === tax.server;
  const ice = position
    ? grouped
      ? translate("details.numberedNamedIce", { number: position, ice: card })
      : translate("details.namedIcePosition", { card, server, position })
    : grouped ? card : translate("details.cardAtFort", { card, server });
  const subject = semanticChronicleSubject("runner", side, false, translate);
  const title = tax.status === "paid"
    ? translate("details.encounterTaxPaid", {
        subject, source, ice,
        payment: runnerReservePaymentText(tax.payment, name, translate),
      })
    : translate(
        tax.status === "pending" ? "details.encounterTaxPending" : "details.encounterTaxUnpaid",
        { subject, source, ice, amount: tax.due },
      );
  return {
    id: `${event.eventId}:encounter-tax`,
    category: "run",
    importance: tax.status === "unpaid" ? "critical" : "important",
    visibility: "public",
    actor: "runner",
    encounterTaxStatus: tax.status,
    title,
    chips: [],
    cardDefinitionId: tax.source,
    cardTitle: source,
    cardDetailLines: [],
    groupLabel: translate("group.run", { server }),
  };
}

export function insideJobAutoPassChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  cards: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
  groupServerId?: string | null,
): ChronicleItem | undefined {
  const p = event.publicPayload;
  if (p.runStartBypassAutoPassedIce !== true) return;
  const source = requirePublicCardTitle(INSIDE_JOB_ID, cards);
  const target = requirePublicCardTitle(cardDefinitionIdValue(p.runStartBypassPassedIceDefinitionId), cards);
  const number = positiveIntegerValue(p.passedIcePosition);
  const server = chronicleServerLabel(stringValue(p.serverId) ?? stringValue(p.serverLabel), t);
  const grouped = runTargetInHeading(groupServerId, p);
  const ice = number
    ? grouped || !(p.serverId ?? p.serverLabel)
      ? t("details.numberedNamedIce", { number, ice: target })
      : t("details.namedIcePosition", { card: target, server, position: number })
    : target;
  return {
    id: `${event.eventId}:inside-job-auto-pass`,
    category: "run", importance: "important", visibility: "public", actor: "runner",
    title: t("event.iceBypassedByInsideJob", {
      subject: semanticChronicleSubject("runner", side, false, t), ice, source,
    }),
    description: t("event.insideJobBypassDescription"),
    chips: [source, ice],
    cardDefinitionId: INSIDE_JOB_ID, cardTitle: source, cardDetailLines: [],
    groupLabel: t("group.run", { server }),
  };
}

export function tagGainChronicleItem(
  event: PublicGameEvent,
  side: ChronicleViewer,
  effects: PublicResolvedGameEffect[],
  cards: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): ChronicleItem | undefined {
  const payload = event.publicPayload ?? {};
  const tagsAdded = tagGainAmountFromPublicPayload(payload);
  if (tagsAdded <= 0) return undefined;
  if (choiceTagGain(payload) === tagsAdded) return;
  const actionType = stringValue(payload.actionType) ?? event.type;
  if (actionType === "resolve_choice" && citySurveillanceOutcome(payload)?.tagsAdded === tagsAdded) return;
  const hasSeparateResolvedTagItem = effects.some(
    (effect) =>
      effect.kind === "add_tags" &&
      !shouldMergeCardResolverEffect(event, effect) &&
      (numberValue(effect.amount) ?? 0) > 0,
  );
  if (hasSeparateResolvedTagItem) return undefined;

  const drawTaxTagsAdded = Math.max(
    nonNegativePayloadCount(payload.drawTaxTagsAdded) ?? 0,
    nonNegativePayloadCount(payload.citySurveillanceTagsAdded) ?? 0,
    nonNegativePayloadCount(payload.citySurveillanceTags) ?? 0,
  );
  const drawTaxOnly =
    nonNegativePayloadCount(payload.tagsAdded) === undefined &&
    drawTaxTagsAdded > 0;
  const sourceDefinitionId = drawTaxOnly
    ? 525
    : (payload.runEndTagSourceDefinitionId ??
      cardDefinitionIdValue(payload.sourceDefinitionId) ??
      cardDefinitionIdValue(payload.cardDefinitionId) ??
      cardDefinitionIdValue(payload.traceAutoSuccessSourceDefinitionId));
  const primarySourceTitle = drawTaxOnly
    ? requirePublicCardTitle(sourceDefinitionId, cards)
    : publicCardTitle(sourceDefinitionId, cards) ?? stringValue(payload.sourceTitle) ?? stringValue(payload.title);
  const otherSource = publicCardTitle(cardDefinitionIdValue(payload.traceAutoSuccessSourceDefinitionId), cards);
  const sourceTitles = uniqueChips([primarySourceTitle, otherSource].filter((v): v is string => !!v));
  const runnerTagsAfter = runnerTagsAfterTagGain(payload);
  const you = side === "runner";
  const parts: string[] = [];
  if (sourceTitles.length)
    parts.push(t("effect.tagGainSource", { sources: sourceTitles.join(" / ") }));
  if (runnerTagsAfter !== undefined)
    parts.push(t(you ? "effect.tagGainCurrentYou" : "effect.tagGainCurrentRunner", { amount: runnerTagsAfter }));

  return {
    id: `${event.eventId}:tag-gain`,
    category: "danger",
    impact: { kind: "tag_gain", amount: tagsAdded },
    importance: "important",
    visibility: "public",
    actor: "runner",
    title: t(you ? "effect.tagGainTitleYou" : "effect.tagGainTitleRunner", {
      subject: t(you ? "actor.you" : "actor.runner"), amount: tagsAdded,
    }),
    ...(parts.length ? { description: ensurePeriod(parts.join(". ")) } : {}),
    chips: uniqueChips([
      t("side.runner"), t("effect.tagGainedChip"), t("effect.tagsAddedChip", { amount: tagsAdded }),
      ...(runnerTagsAfter === undefined ? [] : [t("effect.tagsCurrentChip", { amount: runnerTagsAfter })]),
      ...sourceTitles,
    ]),
    ...(sourceDefinitionId ? { cardDefinitionId: sourceDefinitionId } : {}),
    ...(primarySourceTitle ? { cardTitle: primarySourceTitle } : {}),
    cardDetailLines: [],
    groupLabel: t("group.danger"),
  };
}
