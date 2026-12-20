import type { DeckPerformanceValues } from "@netgrid/shared";

export type Measure = keyof DeckPerformanceValues;

const fractionDigits: Readonly<Record<Measure, number>> = {
  economy: 2,
  throughput: 2,
  tempo: 1,
  flow: 1,
  effectiveness: 2,
};

export function formatPerformanceReading(
  locale: string,
  measure: Measure,
  value: number,
): string {
  const digits = fractionDigits[measure];
  const visible = Math.abs(value) < 0.5 * 10 ** -digits ? 0 : value;
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits:
      measure === "economy" || measure === "throughput" ? digits : 0,
    maximumFractionDigits: digits,
  }).format(visible);
}

// Subtract the decimal API values exactly. Binary subtraction can place
// 1.125 - 1.12 just below the half step, incorrectly displaying "equal".
function decimalParts(value: number) {
  const [mantissa, exponent = "0"] = String(value).split("e");
  const [integer, fraction = ""] = mantissa!.split(".");
  return {
    coefficient: BigInt(integer! + fraction),
    scale: fraction.length - Number(exponent),
  };
}

function roundedDifference(before: number, current: number, digits: number) {
  const a = decimalParts(before);
  const b = decimalParts(current);
  const scale = Math.max(a.scale, b.scale, digits);
  const units = (part: ReturnType<typeof decimalParts>) =>
    part.coefficient * 10n ** BigInt(scale - part.scale);
  const delta = units(b) - units(a);
  const divisor = 10n ** BigInt(scale - digits);
  // BigInt division truncates toward zero. Round ties away from zero like Intl.
  const half = divisor / 2n;
  const rounded = (delta + (delta < 0n ? -half : half)) / divisor;
  return Number(rounded) / 10 ** digits;
}

export function formatPerformanceDifference(
  locale: string,
  measure: Measure,
  before: number | null,
  current: number | null,
):
  | { kind: "unavailable" | "equal" }
  | { kind: "earlier" | "later"; value: string; count: number }
  | { kind: "number"; value: string } {
  if (before === null || current === null) return { kind: "unavailable" };
  const digits = fractionDigits[measure];
  const change = roundedDifference(before, current, digits);
  if (change === 0) return { kind: "equal" };
  if (measure === "tempo") {
    const count = Math.abs(change);
    return {
      kind: change < 0 ? "earlier" : "later",
      value: formatPerformanceReading(locale, measure, count),
      count,
    };
  }
  return {
    kind: "number",
    value: new Intl.NumberFormat(locale, {
      signDisplay: "exceptZero",
      maximumFractionDigits: digits,
    }).format(change),
  };
}

// Each pair shares one zero and scale. The initial display ranges are
// layout units, not performance targets. Extend them for outlying values.
const ranges: Record<Measure, number> = {
  economy: 2,
  throughput: 2,
  tempo: 5,
  flow: 100,
  effectiveness: 10,
};

export function performanceScale(
  measure: Measure,
  previous: number | null,
  played: number | null,
) {
  const values = [previous, played].filter((v): v is number => v !== null);
  const base = ranges[measure];
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const range = Math.max(base, high - low);
  const zero = low < 0 && high === 0 ? 100 : (-low / range) * 100;
  const position = (value: number) => ({
    left: zero + (Math.min(0, value) / range) * 100 + "%",
    width: (Math.abs(value) / range) * 100 + "%",
  });
  return { zero, position };
}
