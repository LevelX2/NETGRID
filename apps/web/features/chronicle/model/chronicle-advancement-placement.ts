import type { PublicResolvedGameEffect } from "@netgrid/shared";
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
