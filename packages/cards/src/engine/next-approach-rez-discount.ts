/** A discount is a non-negative whole credit amount, never a credit gain. */
export function nextApproachRezReduction(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw Error("next_approach_rez_discount_amount_invalid");
  return value;
}
