import type { AiHintStructuredEffect } from "../../hint-ontology";
import {
  runnerEffectsProvideDamagePrevention,
  runnerEffectsProvideTagPrevention,
  runnerEffectsProvideSearch,
  runnerEffectsProvideTopTrashRecovery,
} from "../../runner-canonical-hint-semantics";
import { runnerTraceDefenseFunctionalCoverage } from "./runner-trace-defense-facts";

/** Separate independent outputs from payments and defensive trigger rewards.
 * These are capability facts; current amounts and needs remain Engine/owner facts. */
export function runnerReactiveDefenseOutputFacts(
  effects: readonly AiHintStructuredEffect[] | undefined,
) {
  if (
    !effects ||
    (!runnerEffectsProvideDamagePrevention(effects) &&
      !runnerEffectsProvideTagPrevention(effects) &&
      runnerTraceDefenseFunctionalCoverage(effects).length === 0)
  )
    return undefined;
  const independent = effects.filter(
    (effect) =>
      ![
        "prevention_window",
        "damage_window",
        "flatline_replacement",
        "trace_window",
        "trace_success",
      ].includes(effect.timing),
  );
  const economy = independent.some(
    (effect) =>
      effect.scope === "runner" &&
      (([
        "economy",
        "recurring_economy",
        "finite_economy_pool",
        "start_of_turn_economy",
        "counter_economy",
      ].includes(effect.kind) &&
        effect.resource === "credits" &&
        effect.economyMode !== "bank_load" &&
        effect.economyMode !== "restricted_credit") ||
        effect.kind === "install_discount"),
  );
  const drawOrSearch =
    independent.some(
      (effect) => effect.kind === "draw" && effect.scope === "runner",
    ) ||
    runnerEffectsProvideSearch(independent) ||
    runnerEffectsProvideTopTrashRecovery(independent);
  const actionEconomy = independent.some(
    (effect) =>
      effect.scope === "runner" &&
      ["extra_action", "action_economy"].includes(effect.kind),
  );
  return { economy, drawOrSearch, actionEconomy };
}
