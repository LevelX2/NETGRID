import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import {
  addInstalledBreakerStrengthCounters,
  installedBreakerCounterTargets,
} from "./installed-breaker-strength-counters";
import {
  publicCounterMutation,
  appendPublicCounterMutation,
} from "../../mechanics/public-counter-mutations";

/** The same installation pays once, even if it prevented multiple packets. */
export function settleDamagePreventionRunEndBreakerPenalties(
  state: GameState,
  action?: LegalAction,
): void {
  const run = state.run;
  const ledger = run?.damagePreventionRunEndBreakerPenalties;
  if (!run || !ledger) return;
  if (!action) throw Error("run_end_breaker_prevention_penalty_action_missing");
  delete run.damagePreventionRunEndBreakerPenalties;
  for (const [source, amount] of Object.entries(ledger).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const sourceId = source as CardInstanceId;
    if (!installedBreakerCounterTargets(state).includes(sourceId))
      throw Error("run_end_breaker_prevention_penalty_installation_missing");
    const definition = definitionFor(state, sourceId);
    const count = addInstalledBreakerStrengthCounters(state, sourceId, amount);
    const counterType = "breaker_strength_penalty";
    const mutation = publicCounterMutation({
      operation: "add",
      counterType,
      scope: { kind: "public_card", cardInstanceId: sourceId, side: "runner" },
      before: count.before,
      after: count.after,
    });
    appendPublicCounterMutation(action, mutation);
    (action.resolvedEffects ??= []).push({
      effectId: `${definition.id}.damage_prevention.run_end_penalty.${sourceId}`,
      kind: "counter_change",
      reason: "runner_damage_prevention_run_end_penalty",
      visibility: "public",
      side: "runner",
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      cardDefinitionId: definition.id,
      cardTitle: definition.title,
      counterType,
      addedCounterAmount: amount,
      remainingCounters: count.after,
      counterMutation: mutation,
    });
  }
}
