import {
  bindChoiceSource,
  readCompleteChoiceBindings,
  type ChoiceBindings,
} from "./choice-bindings";
import type { ChoiceSource } from "./choice-source";

export const INSTALLED_BREAKER_COUNTER_SOURCE =
  "subroutine.installed_breaker_strength_counter";

export type InstalledBreakerCounterSource = ChoiceBindings<
  typeof INSTALLED_BREAKER_COUNTER_SOURCE
>;

export function installedBreakerCounterSource(
  context: InstalledBreakerCounterSource,
): ChoiceSource {
  return bindChoiceSource(INSTALLED_BREAKER_COUNTER_SOURCE, context);
}

export function readInstalledBreakerCounterSource(
  source: string,
): InstalledBreakerCounterSource | undefined {
  return readCompleteChoiceBindings(source, INSTALLED_BREAKER_COUNTER_SOURCE);
}
