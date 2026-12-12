import type { CardInstanceId } from "./identifiers";
import type { LegalAction } from "./legal-actions";

export type RunnerMaintenancePayment = {
  poolCredits: number;
  hostedCredits: number;
  sources: {
    sourceCardId: CardInstanceId;
    definitionId: number;
    amount: number;
  }[];
};

/** Decode an exact Engine offer; this validates data, never eligibility or policy. */
export function runnerMaintenancePayment(
  action: Pick<LegalAction, "type" | "side" | "source" | "costs" | "payload">,
): RunnerMaintenancePayment | undefined {
  const p = action.payload;
  const keys = [
    "maintenancePaymentSourceIds",
    "maintenancePaymentSourceAmounts",
    "maintenancePaymentSourceDefinitionIds",
    "maintenancePaymentHostedCredits",
  ] as const;
  if (keys.every((key) => p?.[key] === undefined)) return;
  const fail = (): never => {
    throw Error("invalid_runner_maintenance_payment");
  };
  if (
    action.type !== "repair_card" ||
    action.side !== "runner" ||
    action.payload?.cardId !== action.source ||
    keys.slice(0, 3).some((key) => typeof p?.[key] !== "string")
  )
    return fail();
  const ids = String(p!.maintenancePaymentSourceIds).split(",");
  const amounts = String(p!.maintenancePaymentSourceAmounts).split(",");
  const definitions = String(p!.maintenancePaymentSourceDefinitionIds).split(
    ",",
  );
  const integer = (v: unknown): v is number =>
    typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
  if (
    ids.some((id) => !id) ||
    new Set(ids).size !== ids.length ||
    ids.length !== amounts.length ||
    ids.length !== definitions.length ||
    [...amounts, ...definitions].some(
      (value) => !/^(0|[1-9][0-9]*)$/.test(value) || !integer(Number(value)),
    ) ||
    definitions.some((value) => Number(value) === 0)
  )
    return fail();
  const total = amounts.reduce((sum, n) => sum + Number(n), 0);
  const gross = action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
  if (
    !integer(total) ||
    !integer(gross) ||
    total > gross ||
    total !== p!.maintenancePaymentHostedCredits ||
    action.costs.some((c) => c.credits !== undefined && !integer(c.credits))
  )
    return fail();
  return {
    poolCredits: gross - total,
    hostedCredits: total,
    sources: ids.map((sourceCardId, i) => ({
      sourceCardId,
      definitionId: Number(definitions[i]),
      amount: Number(amounts[i]),
    })),
  };
}
