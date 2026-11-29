import type { CardImplementationDefinition } from "../card-implementations/types";

const closed = (value: object, keys: readonly string[]) =>
  Object.keys(value).every((key) => keys.includes(key));

/** Labels are presentation; all other mechanical fields remain exact. */
export function sameEncounterStrengthResponse(left: object, right: object) {
  const mechanical = (value: object) =>
    JSON.stringify(
      Object.fromEntries(
        Object.entries(value).filter(([key]) => key !== "label"),
      ),
    );
  return mechanical(left) === mechanical(right);
}

/** The same closed source family serves the current defense quote and the
 * current receiver facts. Additional mechanics remain explicitly unmodeled. */
export function closedEncounterStrengthResponse(
  implementation: CardImplementationDefinition | undefined,
) {
  const ability = implementation?.abilities?.[0];
  if (!implementation || !ability || implementation.abilities?.length !== 1)
    return;
  const effect = ability.effects[0];
  const protection = effect?.kind === "ignore_runner_ice_strength_reductions";
  if (
    !closed(implementation, ["cardDefinitionId", "unique", "abilities"]) ||
    (implementation.unique &&
      (!closed(implementation.unique, ["kind", "controller"]) ||
        implementation.unique.kind !== "unique_by_title" ||
        implementation.unique.controller !== "corp")) ||
    !closed(ability, [
      "capabilityKey",
      "addressability",
      "kind",
      "timing",
      "costs",
      "effects",
      "label",
      ...(protection ? ["condition"] : []),
    ]) ||
    ability.kind !== "activated" ||
    ability.timing !== "corp_encounter" ||
    ability.effects.length !== 1 ||
    !effect ||
    !closed(
      effect,
      protection
        ? ["kind", "target", "expires", "visibility"]
        : ["kind", "target", "amount", "expires", "visibility"],
    ) ||
    (effect.kind !== "add_current_encounter_ice_strength" &&
      effect.kind !== "ignore_runner_ice_strength_reductions") ||
    (protection &&
      (ability.condition?.kind !== "current_encounter_start_for_source" ||
        !closed(ability.condition, ["kind"]))) ||
    effect.target !== "encountered_ice_on_source_fort" ||
    effect.expires !== "encounter_end" ||
    effect.visibility !== "public" ||
    (effect.kind === "add_current_encounter_ice_strength" &&
      (!Number.isSafeInteger(effect.amount) || effect.amount <= 0)) ||
    ability.costs.filter(
      (cost) => cost.kind === "trash_source" && cost.amount === 1,
    ).length !== 1 ||
    ability.costs.some(
      (cost) =>
        !closed(cost, ["kind", "amount"]) ||
        !["credit", "trash_source"].includes(cost.kind) ||
        !Number.isSafeInteger(cost.amount) ||
        cost.amount < 0,
    )
  )
    return;
  return ability;
}
