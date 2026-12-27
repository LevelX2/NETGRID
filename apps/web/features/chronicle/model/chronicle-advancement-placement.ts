import type { PublicEventPayload, PublicResolvedGameEffect } from "@netgrid/shared";
import type { ChronicleTranslate } from "./types";
import { chronicleServerLabel } from "./chronicle-public-location";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";

export function isAdvancementPlacementEffect(
  effect: PublicResolvedGameEffect,
): boolean {
  return (
    effect.kind === "counter_change" &&
    effect.visibility === "public" &&
    effect.counterMutation?.counterType === "advancement" &&
    effect.counterMutation.operation === "add"
  );
}

// Normal advancement binds each paid placement by its event-local ID.
// A distribution and its optional first-action cost share the choice source.
export function reportedAdvancementEffect(p: PublicEventPayload, effect: PublicResolvedGameEffect) {
  if (effect.visibility !== "public" || effect.side !== "corp" || !effect.sourceDefinitionId)
    return false;
  const overload = p.corpStartOverloadAdvancePaid === true;
  if (overload || p.advancementCounterChoiceResolved === true)
    return effect.sourceDefinitionId === p.sourceDefinitionId &&
      (isAdvancementPlacementEffect(effect) ||
        (overload && effect.kind === "lose_actions" && effect.amount === 1));
  return isAdvancementPlacementEffect(effect) && Array.isArray(p.normalAdvanceOutcomes) &&
    p.normalAdvanceOutcomes.some(outcome => isPaidPlacement(effect, outcome));
}

export function isPaidPlacement(effect: PublicResolvedGameEffect, outcome: unknown) {
  return !!outcome && typeof outcome === "object" &&
    "status" in outcome && outcome.status === "paid" &&
    "sourceDefinitionId" in outcome && outcome.sourceDefinitionId === effect.sourceDefinitionId &&
    "placementEffectId" in outcome && outcome.placementEffectId === effect.effectId;
}

/** Shared result presentation for distributed counters and a fixed paid target. */
export function advancementPlacementDetails(
  effects: readonly PublicResolvedGameEffect[] | undefined,
  cards: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): string[] {
  return (effects ?? []).filter(isAdvancementPlacementEffect).map((effect) => {
    const mutation = effect.counterMutation!;
    const scope = mutation.scope;
    if (
      scope.kind !== "installed_corp_card" ||
      scope.area !== "root" ||
      !/^root:(0|[1-9]\d*)$/u.test(scope.positionKey) ||
      !Number.isSafeInteger(mutation.amount) ||
      mutation.amount <= 0 ||
      mutation.after !== mutation.before + mutation.amount
    )
      throw Error("chronicle_advancement_placement_invalid");
    const card =
      effect.targetCardDefinitionId === undefined
        ? t("details.advancementHiddenTarget")
        : publicCardTitle(effect.targetCardDefinitionId, cards);
    if (!card) throw Error("chronicle_advancement_target_title_missing");
    return t("details.advancementPlacement", {
      amount: mutation.amount,
      card,
      server: chronicleServerLabel(scope.serverId, t),
      position: Number(scope.positionKey.slice(5)) + 1,
    });
  });
}
