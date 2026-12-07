import type { AiHintStructuredEffect } from "../../hint-ontology";

/** Different trace interventions are independent capabilities. In particular,
 * raising link does not provide a final unsuccessful trace result. */
export function runnerTraceDefenseFunctionalCoverage(
  effects: readonly AiHintStructuredEffect[] | undefined,
): string[] {
  const coverage = new Set<string>();
  for (const effect of effects ?? []) {
    if (
      ["economy", "recurring_economy"].includes(effect.kind) &&
      effect.scope === "runner" &&
      effect.timing === "persistent" &&
      effect.resource === "credits" &&
      effect.target === "link" &&
      effect.economyMode === "restricted_credit" &&
      ((effect.amount ?? 0) > 0 || effect.finite === true)
    )
      coverage.add("trace_credit_support");
    if (effect.kind === "trace_defense" && effect.scope === "trace") {
      if (
        effect.timing === "trace_window" &&
        effect.target === "trace.final_unsuccessful"
      ) {
        coverage.add("trace_final_unsuccessful");
      }
      if (
        effect.timing === "trace_success" &&
        effect.target === "trace.success_effect_cancel"
      ) {
        coverage.add("trace_success_effect_cancel");
      }
    }
    if (effect.scope !== "runner" || effect.timing !== "trace_window") continue;
    if (effect.kind === "base_link" && effect.target === "trace.base_link") {
      coverage.add("trace_base_link");
    }
    if (effect.kind === "link" && effect.target === "trace.link_boost") {
      coverage.add("trace_link_boost");
    }
  }
  return [...coverage].sort();
}
