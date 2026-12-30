import type { CorpPositionOutlook } from "./corp-position-search";
import type { CorpStrategicOffer, Frozen } from "./corp-strategic-offers";

// Only separate equal primary values with complete, comparable consequences.
// Surplus is a separate consideration in Maestro’s free comparison only.
type Entry = {
  outlook: Frozen<CorpPositionOutlook>;
  cover?: ReturnType<typeof centralCover>;
};
export function centralCover(o: Frozen<CorpStrategicOffer>) {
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
const criteria = [
  "point_margin",
  "terminal_risk",
  "maximum_risk",
  "exposure",
  "next_turn",
  "reserve_gap",
  "overload",
];
export function compareTurnEnds(
  left: Entry,
  right: Entry,
  record?: (criterion: string, delta: number) => void,
) {
  function measures(o: Entry["outlook"]) {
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
    if (delta) {
      record?.(criteria[i]!, delta);
      return delta;
    }
  }
  const x = left.cover,
    y = right.cover;
  if (x && y && x.central === y.central) {
    const delta = y.access - x.access || y.cost - x.cost;
    record?.(
      x.access !== y.access ? "central_access" : delta ? "cover_cost" : "equal",
      delta,
    );
    return delta;
  }
  record?.("equal", 0);
  return 0;
}

// A paid layer has no immediate defensive premium if it leaves every
// access, scoring window and loss bound unchanged. Use the joint reserve
// already computed by the Engine, never an isolated rez estimate.
export function freesCredits(next: Entry["outlook"], current: Entry["outlook"]) {
  const a = next.after, b = current.after;
  return next.stop === "turn_complete" && current.stop === "turn_complete" &&
    !!a.attack && !!b.attack &&
    a.free > b.free && a.free >= 0 &&
    a.attack.rd === b.attack.rd && a.attack.hq === b.attack.hq &&
    a.attack.remote === b.attack.remote &&
    a.nextTurn === b.nextTurn && a.secondTurn === b.secondTurn &&
    compareTurnEnds({ outlook: next }, { outlook: current }) === 0;
}

export function preferEqualTurn(
  options: readonly Entry[],
  values: readonly number[],
  original: number,
  ties?: NonNullable<
    import("./corp-decision-observation").CorpDecisionObservation["scoring"]
  >["ties"],
) {
  if (
    options.some(
      (x) => x.outlook.stop !== "turn_complete" || !x.outlook.after.attack,
    )
  )
    return original;
  return options.reduce((best, x, i) => {
    if (values[i] !== values[original] || i === best) return best;
    const delta = compareTurnEnds(
      x,
      options[best]!,
      ties
        ? (criterion, delta) =>
            ties.push({ incumbent: best, challenger: i, criterion, delta })
        : undefined,
    );
    return delta > 0 ? i : best;
  }, original);
}
