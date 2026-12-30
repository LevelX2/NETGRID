import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import {
  accessBound,
  fundingClicks,
  type ScoreSchedule,
} from "./corp-score-schedule";

type Offer = Pick<
  CorpStrategicInput["alternatives"][number],
  "role" | "provider" | "outlook" | "rootActivation"
>;
type EndOffer = Pick<Offer, "role" | "provider" | "rootActivation"> & {
  outlook?: Pick<
    NonNullable<Offer["outlook"]>,
    "before" | "after" | "stop" | "limited"
  > & { steps?: NonNullable<Offer["outlook"]>["steps"] };
};
type Board = NonNullable<Offer["outlook"]>["after"];
type Measured = Board & {
  horizon: NonNullable<Board["horizon"]>;
  attack: NonNullable<Board["attack"]>;
};
// The action executor makes no claims. Only the common, measured
// board delta below may supply its value.
const roles = new Set(["score", "remote", "defense", "economy", "action"]);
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

export function winTiming(next: boolean, draws: number, terminal: boolean) {
  const urgent = draws <= 2;
  const prize = next ? (urgent ? 94 : 52) : urgent ? 48 : 24;
  return prize * (terminal ? 0.25 : 1);
}

function opportunity(b: LinearBoard, target: number) {
  const { draws, nextPoints, secondPoints } = b.horizon;
  const needed = target - b.points;
  const next = draws >= 1 && b.nextTurn > 0;
  const second = draws >= 2 && b.secondTurn > 0;
  if (next && nextPoints >= needed)
    return {
      kind: "win_next" as const,
      timing: winTiming(true, draws, b.attack.terminal),
      potential: 0,
    };
  if (second && secondPoints >= needed)
    return {
      kind: "win_second" as const,
      timing: winTiming(false, draws, b.attack.terminal),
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

export const terminalThreatCost = 238;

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
    threat: b.attack.terminal ? -terminalThreatCost : 0,
    ...linearResources(funds, b.clicks, b.overload),
  };
  if (!Object.values(components).every(Number.isFinite))
    throw Error("corp_linear:invalid_metric");
  return { kind, components };
}

export function ordinary(kind: "next" | "second", points: number) {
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

type ScheduleLookup = (key: object, rez: number) => ScoreSchedule[] | null;

type EndPrice = ReturnType<typeof linearPositionValue> & {
  schedule?: ScoreSchedule;
  development?: ReturnType<typeof priceDevelopment>["development"];
};

// Pick one project, never a sum of competing uses of a credit or a turn.
// For a winning window keep the existing urgency/terminal weights. Its
// bonus, like any other delayed score, still depends on access to this site.
export function priceScheduledScore(
  plan: ScoreSchedule,
  needed: number,
  terminal: boolean,
  discount: number,
): Pick<EndPrice, "kind" | "development"> & {
  timing: number;
  potential: number;
  schedule: ScoreSchedule;
} {
  if (plan.kind === "none")
    return { kind: "none" as const, timing: 0, potential: 0, schedule: plan };
  const win = plan.points >= needed;
  const bonus = win
    ? {
        timing: winTiming(plan.kind === "next", plan.draws, terminal),
        potential: 0,
      }
    : ordinary(plan.kind, plan.points);
  const kind = win
    ? plan.kind === "next"
      ? ("win_next" as const)
      : ("win_second" as const)
    : plan.kind;
  return {
    kind,
    schedule: plan,
    ...priceDevelopment(plan.kind, bonus, accessBound(plan), discount),
  };
}

export function bestScore(
  plans: ScoreSchedule[],
  needed: number,
  terminal: boolean,
  discount: number,
) {
  const values = plans.map((p) =>
    priceScheduledScore(p, needed, terminal, discount),
  );
  // Stable receipts for equally priced alternatives, independent of server order.
  return values.sort(
    (a, b) =>
      b.timing + b.potential - (a.timing + a.potential) ||
      accessBound(a.schedule) - accessBound(b.schedule) ||
      a.schedule.effort - b.schedule.effort ||
      b.schedule.points - a.schedule.points ||
      a.schedule.access - b.schedule.access ||
      a.schedule.advance - b.schedule.advance ||
      a.schedule.floor - b.schedule.floor,
  )[0];
}

function endValue(
  b: Measured,
  target: number,
  extra: number,
  discount?: number,
  lookup?: ScheduleLookup,
): EndPrice | null {
  const { kind, components } = linearPositionValue(b, target, extra);
  if (lookup && b.agendas) {
    if (discount === undefined) throw Error("corp_linear:missing_discount");
    const plans = lookup(b, b.attack.rez);
    if (
      !plans ||
      plans.length !== b.agendas ||
      plans.some((p) => p.free !== b.free)
    )
      return null;
    const best = bestScore(
      plans,
      target - b.points,
      b.attack.terminal,
      discount,
    );
    if (!best) return null;
    const { timing, potential, ...result } = best;
    return { ...result, components: { ...components, timing, potential } };
  }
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

// A retained card earns at most an ordinary opportunity. The Corp still
// has to install it. This is a relative estimate for a demonstrated standard
// install, not a future LegalAction or a winning route.
export function priceHeldAgenda(
  facts: {
    cards: number;
    accesses: number;
    reach: number;
    points: number;
    advance: number;
    delay: boolean;
    draws: number;
    turns: readonly number[];
    balance: number;
    gainDebt?: number;
  },
  discount: number,
  budget: "reserved" | "future_clicks",
) {
  const { cards, accesses, reach, points, advance, draws, turns, balance } =
    facts;
  if (
    !Number.isSafeInteger(cards) ||
    cards < 1 ||
    !Number.isSafeInteger(balance) ||
    turns.length !== 2 ||
    points <= 0 ||
    typeof facts.delay !== "boolean" ||
    ![accesses, points, advance, draws, ...turns].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    ![reach, discount].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
  )
    throw Error("corp_linear:invalid_hold");
  const sampled = Math.min(cards, accesses);
  const access = reach * (sampled / cards);
  const install = 1;
  const gainDebt = facts.gainDebt ?? 0;
  const funding = fundingClicks(Math.max(0, -balance), gainDebt);
  const required = advance + install + funding;
  function horizon(shortfall: number) {
    if ((budget === "reserved" && shortfall > 0) || !draws) return "none";
    const effort = advance + install + shortfall;
    if (!facts.delay && effort <= turns[0]!) return "next";
    if (facts.delay && turns[0]! < install) return "none";
    return draws >= 2 && effort <= turns[0]! + turns[1]! ? "second" : "none";
  }
  const window = horizon(funding);
  // A diagnostic at a fixed defense bill. The extra credit is not awarded.
  const oneMoreCreditWindow = horizon(
    fundingClicks(Math.max(0, -balance - 1), gainDebt),
  );
  const receipt = {
    cards,
    sampled,
    reach,
    access,
    points,
    advance,
    install,
    ...(gainDebt ? { gainDebt } : {}),
    funding,
    required,
    scoreBlockedOnInstallTurn: facts.delay,
    nextClicks: turns[0]!,
    secondClicks: turns[1]!,
    draws,
    window,
    oneMoreCreditWindow,
    balance,
    budget,
  } as const;
  if (window === "none")
    return {
      timing: 0,
      potential: 0,
      hold: { ...receipt, base: 0, installCost: 0, credited: 0 },
    };
  const bonus = ordinary(window, points);
  const installCost = linearResources(0, install, 0).clicks;
  const priced = priceDevelopment(
    window,
    { ...bonus, timing: bonus.timing - installCost },
    access,
    discount,
  );
  return {
    timing: priced.timing,
    potential: priced.potential,
    hold: {
      ...receipt,
      base: bonus.timing + bonus.potential,
      installCost,
      credited: priced.development.credited,
    },
  };
}

type Held = ReturnType<typeof priceHeldAgenda>;
type HeldValue = NonNullable<ReturnType<typeof endValue>> & {
  hold?: Held["hold"] & { counted: boolean };
};
function withHold(
  value: ReturnType<typeof endValue>,
  held: Held | undefined,
): HeldValue | null {
  if (!value || !held) return value;
  const { kind, components } = value;
  const best =
    kind !== "win_next" &&
    kind !== "win_second" &&
    held.hold.credited > components.timing + components.potential;
  const hold = { ...held.hold, counted: best };
  if (!best) return { ...value, hold };
  return {
    kind: held.hold.window,
    // The HQ card receives the only progress credit. The installed
    // project's own funding and access evidence is still needed.
    ...(value.schedule ? { schedule: value.schedule } : {}),
    components: {
      ...components,
      timing: held.timing,
      potential: held.potential,
    },
    hold,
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
  holds?: ReadonlyMap<object, Held>,
  lookup?: ScheduleLookup,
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
  // A measured installation counts its board effects even when a
  // separate future activation has no price.
  const covered = (o: EndOffer) =>
    (roles.has(o.role) && roles.has(o.provider)) ||
    (o.role === "hand" &&
      o.provider === "hand" &&
      (o.rootActivation === "included" || o.outlook?.steps?.[0]?.inactiveRoot));
  if (!offers.every(covered)) return open("outside_scope");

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
      ? withHold(
          endValue(before, target, extra, discount, lookup),
          holds?.get(before),
        )
      : undefined;
  if (origin === null) return open("unknown_protection");
  const rows = [];
  for (const [index, end] of ends.entries()) {
    const value = withHold(
      endValue(end, target, extra, discount, lookup),
      holds?.get(end),
    );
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
