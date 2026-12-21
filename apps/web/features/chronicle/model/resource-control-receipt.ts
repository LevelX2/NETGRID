import type { PublicResolvedGameEffect } from "@netgrid/shared";
import { publicCardTitle, type PublicCardPresentationsById } from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

export function resourceControlChronicleText(
  effect: PublicResolvedGameEffect,
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): string | undefined {
  if (effect.visibility !== "public") return;
  const dieReceipt = effect.reason === "resource_control_runner_draw_die";
  if (!dieReceipt && effect.reason !== "resource_control_runner_draw_discard") return;
  const source = publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
  if (!source) throw Error("chronicle_resource_control_source_unbound");
  if (!dieReceipt) return t("details.resourceControlDiscarded", { source });
  const die = effect.dieRoll;
  if (die === undefined || !Number.isInteger(die) || die < 1 || die > 6)
    throw Error("chronicle_resource_control_die_invalid");
  switch (effect.randomEffectOutcome) {
    case "credit":
      return t("details.resourceControlCredit", { source, die, credits: effect.amount ?? 0 });
    case "credit_choice":
      return t("details.resourceControlCreditChoice", { source, die });
    case "private_discard":
      return t("details.resourceControlPrivateDiscard", { source, die });
    case "none":
      return t("details.resourceControlNone", { source, die });
    default:
      throw Error("chronicle_resource_control_outcome_invalid");
  }
}
