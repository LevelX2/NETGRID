import { CHRONICLE_DYNAMIC_START_BASE, isChoiceSourceOf, readChoiceBindings } from "@netgrid/shared";
import type { ChronicleFlowCursor, CardDefinition, CardInstanceId, ChoiceRequest, GameState, StackInspectionAuthority, StackInspectionOrigin, StackInspectionProfile } from "@netgrid/shared";
import { activatedAbilityBindingsForDefinition, lifecycleForDefinition, onPlayAbilityForCapabilityIdentity } from "../../ability-engine/card-capability-binding";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import { runnerInstalledCardIds } from "../../mechanics/runner-installed-cards";

type CurrentInspectionState = Pick<GameState, "runner" | "cardInstances" | "specialZones" | "stateVersion">;
const sameTypes = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((type, index) => type === b[index]);

/** This is the existing capability/lifecycle authority, not a second effect registry. */
function currentInspectionSource(state: CurrentInspectionState, definition: CardDefinition, origin: StackInspectionOrigin) {
  const { authority } = origin;
  const source = state.cardInstances[origin.sourceCardInstanceId];
  if (!source || source.definitionId !== definition.id || definition.id !== origin.sourceDefinitionId ||
      source.owner !== "runner" || source.controller !== "runner" ||
      !Number.isSafeInteger(authority.effectIndex) || authority.effectIndex < 0) return false;
  const activated = authority.kind === "activated"
    ? activatedAbilityBindingsForDefinition(definition).find(binding => binding.sourceAbilityId === authority.sourceAbilityId)?.ability
    : undefined;
  const played = authority.kind === "on_play"
    ? onPlayAbilityForCapabilityIdentity(definition, {kind:"card_spec_capability_key",sourceCapabilityId:authority.sourceAbilityId})
    : undefined;
  const effect = authority.kind === "on_install"
    ? lifecycleForDefinition(definition)?.on_install?.[authority.effectIndex]
    : (activated ?? played)?.effects[authority.effectIndex];
  if (!effect || effect.kind !== "look_top_stack_take_matching" || effect.revealTakenToCorp !== true ||
      effect.count !== origin.count || effect.costPerTaken !== origin.costPerTaken ||
      effect.maxTaken !== origin.maxTaken || effect.shuffleRemainder !== origin.shuffleRemainder ||
      !sameTypes(effect.allowedTypes, origin.allowedTypes)) return false;
  if (authority.kind === "on_play") return isPlayedRunnerPrepSource(state, source.instanceId);
  return activated?.costs.some(cost => cost.kind === "trash_source")
    ? state.runner.heap.includes(source.instanceId)
    : runnerInstalledCardIds(state).includes(source.instanceId);
}

export function bindStackInspectionOrigin(
  state: CurrentInspectionState, definition: CardDefinition, sourceCardInstanceId: CardInstanceId,
  authority: StackInspectionAuthority, profile: StackInspectionProfile,
): StackInspectionOrigin {
  const origin: StackInspectionOrigin = {
    ...profile, allowedTypes:[...profile.allowedTypes], authority:{...authority},
    sourceCardInstanceId, sourceDefinitionId:definition.id,
    openedAtStateVersion:state.stateVersion+1, lookedCount:Math.min(profile.count,state.runner.stack.length),
  };
  if (!authority || !currentInspectionSource(state,definition,origin))
    throw Error("stack_inspection_origin_invalid");
  return origin;
}

/** Revalidate the native current choice before spending, moving or reordering. */
export function assertStackInspectionOrigin(
  state: CurrentInspectionState, choice: ChoiceRequest,
  definitionFor: (cardId:CardInstanceId)=>CardDefinition,
): asserts choice is ChoiceRequest & {stackInspectionOrigin:StackInspectionOrigin} {
  const origin=choice.stackInspectionOrigin;
  if (!origin || !origin.authority || !Array.isArray(origin.allowedTypes) || !choice.sourceCardInstanceId ||
      choice.side !== "runner" || choice.visibility !== "hidden_info_barrier" ||
      choice.stateVersion !== state.stateVersion ||
      choice.sourceCardInstanceId !== origin.sourceCardInstanceId ||
      choice.sourceCardDefinitionId !== origin.sourceDefinitionId ||
      !Number.isSafeInteger(origin.openedAtStateVersion) || origin.openedAtStateVersion < 1 ||
      !Number.isSafeInteger(origin.lookedCount) || origin.lookedCount < 0 || origin.lookedCount > origin.count ||
      !currentInspectionSource(state,definitionFor(origin.sourceCardInstanceId),origin))
    throw Error("stack_inspection_origin_invalid");
  const optionCount=choice.options.length;
  if (isChoiceSourceOf(choice.source,"p3_37.look_top_stack_order_remainder")) {
    const bound=readChoiceBindings(choice.source,"p3_37.look_top_stack_order_remainder");
    if (origin.shuffleRemainder || origin.openedAtStateVersion + 1 !== choice.stateVersion ||
        bound?.sourceCardId !== origin.sourceCardInstanceId || bound.stateVersion !== choice.stateVersion ||
        optionCount > origin.lookedCount || choice.minSelections !== optionCount || choice.maxSelections !== optionCount)
      throw Error("stack_inspection_origin_invalid");
    return;
  }
  const bound=readChoiceBindings(choice.source,"p3_37.look_top_stack_take_matching");
  const matches=state.runner.stack.slice(0,origin.lookedCount).filter(id=>origin.allowedTypes.some(type=>definitionFor(id).type===type)).length;
  const affordable=origin.costPerTaken===0 ? origin.lookedCount : Math.floor(state.runner.credits/origin.costPerTaken);
  if (!bound || bound.sourceCardId !== origin.sourceCardInstanceId || bound.sourceDefinitionId !== origin.sourceDefinitionId ||
      bound.stateVersion !== origin.openedAtStateVersion || origin.openedAtStateVersion !== choice.stateVersion ||
      bound.count !== origin.count || bound.costPerTaken !== origin.costPerTaken || bound.reveal !== "reveal" ||
      bound.remainder !== (origin.shuffleRemainder?"shuffle":"bottom") || bound.allowedTypes === undefined || !sameTypes(bound.allowedTypes,origin.allowedTypes) ||
      origin.lookedCount !== Math.min(origin.count,state.runner.stack.length) || optionCount !== origin.lookedCount ||
      choice.minSelections !== 0 || choice.maxSelections !== Math.min(matches,affordable,origin.maxTaken??origin.lookedCount))
    throw Error("stack_inspection_origin_invalid");
}

/** The current presentation binding is independent of the mechanical authority and hash. */
export function requireStackInspectionCursor(
  state: CurrentInspectionState, choice: ChoiceRequest, expectedStep: 0 | 1,
): ChronicleFlowCursor {
  const cursor = choice.stackInspectionChronicle;
  const origin = choice.stackInspectionOrigin;
  if (!cursor || !origin || cursor.originStateVersion !== origin.openedAtStateVersion ||
      !Number.isSafeInteger(cursor.startId) || cursor.startId < CHRONICLE_DYNAMIC_START_BASE ||
      cursor.step !== expectedStep || cursor.originStateVersion + expectedStep !== state.stateVersion ||
      cursor.lastReportedStateVersion !== undefined)
    throw Error("stack_inspection_chronicle_origin_invalid");
  return { originStateVersion: cursor.originStateVersion, startId: cursor.startId, step: expectedStep + 1 };
}
