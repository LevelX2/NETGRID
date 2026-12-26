import type { PublicResolvedGameEffect } from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import { chronicleServerLabel } from "./chronicle-public-location";
import type { ChronicleTranslate } from "./types";

/** The opening already identifies the declared fort, even without a heading. */
export function cardRunDieText(
  roll: PublicResolvedGameEffect,
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
  groupServerId?: string | null,
) {
  const named = roll.attackedServerId === roll.serverId ? roll.serverId : groupServerId;
  const result = cyberPsychosisChronicleText(roll, catalog, t, named);
  if (!result) throw Error("chronicle_card_run_die_unbound");
  return result;
}

export function cyberPsychosisChronicleText(
  effect: PublicResolvedGameEffect,
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
  namedServerId?: string | null,
): string | undefined {
  if (effect.visibility !== "public" || !effect.reason?.startsWith("cyber_psychosis_")) return;
  const source = publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
  if (!source) throw Error("chronicle_cyber_psychosis_source_unbound");
  if (effect.reason === "cyber_psychosis_granted")
    return t("details.cyberPsychosisGranted", { source, total: effect.remainingCounters ?? 0 });
  if (effect.reason === "cyber_psychosis_removed") {
    const target = publicCardTitle(effect.targetCardDefinitionId, catalog) ?? effect.cardTitle;
    if (!target) throw Error("chronicle_cyber_psychosis_target_unbound");
    return t("details.cyberPsychosisRemoved", { source, target, total: effect.remainingCounters ?? 0 });
  }
  const die = effect.dieRoll;
  if (effect.reason !== "cyber_psychosis_run_die" || die === undefined || !Number.isInteger(die) || die < 1 || die > 6)
    throw Error("chronicle_cyber_psychosis_result_unbound");
  if (die === 3) return t("details.cyberPsychosisJackOut", { source, die });
  if (effect.attackedServerId && effect.attackedServerId === namedServerId) {
    const key = effect.randomEffectOutcome === "run_destination_locked"
      ? "details.groupedCyberPsychosisRedirectProhibited"
      : die <= 2 && effect.serverId !== effect.attackedServerId
        ? "details.groupedCyberPsychosisRedirect"
        : "details.groupedCyberPsychosisContinues";
    return t(key, { source, die });
  }
  const fort = chronicleServerLabel(effect.attackedServerId, t);
  if (effect.randomEffectOutcome === "run_destination_locked")
    return t("details.cyberPsychosisRedirectProhibited", { source, die, fort });
  return t(
    die <= 2 && effect.serverId !== effect.attackedServerId
      ? "details.cyberPsychosisRedirect"
      : "details.cyberPsychosisContinues",
    { source, die, fort },
  );
}
