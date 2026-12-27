import type { PublicGameEvent, PublicResolvedGameEffect } from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { stringValue } from "./payload";
import type { ChronicleItem, ChronicleTranslate, ChronicleVisibility, ChronicleViewer } from "./types";

export function accessDamageItem(
  id: string, side: ChronicleViewer, t: ChronicleTranslate, cards: PublicCardPresentationsById | undefined,
  result: { sourceDefinitionId?: unknown; sourceTitle?: string; amount?: unknown; damageType?: unknown; cardsTrashed?: unknown },
): ChronicleItem {
  const { amount, damageType, cardsTrashed } = result;
  const sourceId = cardDefinitionIdValue(result.sourceDefinitionId);
  const source = publicCardTitle(sourceId, cards) ?? result.sourceTitle;
  if (!sourceId || !source || typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 0 ||
      (damageType !== "net" && damageType !== "meat" && damageType !== "core") ||
      (cardsTrashed !== undefined && (typeof cardsTrashed !== "number" || !Number.isSafeInteger(cardsTrashed) || cardsTrashed < 0)))
    throw Error("chronicle_access_damage_unbound");
  return {
    id, actor: "runner", category: "danger", visibility: "public", importance: "critical",
    cardTitle: source, cardDefinitionId: sourceId, groupLabel: t("group.danger"),
    title: t("details.accessDamage", {
      subject: t(side === "runner" ? "actor.you" : "actor.runner"),
      source, amount, damage: t(`damageType.${damageType}`),
    }),
    ...(cardsTrashed !== undefined && {
      description: t("details.damageCardsTrashed", { count: cardsTrashed }),
    }),
    chips: [], cardDetailLines: [], impact: { kind: "access_damage" },
  };
}

export function scorePayoutText(effect: PublicResolvedGameEffect, t: ChronicleTranslate) {
  if (effect.kind !== "gain_credits" || effect.lastCorpScoredPoints === undefined ||
      effect.visibility !== "public") return;
  if (effect.amount === undefined || !Number.isSafeInteger(effect.amount) || effect.amount < 0 ||
      !Number.isSafeInteger(effect.lastCorpScoredPoints) || effect.lastCorpScoredPoints < 0)
    throw Error("chronicle_score_payout_unbound");
  return t("details.runnerLastCorpScorePayout", {
    points: effect.lastCorpScoredPoints, gained: t("details.compactGain", { amount: effect.amount }),
  });
}

export function isSelfStrengthChange(
  effect: PublicResolvedGameEffect,
): boolean {
  return (
    effect.kind === "icebreaker_strength_change" &&
    !!effect.sourceCardInstanceId &&
    effect.sourceCardInstanceId === effect.targetCardInstanceId
  );
}

export function revealedEffectSource(
  { publicPayload: p }: PublicGameEvent,
  { sourceDefinitionId }: PublicResolvedGameEffect,
) {
  const source = cardDefinitionIdValue(sourceDefinitionId);
  return source !== undefined && (
    (p.actionType === "access_card" && p.cardDefinitionId === source &&
      stringValue(p.title) !== undefined) ||
    (p.publicRevealKind === "reveal" &&
      (p.publicRevealDefinitionId === source || p.cardDefinitionId === source ||
       p.ambushDefinitionId === source))
  );
}

// A hidden effect's reason alone never authorizes its source.
export function publicAccessConsequence(
  event: PublicGameEvent,
  effect: PublicResolvedGameEffect,
) {
  if (effect.visibility !== "hidden_info_barrier") return false;
  const source = cardDefinitionIdValue(effect.sourceDefinitionId);
  if (source === undefined) return false;
  const p = event.publicPayload;
  const ambush = cardDefinitionIdValue(p.ambushDefinitionId) ??
    cardDefinitionIdValue(p.accessEffectSourceDefinitionId);
  if (effect.kind === "counter_change") return source === ambush;
  if (effect.reason !== "access_effect") return false;
  if (effect.kind === "trash_card") return source === ambush;
  return effect.kind === "damage" && (source === ambush ||
    (p.damageResolved === true && revealedEffectSource(event, effect)));
}

export function chronicleEffectVisibility(
  effect: PublicResolvedGameEffect,
  viewerSide: ChronicleViewer,
): ChronicleVisibility {
  if (effect.visibility === "public") return "public";
  if (effect.visibility === "private_to_side" && effect.side === viewerSide)
    return "side";
  return "redacted";
}
