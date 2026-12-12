import type { CardDefinition, CardInstance, Side } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

/** Capability only: current eligibility and ordering remain with the turn runtime. */
export function turnStartOrderSide(
  definition: CardDefinition,
  instance: CardInstance,
): Side | undefined {
  const implementation = cardImplementationForDefinitionId(definition.id);
  if (instance.controller === "runner") {
    if (instance.zone.side !== "runner" || instance.zone.zone !== "rig")
      return undefined;
    return implementation?.runnerReserveTrade ||
      implementation?.lifecycle?.start_of_runner_turn?.length ||
      implementation?.runnerUtilityLongtail?.kind ===
        "start_turn_random_effect_table" ||
      implementation?.uniqueDirectLongtail?.kind ===
        "runner_start_turn_drip_counter_action_or_core_damage" ||
      implementation?.uniqueDirectLongtail?.kind ===
        "runner_start_turn_forced_random_action" ||
      implementation?.uniqueDirectLongtail?.kind ===
        "start_turn_trash_for_credits" ||
      implementation?.hiddenReplacementLongtail?.kind ===
        "delayed_install_with_counter_countdown"
      ? "runner"
      : undefined;
  }
  if (instance.zone.side !== "corp") return undefined;
  if (instance.zone.zone === "scoreArea")
    return (implementation?.corpIceReserve?.availability ===
      "corp_score_area" &&
      implementation.corpIceReserve.installWindow === "start_of_owner_turn") ||
      implementation?.lifecycle?.start_of_corp_turn?.length ||
      implementation?.scoredAgenda?.kind === "corp_start_turn_optional_draw"
      ? "corp"
      : undefined;
  if (instance.zone.zone !== "serverRoot" || definition.type === "agenda")
    return undefined;
  return (implementation?.corpIceReserve?.availability === "installed" &&
    implementation.corpIceReserve.installWindow === "start_of_owner_turn") ||
    implementation?.lifecycle?.start_of_corp_turn?.length ||
    implementation?.remainingReplacementLongtail?.kind ===
      "basic_credit_diversion_to_recurring_credits"
    ? "corp"
    : undefined;
}
