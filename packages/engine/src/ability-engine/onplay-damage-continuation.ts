import type { ChronicleOutputContext } from "../mechanics/chronicle-output-context";
import { suspendDamageCaller } from "../mechanics/suspend-damage-caller";
import type {
  GameState,
  LegalAction,
  OnPlayDamageFrame,
} from "@netgrid/shared";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { executeOnPlayCardImplementationAbility } from "./card-implementation-runtime-onplay";
import { onPlayDamageCost } from "./on-play-damage-cost";
import { selectedOnPlayBinding } from "./on-play-ability-selection";

export function resumeOnPlayCardImplementationAfterDamage(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
  continuation: OnPlayDamageFrame,
  output?: ChronicleOutputContext,
): void {
  if (
    (state.pendingChoice && continuation.step !== "finish_damage") ||
    state.eventModificationWindow ||
    state.replacementWindow
  )
    throw new Error("on_play_damage_window_still_open");
  const definition = deps.definitionFor(state, continuation.sourceCardId);
  const origin = continuation.originAction;
  const binding = selectedOnPlayBinding(definition, origin);
  const ability = binding?.ability;
  const paidCost = continuation.damageEffectIndex === -1;
  const effect =
    paidCost && ability
      ? onPlayDamageCost(ability)
      : ability?.effects[continuation.damageEffectIndex];
  if (
    definition.id !== continuation.sourceDefinitionId ||
    !Number.isSafeInteger(continuation.damageEffectIndex) ||
    !Number.isSafeInteger(continuation.creditGainOrdinal) ||
    continuation.creditGainOrdinal < 0 ||
    continuation.originAction.source !== continuation.sourceCardId ||
    effect?.kind !== "damage" ||
    (paidCost
      ? continuation.step !== "continue_effects" ||
        continuation.creditGainOrdinal !== 0 ||
        origin.side !== "runner" ||
        origin.type !== "play_event" ||
        origin.payload?.unpreventableDamage !== true ||
        origin.payload.damageAmount !== effect.amount ||
        origin.payload.cardImplementationAbilityKey !== binding?.capabilityKey
      : effect.preventable !== true) ||
    continuation.nextEffectIndex !== continuation.damageEffectIndex + 1
  )
    throw new Error("on_play_damage_continuation_binding_invalid");

  // The damage owner already resolved prevention/replacement and randomness.
  // A replacement is not an actual damage result.
  if (continuation.step === "finish_damage") {
    if (legalAction.payload?.damageResolved === true) {
      const { damageAmount, cardsTrashed, damageType } = legalAction.payload;
      if (
        typeof damageAmount !== "number" ||
        !Number.isInteger(damageAmount) ||
        damageAmount < 0 ||
        typeof cardsTrashed !== "number" ||
        !Number.isInteger(cardsTrashed) ||
        cardsTrashed < 0 ||
        damageType !== effect.damageType
      )
        throw new Error("on_play_damage_result_invalid");
      deps.appendResolvedEffectsToPayload(legalAction, [
        {
          effectId: `${definition.id}.effect.${continuation.damageEffectIndex}.damage`,
          kind: "damage",
          visibility: effect.visibility,
          side: "runner",
          amount: damageAmount,
          cardsTrashed,
          damageType: effect.damageType,
          preventable: true,
          reason: "card_resolver",
          sourceDefinitionId: definition.id,
          sourceTitle: definition.title,
        },
      ]);
    } else if (
      legalAction.payload?.originalEventType !== "damage" ||
      legalAction.payload.replacementOutcome !== "replaced"
    )
      throw new Error("on_play_damage_completion_missing");
  }
  if (state.winner || continuation.nextEffectIndex === ability?.effects.length)
    return;
  if (state.pendingFirstDamageRewards) {
    if (continuation.damageId !== state.pendingFirstDamageRewards.damageId)
      throw Error("on_play_damage_reaction_mismatch");
    suspendDamageCaller(state, { ...continuation, step: "continue_effects" });
    return;
  }
  const resumed = structuredClone(continuation.originAction);
  delete resumed.resolvedEffects;
  executeOnPlayCardImplementationAbility(
    deps,
    state,
    resumed,
    definition,
    continuation.sourceCardId,
    {
      startEffectIndex: continuation.nextEffectIndex,
      creditGainOrdinal: continuation.creditGainOrdinal,
      skipLegalityCheck: true,
    },
    output,
  );
  const results = Object.fromEntries(
    Object.entries(resumed.payload ?? {}).filter(
      ([key, value]) => value !== continuation.originAction.payload?.[key],
    ),
  );
  legalAction.payload = { ...legalAction.payload, ...results };
  legalAction.resolvedEffects = [
    ...(legalAction.resolvedEffects ?? []),
    ...(resumed.resolvedEffects ?? []),
  ];
}
