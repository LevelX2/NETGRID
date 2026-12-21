import type { PublicResolvedGameEffect } from "@netgrid/shared";
import {
  publicCardTitle,
  type PublicCardPresentationsById,
} from "../../cards/public-card-presentation";
import type { ChronicleTranslate } from "./types";

export function chronicleOrderedProgramHostOutcome(
  effect: PublicResolvedGameEffect,
  t: ChronicleTranslate,
  catalog?: PublicCardPresentationsById,
): string | undefined {
  if (effect.kind !== "ordered_runner_program_host") return;
  const source =
    publicCardTitle(effect.sourceDefinitionId, catalog) ?? effect.sourceTitle;
  const program =
    publicCardTitle(effect.cardDefinitionId, catalog) ?? effect.cardTitle;
  const prior = publicCardTitle(effect.targetCardDefinitionId, catalog);
  if (!source || !program)
    throw Error("chronicle_ordered_program_source_missing");
  const keys: Record<string, string> = {
    ordered_program_installed: "orderedProgramInstalled",
    ordered_program_paid_rotation: "orderedProgramPaidRotation",
    ordered_program_upkeep_rotated: "orderedProgramUpkeepRotated",
    ordered_program_upkeep_forced: "orderedProgramUpkeepForced",
    ordered_program_upkeep_paid: "orderedProgramUpkeepPaid",
    ordered_program_upkeep_opened: "orderedProgramUpkeepOpened",
    ordered_program_trashed_with_host: "orderedProgramTrashed",
  };
  const key = effect.reason && keys[effect.reason];
  if (!key) throw Error("chronicle_ordered_program_reason_missing");
  return t(`details.${key}`, {
    source,
    program,
    prior: prior ?? program,
    credits: effect.paidCredits ?? 0,
  });
}
