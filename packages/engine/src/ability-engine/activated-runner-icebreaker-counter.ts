import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { visibleRunnerIcebreaker } from "./public-runner-icebreaker-counters";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import { mutatePublicIcebreakerCounter } from "../mechanics/encounter-icebreaker-counter";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";

type Effect = {
  kind: "mutate_chosen_runner_icebreaker_counter";
  counterType: "rip" | "breaker_strength_bonus";
  delta: -1 | 1;
  visibility: "public";
};

export function activatedRunnerIcebreakerCounterEffect(
  ability: ActivatedCardAbilityImplementation,
): Effect | undefined {
  const effects = ability.effects.filter(
    (effect) => effect.kind === "mutate_chosen_runner_icebreaker_counter",
  );
  if (effects.length === 0) return undefined;
  const effect = effects[0]!;
  if (
    ability.effects.length !== 1 ||
    ability.timing !== "runner_main" ||
    (effect.counterType === "rip"
      ? effect.delta !== -1
      : effect.counterType !== "breaker_strength_bonus" || effect.delta !== 1)
  )
    throw Error("activated_runner_icebreaker_counter_contract_invalid");
  return effect;
}

export function runnerIcebreakerCounterTargets(
  state: GameState,
  effect: Effect,
) {
  return state.runner.rig.programs.flatMap((cardId, position) => {
    if (!visibleRunnerIcebreaker(state, cardId)) return [];
    const instance = state.cardInstances[cardId]!;
    const count = instance.counters?.[effect.counterType] ?? 0;
    if (
      !Number.isSafeInteger(count) ||
      count < 0 ||
      !Number.isSafeInteger(count + effect.delta)
    )
      throw Error("activated_runner_icebreaker_counter_amount_invalid");
    return count + effect.delta < 0
      ? []
      : [
          {
            cardId,
            position: position + 1,
            count,
            definition: CARD_DEFINITIONS_BY_ID[instance.definitionId]!,
          },
        ];
  });
}

type Target = ReturnType<typeof runnerIcebreakerCounterTargets>[number];

export function runnerIcebreakerCounterPayload(target: Target, effect: Effect) {
  return {
    cardImplementationEffectKind: effect.kind,
    targetCardId: target.cardId,
    targetCardDefinitionId: target.definition.id,
    targetRunnerIcebreakerPosition: target.position,
    runnerIcebreakerCounterAmountBefore: target.count,
    counterType: effect.counterType,
    counterDelta: effect.delta,
    ...(effect.delta < 0 ? { removeCounterAmount: -effect.delta } : {}),
  };
}

export function bindRunnerIcebreakerCounterTarget(
  state: GameState,
  action: LegalAction,
  effect: Effect,
): CardInstanceId {
  const target = runnerIcebreakerCounterTargets(state, effect).find(
    (candidate) =>
      Object.entries(runnerIcebreakerCounterPayload(candidate, effect)).every(
        ([key, value]) => action.payload?.[key] === value,
      ),
  );
  if (!target)
    throw Error("activated_runner_icebreaker_counter_target_invalid");
  return target.cardId;
}

export function resolveRunnerIcebreakerCounterTarget(
  state: GameState,
  action: LegalAction,
  effect: Effect,
  target: CardInstanceId,
  definitionId: number,
) {
  const result = mutatePublicIcebreakerCounter(
    state,
    target,
    effect.counterType,
    effect.delta,
    definitionId,
    `${action.source}:installed-breaker-counter`,
    "activated_runner_icebreaker_counter",
  );
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    { ...result, paidCredits: action.costs[0]?.credits ?? 0 },
  ];
}
