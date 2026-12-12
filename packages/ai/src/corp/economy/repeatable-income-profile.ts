import { planningCardByDefinitionId } from "@netgrid/cards/planning";

/** Unconditional one-action income; independent source functions are not gains. */
export function corpRepeatableActionIncomeProfile(
  definitionId: number | undefined,
) {
  return corpActionIncomeProfile(definitionId, false);
}

/** Fixed one-use income paid by the installed source, never an HQ consumption. */
export function corpSourceTrashActionIncomeProfile(
  definitionId: number | undefined,
) {
  return corpActionIncomeProfile(definitionId, true);
}

function corpActionIncomeProfile(
  definitionId: number | undefined,
  trashSource: boolean,
) {
  if (!definitionId) return undefined;
  const abilities =
    planningCardByDefinitionId(definitionId)?.engine.abilities ?? [];
  const income = abilities.flatMap((a) => {
    if (
      a.kind !== "activated" ||
      a.timing !== "corp_main" ||
      a.condition !== undefined ||
      a.costs.length !== (trashSource ? 2 : 1) ||
      !a.costs.some((c) => c.kind === "action" && c.amount === 1) ||
      (trashSource &&
        !a.costs.some((c) => c.kind === "trash_source" && c.amount === 1)) ||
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
