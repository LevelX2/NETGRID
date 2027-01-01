import type { VisibleCard } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
export function blocksWorms(card: VisibleCard) {
  return !!(
    card.known &&
    card.definitionId &&
    card.type === "upgrade" &&
    planningCardByDefinitionId(card.definitionId)?.engine.fortRunWindows?.some(
      (effect) => effect.kind === "aardvark_worm_lock_and_reaction",
    )
  );
}
export function lockedWorm(card: VisibleCard) {
  return (
    card.type === "program" &&
    card.subtypes?.some((s) => s.toLowerCase() === "worm")
  );
}
