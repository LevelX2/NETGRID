import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { CounterCreditUse } from "@netgrid/shared";
import { subtypeKey } from "./visible-run-subtype-key";
import type { RunnerRunPathCreditBudget } from "./visible-run-analysis-contracts";

export function runnerBreakerRequiresStealthCredits(
  definitionId: number | undefined,
): boolean {
  return (
    definitionId !== undefined &&
    planningCardByDefinitionId(definitionId)?.engine
      .icebreakerCreditSourceRestriction === "stealth"
  );
}

export function breakerCreditUsesAllow(
  uses: readonly CounterCreditUse[],
  subtypes: readonly string[],
): boolean {
  const normalized = subtypes.map(subtypeKey);
  return uses.some(
    (use) =>
      use === "using_icebreaker_during_run" ||
      (use === "using_icebreaker_during_run_non_noisy" &&
        !normalized.includes("noisy")) ||
      (use === "using_killer_during_run" && normalized.includes("killer")),
  );
}

/** Compatibility before installation. This never quotes a spendable balance. */
export function breakerAcceptsCreditSource(
  sourceId: number | undefined,
  breakerId: number | undefined,
): boolean {
  if (!runnerBreakerRequiresStealthCredits(breakerId)) return true;
  return (
    sourceId !== undefined &&
    planningCardByDefinitionId(sourceId)?.engine.characteristics.subtypes?.some(
      (subtype) => subtypeKey(subtype) === "stealth",
    ) === true
  );
}

export function eligibleStealthPaymentSources(
  budget: Pick<
    RunnerRunPathCreditBudget,
    "stealthCreditsBySourceId" | "stealthCreditSourceConstraints"
  >,
  breakerInstanceId: string,
  subtypes: readonly string[],
): string[] {
  return Object.keys(budget.stealthCreditsBySourceId ?? {})
    .filter((sourceId) => {
      const constraint = budget.stealthCreditSourceConstraints?.[sourceId];
      if (
        constraint?.breakerInstanceIds &&
        !constraint.breakerInstanceIds.includes(breakerInstanceId)
      )
        return false;
      return breakerCreditUsesAllow(
        constraint?.uses ?? ["using_icebreaker_during_run_non_noisy"],
        subtypes,
      );
    })
    .sort(
      (a, b) =>
        Number(
          Boolean(budget.stealthCreditSourceConstraints?.[b]?.expiresAtRunEnd),
        ) -
          Number(
            Boolean(
              budget.stealthCreditSourceConstraints?.[a]?.expiresAtRunEnd,
            ),
          ) ||
        Number(budget.stealthCreditSourceConstraints?.[b]?.renewable ?? true) -
          Number(
            budget.stealthCreditSourceConstraints?.[a]?.renewable ?? true,
          ) ||
        (a < b ? -1 : a > b ? 1 : 0),
    );
}
