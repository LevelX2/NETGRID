/** One comparison for offers, direct execution and paid break continuations. */
export function icebreakerStrengthMeetsRequirement(
  breakerStrength: number,
  iceStrength: number,
  requirement?: "ignore" | "equal",
): boolean {
  return (
    requirement === "ignore" ||
    (requirement === "equal"
      ? breakerStrength === iceStrength
      : breakerStrength >= iceStrength)
  );
}
