import { planningCardByDefinitionId } from "@netgrid/cards/planning";

/** Unconditional one-action income; independent source functions are not gains. */
export function corpRepeatableActionIncomeProfile(
  definitionId: number | undefined,
) {
  return corpActionIncomeProfile(definitionId, false);
}

/** Scored abilities use their full action cost, without install amortization. */
export function corpScoredActionIncomeProfile(
  definitionId: number | undefined,
) {
  return corpActionIncomeProfile(definitionId, false, true);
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
  scored = false,
) {
  if (!definitionId) return undefined;
  const abilities =
    planningCardByDefinitionId(definitionId)?.engine.abilities ?? [];
  const income = abilities.flatMap((a) => {
    if (a.kind !== "activated") return [];
    const cost = a.costs.find((c) => c.kind === "action");
    if (
      !cost ||
      !Number.isSafeInteger(cost.amount) ||
      cost.amount <= 0 ||
      (!scored && cost.amount !== 1) ||
      a.timing !== "corp_main" ||
      a.condition !== undefined ||
      a.costs.length !== (trashSource ? 2 : 1) ||
      (trashSource &&
        !a.costs.some((c) => c.kind === "trash_source" && c.amount === 1)) ||
      a.effects.length !== 1
    )
      return [];
    const e = a.effects[0];
    return e?.kind === "gain_credits" &&
      e.per === undefined &&
      e.recipient === "controller" &&
      e.visibility === "public" &&
      Number.isSafeInteger(e.amount) &&
      e.amount > cost.amount
      ? [
          {
            credits: e.amount,
            actions: cost.amount,
            capabilityKey: a.capabilityKey,
          },
        ]
      : [];
  });
  return income.length === 1 ? income[0] : undefined;
}
