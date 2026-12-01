import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { VisibleCard } from "@netgrid/shared";

/** A public, finite option, not a passive modifier already in an ICE quote.
 * Only a pure self-trash ability is covered: consuming it cannot also remove
 * a breaker, payment pool, modifier or another unmodelled source function.
 */
export function visibleEncounterStrengthStock(card: VisibleCard) {
  if (!card.known || !card.definitionId) return undefined;
  const engine = planningCardByDefinitionId(card.definitionId)?.engine;
  if (
    !engine ||
    Object.keys(engine).some(
      (key) => !["schemaVersion", "characteristics", "abilities"].includes(key),
    ) ||
    engine.abilities?.length !== 1
  )
    return undefined;
  const ability = engine.abilities[0]!;
  if (
    ability.kind !== "activated" ||
    ability.timing !== "during_run" ||
    ability.condition?.kind !== "current_encounter_ice" ||
    ability.costs.length !== 1 ||
    ability.costs[0]?.kind !== "trash_source" ||
    ability.costs[0].amount !== 1 ||
    ability.effects.length !== 1
  )
    return undefined;
  const effect = ability.effects[0]!;
  if (
    effect.kind !== "add_current_encounter_ice_strength" ||
    effect.target !== "encountered_ice" ||
    effect.expires !== "encounter_end" ||
    effect.visibility !== "public" ||
    !Number.isSafeInteger(effect.amount) ||
    effect.amount >= 0
  )
    return undefined;
  return {
    sourceId: card.instanceId,
    reduction: -effect.amount,
    available:
      (card.controller ?? card.owner) === "runner" &&
      card.rezzed !== false &&
      card.maintenance !== true &&
      card.concealed !== true,
  };
}
