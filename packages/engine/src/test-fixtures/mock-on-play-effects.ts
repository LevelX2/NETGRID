import { vi } from "vitest";
import * as capabilities from "../ability-engine/card-capability-binding";
import type { OnPlayCardAbilityImplementation } from "../ability-engine/definition-types";

/** Keep initial execution and paid continuations on the same test variant. */
export function mockOnPlayEffects(
  definitionId: number,
  project: (
    effects: OnPlayCardAbilityImplementation["effects"],
  ) => OnPlayCardAbilityImplementation["effects"],
): void {
  const initial = capabilities.onPlayAbilityBindingForDefinition;
  vi.spyOn(
    capabilities,
    "onPlayAbilityBindingForDefinition",
  ).mockImplementation((definition, sources) => {
    const binding = initial(definition, sources);
    return definition.id === definitionId && binding
      ? {
          ...binding,
          ability: {
            ...binding.ability,
            effects: project(binding.ability.effects),
          },
        }
      : binding;
  });
  const persisted = capabilities.onPlayAbilityForCapabilityIdentity;
  vi.spyOn(
    capabilities,
    "onPlayAbilityForCapabilityIdentity",
  ).mockImplementation((definition, identity, sources) => {
    const ability = persisted(definition, identity, sources);
    return definition.id === definitionId && ability
      ? { ...ability, effects: project(ability.effects) }
      : ability;
  });
}
