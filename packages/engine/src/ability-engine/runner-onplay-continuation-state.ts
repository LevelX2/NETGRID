import { isPlayedRunnerPrepSource } from "../mechanics/played-runner-prep-source";
import type { GameState, LegalAction } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import { printedCostOnPlayImplementation } from "./card-implementation-runtime-shared";

export const ON_PLAY_TAG_CHOICE = "runner.on_play_remove_tags";
export const ON_PLAY_FREE_MAINTENANCE_CHOICE = "runner.on_play_free_maintenance";
export const ON_PLAY_HARDWARE_REVEAL_CHOICE = "runner.on_play_hardware_reveal";

export function runnerOnPlayBinding(state: GameState) {
  const pending = state.pendingRunnerOnPlay;
  const source = pending && state.cardInstances[pending.sourceCardId];
  const definition = source && CARD_DEFINITIONS_BY_ID[source.definitionId];
  const ability = definition && printedCostOnPlayImplementation(definition);
  if (
    !pending ||
    !source ||
    !definition ||
    !ability ||
    source.definitionId !== pending.sourceDefinitionId ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    !isPlayedRunnerPrepSource(state, source.instanceId) ||
    pending.turnSerial !== state.turnSerial ||
    pending.originAction.type !== "play_event" ||
    pending.originAction.side !== "runner" ||
    pending.originAction.source !== source.instanceId ||
    !Number.isSafeInteger(pending.nextEffectIndex) ||
    pending.nextEffectIndex < 1 ||
    pending.nextEffectIndex >= ability.effects.length ||
    !Number.isSafeInteger(pending.creditGainOrdinal) ||
    pending.creditGainOrdinal < 0 ||
    !["effects", "tag_choice", "free_maintenance_choice", "hardware_reveal_choice"].includes(pending.stage)
  )
    throw Error("runner_on_play_continuation_binding_invalid");
  return { pending, source, definition, ability };
}

export function runnerOnPlayTagMaximum(state: GameState): number {
  const { pending, ability } = runnerOnPlayBinding(state);
  const effect = ability.effects[pending.nextEffectIndex];
  if (
    pending.stage !== "tag_choice" ||
    effect?.kind !== "remove_tags" ||
    effect.mode !== "up_to_amount" ||
    effect.recipient !== "runner" ||
    !Number.isSafeInteger(effect.amount) ||
    Number(effect.amount) <= 0 ||
    !Number.isSafeInteger(state.runner.tags) ||
    state.runner.tags < 0
  )
    throw Error("runner_on_play_tag_choice_effect_invalid");
  return Math.min(state.runner.tags, effect.amount!);
}

export function reportOnPlayTagChoice(
  state: GameState,
  action: LegalAction,
  status: "offered" | "resolved",
) {
  const { pending } = runnerOnPlayBinding(state);
  action.payload = {
    ...action.payload,
    tagRemovalStatus: status,
    tagRemovalSourceDefinitionId: pending.sourceDefinitionId,
    tagRemovalMaximum: runnerOnPlayTagMaximum(state),
  };
}
