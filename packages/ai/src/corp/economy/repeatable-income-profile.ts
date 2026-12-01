import { planningCardByDefinitionId } from "@netgrid/cards/planning";

/** Unconditional one-action income. Other abilities of the source remain
 * optional; no conditional gain, restricted pool or extra cost is assumed.
 */
export function corpRepeatableActionIncomeProfile(
  definitionId: number | undefined,
) {
  if (!definitionId) return undefined;
  const abilities =
    planningCardByDefinitionId(definitionId)?.engine.abilities ?? [];
  const income = abilities.flatMap((a) => {
    if (
      a.kind !== "activated" ||
      a.timing !== "corp_main" ||
      a.condition !== undefined ||
      a.costs.length !== 1 ||
      a.costs[0]?.kind !== "action" ||
      a.costs[0].amount !== 1 ||
      a.effects.length !== 1
    )
      return [];
    const e = a.effects[0];
    return e?.kind === "gain_credits" &&
      e.recipient === "controller" &&
      e.visibility === "public" &&
      Number.isSafeInteger(e.amount) &&
      e.amount > 1
      ? [
          {
            credits: e.amount,
            actions: 1 as const,
            capabilityKey: a.capabilityKey,
          },
        ]
      : [];
  });
  return income.length === 1 ? income[0] : undefined;
}
