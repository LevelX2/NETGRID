import type { PublicResolvedGameEffect } from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleTranslate } from "./types";

export function encounterRdExchangeChronicleText(
  effect: PublicResolvedGameEffect, catalog: PublicCardPresentationsById | undefined, t: ChronicleTranslate,
): string | undefined {
  if (effect.visibility !== "public" || effect.reason !== "corp_encounter_rd_exchange") return;
  const source = publicCardTitle(effect.sourceDefinitionId, catalog);
  const target = publicCardTitle(effect.targetCardDefinitionId, catalog);
  if (!source || !effect.serverId || (effect.targetCardDefinitionId !== undefined && !target))
    throw Error("chronicle_encounter_rd_exchange_unbound");
  if (effect.sourceTrashed && target && effect.paidCredits === 0 && (effect.icePosition ?? 0) > 0) {
    return t("details.encounterRdExchangeIce", { source, target, fort: chronicleServerLabel(effect.serverId, t), position: effect.icePosition! });
  }
  return target ? t("details.encounterRdExchangeReveal", { source, target }) :
    t("details.encounterRdExchangeEmpty", { source });
}
