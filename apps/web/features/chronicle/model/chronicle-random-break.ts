export function chronicleRandomBreakOutcome(payload: Record<string, unknown>) {
  if (
    ![
      "randomBreakOutcomeKind",
      "randomBreakOutcomeRoll",
      "randomBreakOutcomeSuccess",
      "randomBreakOutcomeDamageAmount",
    ].some((key) => payload[key] !== undefined)
  )
    return undefined;

  const roll = payload.randomBreakOutcomeRoll;
  const success = payload.randomBreakOutcomeSuccess;
  const requestedDamage = payload.randomBreakOutcomeDamageAmount;
  const subroutineIndex = payload.subroutineIndex;
  if (
    payload.randomBreakOutcomeKind !== "random_break_or_damage" ||
    !nonnegativeInteger(roll) ||
    roll < 1 ||
    roll > 6 ||
    typeof success !== "boolean" ||
    !nonnegativeInteger(requestedDamage) ||
    !nonnegativeInteger(subroutineIndex)
  )
    throw new Error("chronicle_random_break_result_invalid");

  if (success) {
    if (requestedDamage !== 0)
      throw new Error("chronicle_random_break_result_invalid");
    return { roll, success, subroutineIndex, damageAmount: 0, cardsTrashed: 0 };
  }

  const damageAmount = payload.damageAmount;
  const cardsTrashed = payload.cardsTrashed;
  if (
    payload.damageResolved !== true ||
    payload.damageType !== "net" ||
    !nonnegativeInteger(damageAmount) ||
    !nonnegativeInteger(cardsTrashed)
  )
    throw new Error("chronicle_random_break_damage_result_invalid");
  return { roll, success, subroutineIndex, damageAmount, cardsTrashed };
}

function nonnegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
