import type { PublicResolvedGameEffect } from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleTranslate } from "./types";

export function fortLastIceLoopChronicleText(
  effect: PublicResolvedGameEffect, catalog: PublicCardPresentationsById | undefined, t: ChronicleTranslate,
): string | undefined {
  if (effect.visibility !== "public" || effect.reason !== "corp_fort_last_ice_loop") return;
  const source = publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
  const die = effect.dieRoll;
  if (!source || die === undefined || !Number.isInteger(die) || die < 1 || die > 6 ||
      !effect.serverId) throw Error("chronicle_fort_last_ice_loop_unbound");
  const fort = chronicleServerLabel(effect.serverId, t);
  if (die === 1 && effect.randomEffectOutcome === "restart_outermost" && (effect.amount ?? 0) >= 4)
    return t("details.fortLastIceLoopReturn", { source, fort, die, credits: effect.amount! });
  if (die > 1 && effect.randomEffectOutcome === "none")
    return t("details.fortLastIceLoopMiss", { source, fort, die });
  throw Error("chronicle_fort_last_ice_loop_result_unbound");
}
