import { planningCardByDefinitionId } from "@netgrid/cards/planning";

/** Mechanical source identity/parameters; no state, target or strategy judgment. */
export function postPassCounterProfile(definitionId: number | undefined) {
  const rule =
    definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(definitionId)?.engine.runnerUtilityLongtail;
  if (rule?.kind !== "add_counters_to_fully_broken_passed_ice") return;
  if (
    rule.cost.kind !== "credit" ||
    !Number.isSafeInteger(rule.cost.amount) ||
    rule.cost.amount < 0 ||
    !Number.isSafeInteger(rule.amount) ||
    rule.amount <= 0 ||
    rule.counterType !== "strain" ||
    rule.counterEffect.kind !== "ice_strength" ||
    rule.counterEffect.minimumStrength !== 0 ||
    !Number.isSafeInteger(rule.counterEffect.amountPerCounter) ||
    rule.counterEffect.amountPerCounter >= 0 ||
    (rule.limit !== "once_per_run_per_source" &&
      rule.limit !== "once_per_turn_per_definition_after_normal_maintenance")
  )
    throw new Error("post_pass_counter_profile_invalid");
  return rule;
}
