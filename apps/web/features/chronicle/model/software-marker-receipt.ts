import type { PublicResolvedGameEffect } from "@netgrid/shared";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

export function softwareMarkerChronicleText(
  effect: PublicResolvedGameEffect,
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): string | undefined {
  if (effect.visibility !== "public") return;
  const keys = {
    corp_program_software_marker_offer: "softwareMarkerOffer",
    corp_program_software_marker_paid: "softwareMarkerPaid",
    corp_program_software_marker_declined: "softwareMarkerDeclined",
    corp_software_marker_trash_offered: "softwareMarkerTrashOffered",
    corp_software_marker_trash_resolved:
      effect.cardsTrashed === 1
        ? "softwareMarkerTrashResolved"
        : "softwareMarkerTrashNotResolved",
  } as const;
  const reason = effect.reason;
  if (!reason || !Object.hasOwn(keys, reason)) return;
  const source =
    publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
  const target =
    publicCardTitle(effect.targetCardDefinitionId, catalog) ?? effect.cardTitle;
  if (!source || !target)
    throw Error("chronicle_software_marker_receipt_binding_missing");
  return t(`details.${keys[reason as keyof typeof keys]}`, {
    source,
    target,
    credits: effect.paidCredits ?? effect.amount ?? 0,
    total: effect.remainingCounters ?? 0,
    clicks: effect.amount ?? 0,
  });
}
