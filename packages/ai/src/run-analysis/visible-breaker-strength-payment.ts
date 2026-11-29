import type { visibleBreakerEncounterQuote } from "@netgrid/engine";

type Quote = NonNullable<ReturnType<typeof visibleBreakerEncounterQuote>>;

/** Strength payment is optional for an Engine-quoted strength-independent
 * break. The original pump ledger remains shared by ordinary alternatives. */
export function visibleBreakerStrengthPayment(
  quote: Quote,
  iceStrength: number,
  runStartStrength?: "minimum_roll",
) {
  const unresolvedStrength =
    quote.randomRunStrength?.status === "unresolved"
      ? quote.randomRunStrength
      : undefined;
  const minimumRoll =
    runStartStrength === "minimum_roll"
      ? (unresolvedStrength?.minimumStrength ?? 0)
      : 0;
  const effectiveStrength = quote.effectiveStrength + minimumRoll;
  const quotedStrength =
    unresolvedStrength && minimumRoll === 0
      ? Math.max(effectiveStrength, unresolvedStrength.expectedStrength)
      : effectiveStrength;
  const strengthDeficit = Math.max(0, iceStrength - quotedStrength);
  const pumpOption = quote.pumpOptions
    .map((option) => {
      const uses = Math.ceil(strengthDeficit / option.strengthGain);
      const futureClicksLost = option.consequences
        .filter((effect) => effect.kind === "lose_future_clicks")
        .reduce((sum, effect) => sum + uses * effect.amountPerStrength, 0);
      return {
        option,
        uses,
        totalCost: uses * option.creditCost,
        futureClicksLost,
      };
    })
    .sort(
      (left, right) =>
        left.totalCost - right.totalCost ||
        left.futureClicksLost - right.futureClicksLost ||
        right.option.strengthGain - left.option.strengthGain,
    )[0];
  const randomStrengthCanCover =
    minimumRoll === 0 &&
    unresolvedStrength !== undefined &&
    unresolvedStrength.maximumStrength >= iceStrength;
  return {
    unresolvedStrength,
    minimumRoll,
    effectiveStrength,
    pumpOption,
    randomStrengthCanCover,
    payable:
      effectiveStrength >= iceStrength ||
      pumpOption !== undefined ||
      randomStrengthCanCover,
  };
}
