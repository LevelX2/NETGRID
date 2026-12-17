import type { PublicResolvedGameEffect } from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

export function localInstallDieChronicleText(
  effect: PublicResolvedGameEffect,
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): string | undefined {
  if (effect.visibility !== "public" || !effect.reason?.startsWith("local_install_then_die_")) return;
  const source = publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
  if (!source) throw Error("chronicle_local_install_die_source_unbound");
  switch (effect.reason) {
    case "local_install_then_die_installed":
      return t("details.localInstallDieInstalled", { source, credits: effect.paidCredits ?? 0 });
    case "local_install_then_die_advanced":
      return t("details.localInstallDieAdvanced", { source });
    case "local_install_then_die_declined":
      return t("details.localInstallDieDeclined", { source });
    case "local_install_then_die_roll": {
      const die = effect.dieRoll;
      if (die === undefined || !Number.isInteger(die) || die < 1 || die > 6)
        throw Error("chronicle_local_install_die_invalid");
      const key = effect.randomEffectOutcome === "advance_available" ? "CanAdvance"
        : effect.randomEffectOutcome === "source_trashed" ? "SourceTrashed"
        : effect.randomEffectOutcome === "source_already_left" ? "SourceLeft"
        : effect.randomEffectOutcome === "none" ? "None" : undefined;
      if (!key) throw Error("chronicle_local_install_die_outcome_unbound");
      return t(`details.localInstallDie${key}`, { source, die });
    }
  }
}
