import {
  isCardDefinitionId,
  RUNNER_RUN_COUNTER_BYPASS_ALLOCATE,
  RUNNER_RUN_COUNTER_BYPASS_APPROACH,
  type PlayerView,
  isChoiceSourceOf,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import { currentRunStartIceMoveTarget } from "../actions/run-start-ice-move-facts";
import { currentRunStartIceStrengthTarget } from "../actions/run-start-ice-strength-facts";
import { isNonEmptyString } from "./values";

import type {
  ChoiceContext,
  ChoiceOption,
  OptionMetadata,
  OptionValue,
} from "./choice-context";

export function sanitizeRunMetadata(
  {
    choice,
    playerViewSide,
    playerViewStateVersion,
    servers,
  }: Pick<
    ChoiceContext,
    "choice" | "playerViewSide" | "playerViewStateVersion" | "servers"
  >,
  option: ChoiceOption,
  value: OptionValue,
  metadata: OptionMetadata,
  run?: PlayerView["run"],
) {
  if (
    choice.source === RUNNER_RUN_COUNTER_BYPASS_ALLOCATE ||
    choice.source === RUNNER_RUN_COUNTER_BYPASS_APPROACH
  ) {
    const isAllocate = choice.source === RUNNER_RUN_COUNTER_BYPASS_ALLOCATE;
    const stage = isAllocate ? "allocate" : "approach";
    if (playerViewSide !== "runner" || choice.side !== "runner" ||
        choice.stateVersion !== playerViewStateVersion || !run ||
        choice.choiceId !== `run_counter_bypass_${stage}:${run.runId}:${playerViewStateVersion}` ||
        !isCardDefinitionId(choice.sourceCardDefinitionId) ||
        !isNonEmptyString(choice.sourceCardInstanceId))
      throw Error("invalid_run_counter_bypass_option_binding");
    if (!isAllocate && option.id === "normal" && value === false) return undefined;
    const m = option.metadata;
    const fort = servers.find((server) => server.id === run.attackedServerId);
    const remaining = m?.runCounterBypassUsesRemaining;
    if (!fort || m?.targetServerId !== fort.id ||
        typeof remaining !== "number" || !Number.isSafeInteger(remaining) || remaining < 0)
      throw Error("invalid_run_counter_bypass_option_budget");
    if (isAllocate) {
      const amount = m.amount;
      if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 ||
          option.id !== `spend_${value}` || typeof amount !== "number" ||
          !Number.isSafeInteger(amount) || amount < 0)
        throw Error("invalid_run_counter_bypass_allocation_option");
      return { amount, targetServerId: fort.id, runCounterBypassUsesRemaining: remaining };
    }
    const position = m.targetIcePosition;
    if (option.id !== "bypass" || value !== true || remaining === 0 ||
        run.phase !== "approach_ice" || typeof position !== "number" ||
        !Number.isSafeInteger(position) || position < 0 || !fort.ice[position])
      throw Error("invalid_run_counter_bypass_approach_option");
    return { targetServerId: fort.id, targetIcePosition: position, runCounterBypassUsesRemaining: remaining };
  }

  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    choice.source === "successful_run.program_reserve" &&
    option.id !== "decline"
  ) {
    const discount = option.metadata?.installDiscount;
    if (
      typeof discount !== "number" ||
      !Number.isSafeInteger(discount) ||
      discount < 0 ||
      !isNonEmptyString(option.metadata?.targetCardInstanceId) ||
      !isCardDefinitionId(option.metadata?.targetDefinitionId) ||
      !["hq", "rd", "archives"].includes(
        option.metadata?.successfulRunServerId ?? "",
      ) ||
      value !== option.id ||
      option.id !== option.metadata.targetCardInstanceId
    )
      throw Error("invalid_program_reserve_option");
    metadata = {
      ...metadata,
      targetCardInstanceId: option.metadata.targetCardInstanceId,
      targetDefinitionId: option.metadata.targetDefinitionId,
      installDiscount: discount,
      successfulRunServerId: option.metadata.successfulRunServerId!,
    };
  }
  if (
    playerViewSide === "runner" &&
    choice.side === "runner" &&
    choice.source === "successful_run.tags_for_credits" &&
    option.id === "take_tags"
  ) {
    const tagAmount = option.metadata?.tagAmount;
    const creditAmount = option.metadata?.creditAmount;
    if (
      choice.stateVersion !== playerViewStateVersion ||
      !isNonEmptyString(choice.sourceCardInstanceId) ||
      !isCardDefinitionId(choice.sourceCardDefinitionId) ||
      value !== "take_tags" ||
      typeof tagAmount !== "number" ||
      !Number.isSafeInteger(tagAmount) ||
      tagAmount <= 0 ||
      typeof creditAmount !== "number" ||
      !Number.isSafeInteger(creditAmount) ||
      creditAmount <= 0
    )
      throw Error("invalid_successful_run_tag_credit_metadata");
    metadata = { tagAmount, creditAmount };
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    choice.source === "ice_encounter.copy_rezzed_strength" &&
    option.id.startsWith("copy_ice_")
  ) {
    const strength = option.metadata?.strength,
      cost = option.metadata?.creditCost;
    if (
      choice.stateVersion !== playerViewStateVersion ||
      typeof strength !== "number" ||
      !Number.isSafeInteger(strength) ||
      strength < 0 ||
      typeof cost !== "number" ||
      !Number.isSafeInteger(cost) ||
      cost < 0 ||
      typeof value !== "string" ||
      option.id !== `copy_ice_${value}`
    )
      throw Error("invalid_encounter_strength_copy_option");
    metadata = { ...metadata, strength, creditCost: cost };
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    (choice.source === "ice_encounter.optional_counter_subroutine" ||
      choice.source === "ice_encounter.optional_strength_counter") &&
    option.id === "use"
  ) {
    const amount = option.metadata?.amount;
    if (
      choice.stateVersion !== playerViewStateVersion ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    )
      throw Error("invalid_encounter_augmentation_counter_metadata");
    metadata = { ...metadata, amount };
    if (choice.source === "ice_encounter.optional_strength_counter") {
      const strength = option.metadata?.strength;
      if (
        typeof strength !== "number" ||
        !Number.isSafeInteger(strength) ||
        strength <= 0
      )
        throw Error("invalid_encounter_augmentation_strength_metadata");
      metadata = { ...metadata, strength };
    }
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    isChoiceSourceOf(choice.source, "corp.start_of_run_redirect") &&
    option.id.startsWith("ice_move_")
  ) {
    const context = readCompleteChoiceBindings(
      choice.source,
      "corp.start_of_run_redirect",
    );
    if (
      choice.stateVersion !== playerViewStateVersion ||
      !context ||
      !currentRunStartIceMoveTarget(servers, context.serverId, option)
    )
      throw Error("invalid_run_start_ice_move_metadata");
    metadata = { ...option.metadata };
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    isChoiceSourceOf(choice.source, "corp.start_of_run_redirect") &&
    option.id.startsWith("ice_strength_")
  ) {
    const context = readCompleteChoiceBindings(
      choice.source,
      "corp.start_of_run_redirect",
    );
    if (
      choice.stateVersion !== playerViewStateVersion ||
      !context ||
      !currentRunStartIceStrengthTarget(servers, context.serverId, option)
    )
      throw Error("invalid_run_start_ice_strength_metadata");
    metadata = { ...option.metadata };
  }
  if (
    playerViewSide === "corp" &&
    choice.side === "corp" &&
    isChoiceSourceOf(choice.source, "corp.start_of_run_self_ice_move") &&
    option.id.startsWith("ice_self_move_")
  ) {
    const m = option.metadata;
    const source = servers.find((s) => s.id === m?.sourceServerId);
    const target = servers.find((s) => s.id === m?.targetServerId);
    const ice =
      typeof m?.sourceIcePosition === "number"
        ? source?.ice[m.sourceIcePosition]
        : undefined;
    if (
      choice.stateVersion !== playerViewStateVersion ||
      !m ||
      m.optionKind !== "move_source_ice_to_rezzed_wall_fort_at_run_start" ||
      !source ||
      !target ||
      source.id === target.id ||
      m.targetIcePosition !== target.ice.length ||
      !ice?.known ||
      ice.instanceId !== option.value ||
      ice.instanceId !== m.sourceCardInstanceId ||
      ice.instanceId !== m.targetCardInstanceId ||
      ice.definitionId !== m.sourceDefinitionId ||
      m.creditCost !== 1 ||
      !target.ice.some((c) => c.rezzed && c.subtypes?.includes("wall"))
    )
      throw Error("invalid_run_start_self_ice_move_metadata");
    metadata = { ...m };
  }
  return metadata;
}
