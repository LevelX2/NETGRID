import type { CardInstanceId } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  recordEncounterEndIceCounter,
  iceCounterTargets,
  removeIceCounters,
} from "../installed-ice-counters";
import type { CardEffectFamilyInput } from "./family-runtime";
import {
  addEncounterIceStrengthBonus,
  protectEncounterFromRunnerStrengthReductions,
} from "../encounter-ice-strength";

export function executeIceStrengthEffect(
  input: CardEffectFamilyInput,
): boolean {
  const { context, effect, publicPayload, runtime } = input;
  const {
    assertPositiveIntegerAmount,
    assertPublicVisibility,
    mergePublicPayload,
  } = runtime;

  if (
    effect.kind === "remove_all_counters_from_own_same_fort_ice" ||
      effect.kind ==="remove_all_counters_from_source_ice" ||
    effect.kind === "remove_all_counters_from_own_ice"
  ) {
    assertPublicVisibility(effect.kind, effect.visibility);
    const targets = context.iceCounterRemovalTargets;
    const eligible = iceCounterTargets(
      input.state,
      context.sourceCardId,
      effect,
    );
    if (
      !targets ||
      targets.length < 1 ||
      targets.length > (effect.maxTargets ?? 1) ||
      new Set(targets).size !== targets.length ||
      targets.some((id) => !eligible.includes(id))
    )
      throw Error("ICE_COUNTER_TARGET_BINDING_MISSING");
    const sourceDefinition =
      context.sourceDefinitionId === undefined
        ? undefined
        : CARD_DEFINITIONS_BY_ID[context.sourceDefinitionId];
    if (!sourceDefinition)
      throw Error("LOCAL_ICE_COUNTER_RESULT_BINDING_MISSING");
    let removed = 0;
    for (const [index, targetId] of targets.entries()) {
      const target = input.state.cardInstances[targetId]!;
      const mutation = removeIceCounters(
        input.state,
        context.sourceCardId,
        targetId,
        effect,
      );
      removed += mutation.amount;
      input.resolvedEffects.push({
        effectId: runtime.publicEffectId(
          context,
          input.index,
          effect.kind + ":" + index,
        ),
        kind: "counter_change",
        visibility: "public",
        side: "corp",
        reason: "card_resolver",
        sourceDefinitionId: sourceDefinition.id,
        sourceTitle: sourceDefinition.title,
        ...(target.rezzed
          ? {
              cardDefinitionId: target.definitionId,
              cardTitle: CARD_DEFINITIONS_BY_ID[target.definitionId]!.title,
            }
          : {}),
        counterMutation: mutation,
      });
    }
    mergePublicPayload(publicPayload, { iceCountersRemoved: removed });
    return true;
  }

  if (effect.kind === "ignore_runner_ice_strength_reductions") {
    assertPublicVisibility(effect.kind, effect.visibility);
    if (
      effect.target !== "encountered_ice_on_source_fort" ||
      effect.expires !== "encounter_end" ||
      !context.encounterIceStrengthBinding ||
      context.sourceDefinitionId === undefined
    )
      throw Error("encounter_strength_protection_missing_pre_cost_binding");
    protectEncounterFromRunnerStrengthReductions(
      input.state,
      context.encounterIceStrengthBinding,
      context.sourceCardId,
      context.sourceDefinitionId,
    );
    mergePublicPayload(publicPayload, {
      sourceDefinitionId: context.sourceDefinitionId,
      targetCardDefinitionId:
        context.encounterIceStrengthBinding.targetDefinitionId,
      runnerIceStrengthReductionsIgnored: true,
      iceStrengthProtectionExpires: "encounter_end",
    });
    return true;
  }

  if (effect.kind === "add_current_encounter_ice_strength") {
    assertPublicVisibility(effect.kind, effect.visibility);
    if (!Number.isSafeInteger(effect.amount) || effect.amount === 0)
      throw new Error(
        "Encounter strength change requires a nonzero signed integer.",
      );
    if (
      (effect.target !== "encountered_ice_on_source_fort" &&
        effect.target !== "encountered_ice") ||
      effect.expires !== "encounter_end" ||
      !context.encounterIceStrengthBinding ||
      context.sourceDefinitionId === undefined
    )
      throw new Error(
        "Encounter-Stärkebonus benötigt eine vor Kosten gebundene aktuelle Begegnung.",
      );
    addEncounterIceStrengthBonus(
      input.state,
      context.encounterIceStrengthBinding,
      context.sourceCardId,
      context.sourceDefinitionId,
      effect.amount,
    );
    recordEncounterEndIceCounter(
      input.state,
      context.sourceCardId,
      context.encounterIceStrengthBinding.targetIceId,
      effect,
    );
    mergePublicPayload(publicPayload, {
      sourceDefinitionId: context.sourceDefinitionId,
      targetCardDefinitionId:
        context.encounterIceStrengthBinding.targetDefinitionId,
      iceStrengthBonusApplied: effect.amount,
      iceStrengthBonusExpires: "encounter_end",
    });
    return true;
  }

  if (effect.kind !== "double_chosen_ice_strength_until_end_of_turn")
    return false;

  assertPublicVisibility(
    "double_chosen_ice_strength_until_end_of_turn",
    effect.visibility,
  );
  assertPositiveIntegerAmount(
    "double_chosen_ice_strength_until_end_of_turn maxStrength",
    effect.maxStrength,
  );
  if (effect.target !== "chosen_installed_ice")
    throw new Error("Sterdroid target must be chosen_installed_ice.");
  if (!context.targetCardId)
    throw new Error("Sterdroid needs a selected ICE target.");
  if (!context.doubleChosenIceStrengthUntilEndOfTurn)
    throw new Error("Sterdroid needs an ICE-strength execution context.");

  const result = context.doubleChosenIceStrengthUntilEndOfTurn(
    context.targetCardId as CardInstanceId,
    effect.maxStrength,
  );
  mergePublicPayload(publicPayload, result.publicPayload);
  return true;
}
