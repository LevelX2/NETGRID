import type { CounterType } from "@netgrid/shared";
import { CARD_IMPLEMENTATIONS } from "../card-implementations/registry";
import type { CardImplementationDefinition } from "../card-implementations/types";

type CounterStrength = {
  counterType: CounterType;
  amountPerCounter: number;
  minimumStrength?: number;
};

/** Registry declarations are fixed; live counter counts are deliberately absent. */
export function compileInstalledIceCounterSemantics(
  implementations: readonly CardImplementationDefinition[],
): readonly Readonly<CounterStrength>[] {
  const byType = new Map<CounterType, CounterStrength>();
  const register = (
    counterType: CounterType,
    effect: { amountPerCounter: number; minimumStrength?: number },
  ) => {
    const previous = byType.get(counterType);
    if (previous && previous.amountPerCounter !== effect.amountPerCounter)
      throw new Error("ICE_COUNTER_STRENGTH_CONFLICT");
    byType.set(counterType, {
      counterType,
      amountPerCounter: effect.amountPerCounter,
      ...(previous?.minimumStrength !== undefined ||
      effect.minimumStrength !== undefined
        ? {
            minimumStrength: Math.max(
              previous?.minimumStrength ?? -Infinity,
              effect.minimumStrength ?? -Infinity,
            ),
          }
        : {}),
    });
  };
  for (const implementation of implementations) {
    for (const window of implementation.fortRunWindows ?? [])
      if (window.kind === "transfer_strength_counter_after_pass")
        register(window.counterType, window.counterEffect);
    const postPass = implementation.runnerUtilityLongtail;
    if (postPass?.kind === "add_counters_to_fully_broken_passed_ice")
      register(postPass.counterType, postPass.counterEffect);
    const encounter = implementation.iceEncounter;
    if (encounter?.kind === "optional_counter_for_subroutine")
      register(encounter.counterType, encounter.counterEffect);
    if (encounter?.kind === "optional_strength_with_encounter_end_counter") {
      const counter = encounter.effect.encounterEndCounter;
      register(counter.counterType, counter.counterEffect);
    }
    for (const ability of implementation.abilities ?? []) {
      for (const effect of ability.effects) {
        if (
          effect.kind === "add_current_encounter_ice_strength" &&
          effect.encounterEndCounter
        ) {
          const counter = effect.encounterEndCounter;
          register(counter.counterType, counter.counterEffect);
        }
      }
    }
  }
  return Object.freeze(
    [...byType.values()].map((value) => Object.freeze(value)),
  );
}

export const INSTALLED_ICE_COUNTER_SEMANTICS =
  compileInstalledIceCounterSemantics(CARD_IMPLEMENTATIONS);
