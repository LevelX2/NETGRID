import type { PublicResolvedGameEffect } from "@netgrid/shared";
import {
  type PublicCardPresentationsById,
  publicCardTitle,
} from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

export function ripCounterSinkChronicleText(
  effect: PublicResolvedGameEffect,
  catalog: PublicCardPresentationsById | undefined,
  t: ChronicleTranslate,
): string | undefined {
  if (effect.visibility !== "public") return;
  if (
    effect.kind === "counter_change" &&
    effect.counterMutation?.counterType === "rip" &&
    effect.redirectedCounterFromDefinitionId !== undefined
  ) {
    const intended = publicCardTitle(effect.redirectedCounterFromDefinitionId, catalog);
    const recipient = publicCardTitle(effect.cardDefinitionId, catalog) ?? effect.cardTitle;
    const cause = publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
    if (!intended || !recipient || !cause || effect.remainingCounters === undefined)
      throw Error("chronicle_rip_counter_redirect_receipt_invalid");
    return t("details.ripCounterRedirect", {
      cause,
      intended,
      recipient,
      amount: effect.counterMutation.amount,
      total: effect.remainingCounters,
    });
  }
  if (effect.kind === "trash_card" && effect.reason === "run_end_rip_counter_threshold") {
    const source = publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
    if (!source || effect.amount === undefined || effect.sourceTrashed === undefined)
      throw Error("chronicle_rip_threshold_receipt_invalid");
    return t(
      effect.sourceTrashed ? "details.ripThresholdTrash" : "details.ripThresholdNoTrash",
      { source, amount: effect.amount },
    );
  }
}
