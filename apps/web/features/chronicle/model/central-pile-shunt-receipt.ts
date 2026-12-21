import type { PublicResolvedGameEffect } from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

export function centralPileShuntChronicleText(
  effect: PublicResolvedGameEffect,
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): string | undefined {
  if (effect.visibility !== "public" || effect.reason !== "runner_central_pile_shunt") return;
  const source = publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
  if (!source) throw Error("chronicle_central_pile_shunt_source_unbound");
  if (effect.serverId === "rd" && effect.accessServerId === "hq")
    return t("details.centralPileShuntToHq", { source });
  if (effect.serverId === "hq" && effect.accessServerId === "rd")
    return t("details.centralPileShuntToRd", { source });
  throw Error("chronicle_central_pile_shunt_destination_unbound");
}
