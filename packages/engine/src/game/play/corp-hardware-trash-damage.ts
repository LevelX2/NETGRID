import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import type { CardEffectDamageResult } from "../../ability-engine/effect-execution-types";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";

export const CORP_HARDWARE_THEN_DAMAGE =
  "trash_cybernetics_then_unpreventable_meat_damage";

export function boundHardwareTrashDamageRule(
  state: GameState,
  source: CardInstanceId,
) {
  const card = state.cardInstances[source];
  if (
    !card ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    card.zone.side !== "corp" ||
    (card.zone.zone !== "hq" && card.zone.zone !== "archives")
  )
    return;
  const definition = definitionFor(state, source);
  const rule = cardImplementationForDefinitionId(definition.id)?.corpUtility;
  if (
    definition.type !== "operation" ||
    rule?.kind !== CORP_HARDWARE_THEN_DAMAGE ||
    rule.minimumRunnerTags !== 2 ||
    rule.maximumTargets !== 2 ||
    rule.damageAmount !== 2 ||
    rule.visibility !== "public"
  )
    return;
  return { definitionId: definition.id, rule };
}

export function completeHardwareTrashForDamage(
  state: GameState,
  eventTargets: readonly CardInstanceId[],
  trashed: readonly CardDefinitionId[],
  source?: CardInstanceId,
): void {
  const pending = state.pendingCorpHardwareTrashThenDamage;
  if (
    !pending ||
    pending.stage !== "trashing" ||
    (source !== undefined && source !== pending.sourceCardInstanceId) ||
    !eventTargets.every((id) => pending.selectedTargetIds.includes(id)) ||
    new Set(eventTargets).size !== eventTargets.length ||
    trashed.length > eventTargets.length
  )
    throw Error("corp_hardware_then_damage_trash_unbound");
  pending.trashedDefinitionIds = trashed.slice();
  pending.stage = "damage";
}

export function resumeCorpHardwareTrashDamage(
  state: GameState,
  action: LegalAction,
  dealDamage: (
    source: CardDefinitionId,
    amount: number,
  ) => CardEffectDamageResult,
): boolean {
  const pending = state.pendingCorpHardwareTrashThenDamage;
  if (!pending) return false;
  if (state.winner) {
    delete state.pendingCorpHardwareTrashThenDamage;
    return false;
  }
  if (
    pending.stage !== "damage" ||
    state.pendingChoice ||
    state.imminentEvent ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.pendingRunnerDepartureReactions?.length
  )
    return false;
  const binding = boundHardwareTrashDamageRule(
    state,
    pending.sourceCardInstanceId,
  );
  if (
    !binding ||
    binding.definitionId !== pending.sourceDefinitionId ||
    state.cardInstances[pending.sourceCardInstanceId]?.zone.zone !== "archives"
  )
    throw Error("corp_hardware_then_damage_continuation_invalid");
  delete state.pendingCorpHardwareTrashThenDamage;
  const result = dealDamage(binding.definitionId, binding.rule.damageAmount);
  if (!result.resolved)
    throw Error("corp_hardware_then_damage_unpreventable_suspended");
  action.payload = {
    ...action.payload,
    ...result.publicPayload,
    sourceDefinitionId: binding.definitionId,
    corpHardwareDamageStage: "resolved",
    corpHardwareDamageSelectedCount: pending.selectedTargetIds.length,
    corpHardwareDamageTrashedCount: pending.trashedDefinitionIds.length,
    corpHardwareDamageTrashedDefinitionIds:
      pending.trashedDefinitionIds.join(","),
  };
  (action.resolvedEffects ??= []).push({
    kind: "damage",
    effectId: `corp_hardware_then_damage:${binding.definitionId}:${state.stateVersion + 1}`,
    side: "runner",
    visibility: "public",
    amount: result.amount,
    damageType: result.damageType,
    cardsTrashed: result.cardsTrashed,
    preventable: false,
    reason: "card_resolver",
    sourceDefinitionId: binding.definitionId,
  });
  return true;
}
