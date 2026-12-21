import type { PublicResolvedGameEffect } from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleTranslate } from "./types";

export function fortTrashProtectionChronicleText(
  effect: PublicResolvedGameEffect, catalog: PublicCardPresentationsById | undefined, t: ChronicleTranslate,
): string | undefined {
  if (effect.visibility !== "public" || effect.reason !== "corp_fort_trash_protection_source_trashed") return;
  const source = publicCardTitle(effect.sourceDefinitionId, catalog);
  const count = effect.amount;
  if (!source || count === undefined || !Number.isSafeInteger(count) || count < 0 || !effect.serverId)
    throw Error("chronicle_fort_trash_protection_unbound");
  const fort = chronicleServerLabel(effect.serverId, t);
  return t(effect.runId !== undefined ? "details.fortTrashProtectionRun" : "details.fortTrashProtection", {
    source, fort, count,
  });
}
