import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
/** Additional stored cards skipped only if the installed upgrade is rezzed. */
export function rezBoundReduction(card: VisibleCard): number {
  if (!card.known || card.type !== "upgrade" || card.definitionId === undefined)
    return 0;
  const effects =
    planningCardByDefinitionId(card.definitionId)?.engine.accessEffects ?? [];
  let amount = 0;
  for (const effect of effects) {
    if (
      effect.kind !== "on_access" ||
      !effect.sourceZones.includes("installed") ||
      effect.ignoreIfAccessedFrom?.includes("installed") ||
      (effect.installedSourceActivation !== undefined &&
        effect.installedSourceActivation !== "requires_rezzed") ||
      effect.condition ||
      effect.cost ||
      effect.optional
    )
      continue;
    for (const step of effect.effects) {
      if (
        step.kind === "reduce_current_access_queue" &&
        step.target === "remaining_stored_cards_in_this_fort" &&
        Number.isSafeInteger(step.amount) &&
        step.amount > 0
      )
        amount += step.amount;
    }
  }
  return amount;
}

export function activeCentralReducers(
  view: AiDecisionInput["playerView"],
  server: string,
) {
  if (server !== "hq" && server !== "rd") return [];
  return (view.servers.find((s) => s.id === server)?.root ?? []).flatMap(
    (card) => {
      if (!card.rezzed || card.maintenance) return [];
      const amount = rezBoundReduction(card);
      return amount ? [{ card, amount }] : [];
    },
  );
}
