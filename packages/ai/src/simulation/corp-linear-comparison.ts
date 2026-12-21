import type { CorpStrategicInput } from "../plans/corp-strategy-choice";

type Offer = Pick<
  CorpStrategicInput["alternatives"][number],
  "role" | "provider" | "outlook"
>;
type EndOffer = Pick<Offer, "role" | "provider"> & {
  outlook?: Pick<
    NonNullable<Offer["outlook"]>,
    "before" | "after" | "stop" | "limited"
  >;
};
type Board = NonNullable<Offer["outlook"]>["after"];
type Measured = Board & {
  horizon: NonNullable<Board["horizon"]>;
  attack: NonNullable<Board["attack"]>;
};
const roles = new Set(["score", "remote", "defense", "economy"]);
const schema = "corp-linear-endings-v1";

function measured(b: Board): b is Measured {
  return (
    !!b.horizon &&
    b.futureBudget &&
    !!b.attack &&
    b.window === "measured" &&
    b.free >= 0
  );
}

// At most one ordinary project. A winning window replaces both ordinary
// bonuses. Use the earlier winning window before considering a later one.
type LinearBoard = Pick<
  Measured,
  | "points"
  | "runnerPoints"
  | "free"
  | "clicks"
  | "overload"
  | "nextTurn"
  | "secondTurn"
  | "horizon"
> & {
  attack: Pick<Measured["attack"], "rez" | "maximum" | "exposure" | "terminal">;
};

function opportunity(b: LinearBoard, target: number) {
  const { draws, nextPoints, secondPoints } = b.horizon;
  const needed = target - b.points;
  const next = draws >= 1 && b.nextTurn > 0;
  const second = draws >= 2 && b.secondTurn > 0;
  const urgency = draws <= 2;
  const factor = b.attack.terminal ? 0.25 : 1;
  if (next && nextPoints >= needed)
    return {
      kind: "win_next" as const,
      timing: (urgency ? 94 : 52) * factor,
      potential: 0,
    };
  if (second && secondPoints >= needed)
    return {
      kind: "win_second" as const,
      timing: (urgency ? 48 : 24) * factor,
      potential: 0,
    };
  if (next) return ordinary("next", nextPoints);
  if (second) return ordinary("second", secondPoints);
  return { kind: "none" as const, timing: 0, potential: 0 };
}

function liquidity(funds: number) {
  return Math.min(2, Math.max(0, funds)) - 6 * Math.max(0, -funds);
}

export function linearResources(
  funds: number,
  clicks: number,
  overload: number,
) {
  return {
    liquidity: liquidity(funds),
    clicks: clicks * 3,
    overload: -overload * 5,
  };
}

// Price the single additional credit against ONE stated target at a time.
// The sensitivity thresholds are costs, not estimates of a future card.
export function marginalCredit(cash: number, target: number) {
  if (
    !Number.isSafeInteger(cash) ||
    !Number.isSafeInteger(cash + 1) ||
    cash < 0 ||
    !Number.isSafeInteger(target) ||
    target < 0
  )
    throw Error("corp_linear:invalid_credit_target");
  const buffer = cash - target;
  return {
    target,
    buffer,
    gain: liquidity(buffer + 1) - liquidity(buffer),
    firstPositiveExtraCost: Math.max(0, buffer - 1),
    exactClosureExtraCost: buffer + 1 >= 0 ? buffer + 1 : null,
  };
}

export function linearExposurePrice(pointsNeededByRunner: number) {
  return pointsNeededByRunner <= 2 ? 22 : 13;
}

export function linearPositionValue(
  b: LinearBoard,
  target: number,
  extra: number,
) {
  if (
    ![
      b.points,
      b.runnerPoints,
      b.free,
      b.clicks,
      b.overload,
      b.nextTurn,
      b.secondTurn,
      b.horizon.draws,
      b.horizon.nextPoints,
      b.horizon.secondPoints,
      b.attack.rez,
      b.attack.maximum,
    ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    !Number.isFinite(b.attack.exposure) ||
    b.attack.exposure < 0 ||
    typeof b.attack.terminal !== "boolean"
  )
    throw Error("corp_linear:invalid_metric");
  const { kind, timing, potential } = opportunity(b, target);
  // Free already includes the common rez quote. Change only a distinct
  // liquidity goal here, never the reachability of the recorded project.
  const funds = b.free - extra;
  const components = {
    scored: b.points * 100 - b.runnerPoints * 110,
    timing,
    potential,
    exposure: -linearExposurePrice(target - b.runnerPoints) * b.attack.exposure,
    threat: b.attack.terminal ? -238 : 0,
    ...linearResources(funds, b.clicks, b.overload),
  };
  if (!Object.values(components).every(Number.isFinite))
    throw Error("corp_linear:invalid_metric");
  return { kind, components };
}

function ordinary(kind: "next" | "second", points: number) {
  return kind === "next"
    ? { kind, timing: 14, potential: 3 * points }
    : { kind, timing: 6, potential: points };
}

// Access is conditional on an attack against this fort. The discount is
// a sensitivity parameter, never an estimate of Runner behavior.
export function priceDevelopment(
  kind: "next" | "second",
  bonus: { timing: number; potential: number },
  access: number,
  discount: number,
) {
  if (![access, discount].every((n) => Number.isFinite(n) && n >= 0 && n <= 1))
    throw Error("corp_linear:invalid_development");
  const factor = 1 - discount * access;
  const timing = bonus.timing * factor;
  const potential = bonus.potential * factor;
  return {
    timing,
    potential,
    development: {
      kind,
      access,
      base: bonus.timing + bonus.potential,
      credited: timing + potential,
    },
  };
}

function endValue(
  b: Measured,
  target: number,
  extra: number,
  discount?: number,
) {
  const { kind, components } = linearPositionValue(b, target, extra);
  if (
    discount === undefined ||
    kind === "none" ||
    kind === "win_next" ||
    kind === "win_second"
  )
    return { kind, components };
  const projects = b.horizon.projects;
  if (!projects || projects.length !== b.nextTurn + b.secondTurn) return null;
  let best: ReturnType<typeof priceDevelopment> | undefined;
  for (const p of projects) {
    if (p.access === null || p.points === null) return null;
    const value = priceDevelopment(
      p.kind,
      ordinary(p.kind, p.points),
      p.access,
      discount,
    );
    // Equal credit for two agendas must not make the reported access
    // depend on the order in which the forts were built.
    const d = value.development,
      prior = best?.development;
    if (
      !prior ||
      d.credited > prior.credited ||
      (d.credited === prior.credited &&
        (d.access < prior.access ||
          (d.access === prior.access && d.base > prior.base)))
    )
      best = value;
  }
  if (!best) return null;
  const { timing, potential, development } = best;
  return {
    kind: development.kind,
    components: { ...components, timing, potential },
    development,
  };
}

// Comparison of fixed endpoints. No access to the chosen command,
// actual future, hidden cards or evaluator. Every role in a group must be
// covered. A missing common origin permits end levels only, never a delta.
export function compareLinearEndings(
  target: number,
  offers: readonly EndOffer[],
  extra: number,
  discount?: number,
) {
  if (
    !Number.isSafeInteger(target) ||
    target <= 0 ||
    !Number.isSafeInteger(extra) ||
    extra < 0 ||
    (discount !== undefined &&
      (!Number.isFinite(discount) || discount < 0 || discount > 1))
  )
    throw Error("corp_linear:invalid_context");

  const open = (
    reason:
      | "single"
      | "outside_scope"
      | "missing_outlook"
      | "limited"
      | "terminal"
      | "incomplete"
      | "unknown_protection"
      | "missing_horizon",
  ) => ({ schema, reason, extra, rows: null }) as const;
  if (offers.length < 2) return open("single");
  if (offers.some((o) => !roles.has(o.role) || !roles.has(o.provider)))
    return open("outside_scope");

  const before = offers[0]!.outlook?.before;
  if (!before) return open("missing_outlook");
  const ends: Measured[] = [];
  for (const offer of offers) {
    const o = offer.outlook;
    if (!o) return open("missing_outlook");
    if (
      o.before !== before &&
      JSON.stringify(o.before) !== JSON.stringify(before)
    )
      throw Error("corp_linear:mixed_origins");
    if (o.limited) return open("limited");
    const b = o.after;
    if (
      o.stop === "game_over" ||
      b.points >= target ||
      b.runnerPoints >= target
    )
      return open("terminal");
    if (
      o.stop !== "turn_complete" ||
      !b.attack ||
      b.window !== "measured" ||
      b.free < 0
    )
      return open("incomplete");
    if (!measured(b) || !b.horizon.draws) return open("missing_horizon");
    ends.push(b);
  }
  const origin =
    measured(before) && before.horizon.draws > 0
      ? endValue(before, target, extra, discount)
      : undefined;
  if (origin === null) return open("unknown_protection");
  const rows = [];
  for (const [index, end] of ends.entries()) {
    const value = endValue(end, target, extra, discount);
    if (!value) return open("unknown_protection");
    const { components } = value;
    if (origin)
      for (const key of Object.keys(components) as (keyof typeof components)[])
        components[key] -= origin.components[key];
    const total = Object.values(components).reduce((a, b) => a + b, 0);
    rows.push({ index, ...value, total });
  }
  const maximum = Math.max(...rows.map((row) => row.total));
  const leaders = rows
    .filter((row) => maximum - row.total <= 1e-9)
    .map((row) => row.index);
  return {
    schema,
    reason: null,
    extra,
    origin: origin ?? null,
    rows,
    leaders,
  } as const;
}

// A diagnostic slice of the existing measured comparison. Preserve the
// original offer indices. An unknown action has neither a score nor a rank.
export function compareKnownLinearEndings(
  target: number,
  offers: readonly EndOffer[],
  measured: readonly number[],
) {
  const subset = measured.map((index, i) => {
    const o = offers[index];
    if (!o || !Number.isInteger(index) || (i > 0 && measured[i - 1]! >= index))
      throw Error("corp_linear:invalid_subset");
    return o;
  });
  if (
    subset.length < 2 ||
    subset.length >= offers.length ||
    offers.some(
      (o, i) =>
        !o.outlook ||
        o.outlook.limited ||
        o.outlook.stop === "game_over" ||
        measured.includes(i) !==
          (o.outlook.stop === "turn_complete" && !!o.outlook.after.attack),
    )
  )
    throw Error("corp_linear:inconsistent_subset");
  const x = compareLinearEndings(target, subset, 0);
  if (!x.rows) return x;
  return {
    ...x,
    rows: x.rows.map((r) => ({ ...r, index: measured[r.index]! })),
    leaders: x.leaders.map((i) => measured[i]!),
  };
}

export function inspectLinearEndings(input: CorpStrategicInput) {
  if (!input.portfolio) return null;
  const { pointsToWin, intent } = input.context;
  const required =
    intent.reserve.kind === "credits" ? intent.reserve.required : 0;
  const basic = compareLinearEndings(pointsToWin, input.alternatives, 0);
  // The intent does not prove independence from the priced ICE. Show the
  // two assumptions separately, without treating either one as a decision.
  const separate =
    basic.rows && required !== 0
      ? compareLinearEndings(pointsToWin, input.alternatives, required)
      : null;
  return { basic, separate };
}
