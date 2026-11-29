import type { CardDefinitionId } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { normalizeSubtypeLabel } from "./card-implementation-modifiers";

/** Current physical position, never hidden ICE identities or a remembered path. */
export function icebreakerEncounterStrengthFromFacts(
  definitionId: CardDefinitionId,
  facts: {
    selectedTargetCardId?: string | undefined;
    iceInstanceId?: string;
    iceSubtypes?: readonly string[];
    outerIceCount?: number | undefined;
  },
): number | undefined {
  const bonus =
    cardImplementationForDefinitionId(
      definitionId,
    )?.icebreakerEncounterStrengthBonus;
  if (!bonus) return 0;
  if (bonus.kind === "against_selected_installed_ice")
    return facts.selectedTargetCardId !== undefined &&
      facts.selectedTargetCardId === facts.iceInstanceId
      ? bonus.amount
      : 0;
  if (!facts.iceSubtypes) return undefined;
  if (
    !facts.iceSubtypes.some(
      (s) => normalizeSubtypeLabel(s) === bonus.iceSubtype,
    )
  )
    return 0;
  if (!Number.isSafeInteger(facts.outerIceCount) || facts.outerIceCount! < 0)
    return undefined;
  const amount = bonus.amount * facts.outerIceCount!;
  return Number.isSafeInteger(amount) ? amount : undefined;
}
