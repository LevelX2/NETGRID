import type { CorpPositionOutlook } from "./corp-position-search";

// Only separate equal primary values with complete, comparable consequences.
// A high bank balance above the reserve is deliberately not a tiebreaker.
type Entry = {
  outlook: CorpPositionOutlook;
  cover?: {
    central: string;
    access: number;
    cost: number;
  };
};
export function centralCover(
  o: import("./corp-strategic-offers").CorpStrategicOffer,
) {
  const p = o.protection;
  if (
    o.provider !== "defense" ||
    o.investment !== "install_card" ||
    (o.site !== "hq" && o.site !== "rd") ||
    !p?.funded ||
    !p.protectsScore ||
    !p.access.denominator
  )
    return;
  return {
    central: o.site,
    access: p.access.numerator / p.access.denominator,
    cost: o.immediate.credits + p.rez,
  };
}
export function compareTurnEnds(left: Entry, right: Entry) {
  function measures(o: CorpPositionOutlook) {
    const b = o.after,
      risk = b.attack;
    if (o.stop !== "turn_complete" || !risk) return;
    return [
      b.points - b.runnerPoints,
      -Number(risk.terminal),
      -risk.maximum,
      -risk.exposure,
      Number(b.nextTurn > 0),
      -Math.max(0, -b.free),
      -b.overload,
    ];
  }
  const a = measures(left.outlook),
    b = measures(right.outlook);
  if (!a || !b) return 0;
  for (let i = 0; i < a.length; i++) {
    const delta = a[i]! - b[i]!;
    if (delta) return delta;
  }
  const x = left.cover,
    y = right.cover;
  if (x && y && x.central === y.central)
    return y.access - x.access || y.cost - x.cost;
  return 0;
}

export function preferEqualTurn(
  options: readonly Entry[],
  values: readonly number[],
  original: number,
) {
  if (
    options.some(
      (x) => x.outlook.stop !== "turn_complete" || !x.outlook.after.attack,
    )
  )
    return original;
  return options.reduce(
    (best, x, i) =>
      values[i] === values[original] && compareTurnEnds(x, options[best]!) > 0
        ? i
        : best,
    original,
  );
}
