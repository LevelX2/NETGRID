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
  if (!implementation || !ability) return;
  const effect = ability.effects[0];
  const protection = effect?.kind === "ignore_runner_ice_strength_reductions";
  const delayed =
    effect?.kind === "add_current_encounter_ice_strength"
      ? effect.encounterEndCounter
      : undefined;
  const repair = implementation.abilities?.[1];
  if (
    implementation.abilities?.length !== (delayed ? 2 : 1) ||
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
      ...(delayed ? ["limit"] : []),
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
        : [
            "kind",
            "target",
            "amount",
            "expires",
            "visibility",
            ...(delayed ? ["encounterEndCounter"] : []),
          ],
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
    (delayed
      ? !closed(delayed, ["counterType", "amount", "counterEffect"]) ||
        delayed.counterType !== "strain" ||
        !Number.isSafeInteger(delayed.amount) ||
        delayed.amount <= 0 ||
        !closed(delayed.counterEffect, [
          "kind",
          "amountPerCounter",
          "minimumStrength",
        ]) ||
        delayed.counterEffect.kind !== "ice_strength" ||
        !Number.isSafeInteger(delayed.counterEffect.amountPerCounter) ||
        delayed.counterEffect.amountPerCounter >= 0 ||
        delayed.counterEffect.minimumStrength !== 0 ||
        ability.limit?.kind !== "once_per_run_per_source" ||
        ability.limit.scope !== "source" ||
        !closed(ability.limit, ["kind", "scope"]) ||
        ability.costs.some((c) => c.kind !== "credit") ||
        !repair ||
        !closed(repair, [
          "capabilityKey",
          "addressability",
          "kind",
          "timing",
          "costs",
          "effects",
          "label",
        ]) ||
        repair.kind !== "activated" ||
        repair.timing !== "corp_main" ||
        repair.effects.length !== 1 ||
        repair.effects[0]?.kind !==
          "remove_all_counters_from_own_same_fort_ice" ||
        !closed(repair.effects[0], ["kind", "counterType", "visibility"]) ||
        repair.effects[0].counterType !== delayed.counterType ||
        repair.effects[0].visibility !== "public" ||
        repair.costs.some(
          (c) =>
            !closed(c, ["kind", "amount"]) ||
            !["action", "credit"].includes(c.kind) ||
            !Number.isSafeInteger(c.amount) ||
            c.amount < 0,
        )
      : ability.costs.filter(
          (cost) => cost.kind === "trash_source" && cost.amount === 1,
        ).length !== 1) ||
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
