/** Neutral validated parameters shared by both CardSpec subroutine projections. */
export function printedDieRewardParameters(value: {
  dieFaces?: number;
  creditOnResults?: readonly number[];
  creditAmount?: number;
  drawAmount?: number;
}) {
  const { dieFaces, creditOnResults, creditAmount, drawAmount } = value;
  if (
    dieFaces !== 6 ||
    !creditOnResults ||
    creditOnResults.length === 0 ||
    creditOnResults.length >= 6 ||
    new Set(creditOnResults).size !== creditOnResults.length ||
    creditOnResults.some((n) => !Number.isSafeInteger(n) || n < 1 || n > 6) ||
    !Number.isSafeInteger(creditAmount) ||
    creditAmount! < 0 ||
    !Number.isSafeInteger(drawAmount) ||
    drawAmount! <= 0
  )
    throw Error("printed_die_reward_parameters_invalid");
  return {
    dieFaces: 6 as const,
    creditOnResults: [...creditOnResults],
    creditAmount: creditAmount!,
    drawAmount: drawAmount!,
  };
}
