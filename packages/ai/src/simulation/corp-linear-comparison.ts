import { ambushPriceBoundary } from "../plans/corp-strategic-offers";
import type { ScoreOperation } from "../corp/score/score-placement";
import { scoreFundingWindow } from "../corp/score/score-funding-windows";
import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import {
  accessBound,
  type ScoreSchedule,
} from "./corp-score-schedule";

type Offer = Pick<
  CorpStrategicInput["alternatives"][number],
  | "role"
  | "provider"
  | "outlook"
  | "rootActivation"
  | "economyEffect"
  | "punishment"
  | "virusPressure"
>;
type EndOffer = Pick<
  Offer,
  | "role"
  | "provider"
  | "rootActivation"
  | "economyEffect"
  | "punishment"
  | "virusPressure"
> & {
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

export function winTiming(next: boolean, draws: number, terminal: boolean, softened = false) {
  const urgent = draws <= 2;
  const prize = next ? (urgent ? 94 : 52) : urgent ? 48 : 24;
  return prize * (terminal ? (softened ? 0.75 : 0.25) : 1);
}

function opportunity(b: LinearBoard, target: number, softened: boolean) {
  const { draws, nextPoints, secondPoints } = b.horizon;
  const needed = target - b.points;
  const next = draws >= 1 && b.nextTurn > 0;
  const second = draws >= 2 && b.secondTurn > 0;
  if (next && nextPoints >= needed)
    return {
      kind: "win_next" as const,
      timing: winTiming(true, draws, b.attack.terminal, softened),
      potential: 0,
    };
  if (second && secondPoints >= needed)
    return {
      kind: "win_second" as const,
      timing: winTiming(false, draws, b.attack.terminal, softened),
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

// Only a possible loss below the remaining point threshold is softened.
// Keep the full price when the exposure itself reaches that threshold.
export function softThreatEligible(exposure: number, needed: number) {
  return exposure < needed;
}

const ordinaryPointRisk = 13;
export function linearExposurePrice(pointsNeededByRunner: number) {
  return pointsNeededByRunner <= 2 ? 22 : ordinaryPointRisk;
}

// Price one protected scoring opportunity, in the same units as exposure.
// A transfer from HQ ties up the installation click and requires the card
// to survive the intervening access. No value for an unproved deadline.
export function protectedTransferValue(
  points: number,
  runnerNeeds: number,
  hqAccess: number,
  laterAccess: number,
  effort: number,
) {
  const avoided = linearExposurePrice(runnerNeeds) * points *
    (1 - hqAccess) * (1 - laterAccess);
  // Two Corp turns until scoring. Never pay more for waiting than the
  // same protected project already installed with a turn left to score.
  const next = ordinary("next", points);
  const clicks = linearResources(0, effort, 0).clicks;
  return Math.max(0, Math.min(next.timing + next.potential,
    avoided / 2) - clicks);
}

export function linearPositionValue(
  b: LinearBoard,
  target: number,
  extra: number,
  softened = false,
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
  const { kind, timing, potential } = opportunity(b, target, softened);
  // Free already includes the common rez quote. Change only a distinct
  // liquidity goal here, never the reachability of the recorded project.
  const funds = b.free - extra;
  const components = {
    scored: b.points * 100 - b.runnerPoints * 110,
    timing,
    potential,
    exposure: -linearExposurePrice(target - b.runnerPoints) * b.attack.exposure,
    threat: b.attack.terminal ? -(softened ? 50 : terminalThreatCost) : 0,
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
  demand?: { target: number; free: number; shortfall: number; price: number };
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
  softened = false,
): Pick<EndPrice, "kind" | "development"> & {
  timing: number;
  potential: number;
  schedule: ScoreSchedule;
} {
  const click = linearResources(0, 1, 0).clicks;
  if (plan.kind === "none")
    return {
      kind: "none" as const,
      timing: plan.cover?.kind === "open" ? -click : 0,
      potential: 0,
      schedule: plan,
    };
  const win = plan.points >= needed;
  const bonus = win
    ? {
        timing: winTiming(plan.kind === "next", plan.draws, terminal, softened),
        potential: 0,
      }
    : ordinary(plan.kind, plan.points);
  // Pay for one defended project only. With another agenda waiting for
  // capacity, compare conversion at the ordinary point-risk rate less
  // outstanding click costs. Do not stack this with the progress price.
  if (plan.progress && !terminal && accessBound(plan) === 0) {
    // The deadline already prices an earlier score. A marker which only
    // moves a payment forward is not another click of utility. Price a
    // released action once if it enables a funded follow-up at this date.
    const capacity = plan.turns.reduce((sum, t) => sum + t.budget, 0);
    const slack = capacity - plan.effort;
    const enabled =
      plan.opportunity?.rdFollowUp?.status === "funded" &&
      slack > 0 &&
      plan.progress.counters >= slack;
    const committed = click * (1 + Number(enabled));
    const conversion = plan.progress.remainingInHq
      ? ordinaryPointRisk * plan.points - click * plan.effort
      : 0;
    const ordinaryValue = ordinary(plan.kind, plan.points);
    const protectedValue =
      ordinaryValue.timing +
      Math.max(ordinaryValue.potential + committed, conversion);
    bonus.potential += Math.max(
      0,
      protectedValue - bonus.timing - bonus.potential,
    );
  }
  const kind = win
    ? plan.kind === "next"
      ? ("win_next" as const)
      : ("win_second" as const)
    : plan.kind;
  const cover = plan.cover;
  // Price the installation once, on the line that spends it. A runner
  // who can already pay keeps the initiative. Only the fraction of the
  // visible budget actually consumed can support a timing advantage.
  if (!win && plan.kind === "next" &&
      (cover?.kind === "open" || (cover?.kind === "reachable" &&
        !cover.consumesBreaker && !cover.actionsLost && cover.cashSpent !== undefined))) {
    const pressure = cover.kind === "reachable" && cover.available
      ? Math.min(1, cover.cashSpent / cover.available) : 0;
    const investment = plan.newInstallation ? click : 0;
    bonus.timing = pressure * bonus.timing * (1 - discount) - (1 - pressure) * investment;
    bonus.potential *= pressure * (1 - discount);
    return { kind, schedule: plan, ...priceDevelopment(plan.kind, bonus, 1, 0) };
  }
  if (cover?.kind === "open" || cover?.kind === "alternative" ||
      (cover?.kind === "reachable" && plan.kind === "second")) {
    // At full direct exposure no delayed development is secured. Two
    // turns without even a contingent stop also put the installation
    // action itself at risk. The agenda points are already priced above.
    bonus.timing = cover.kind === "open" && plan.kind === "second" ? -click : 0;
    bonus.potential = 0;
    return { kind, schedule: plan, ...priceDevelopment(plan.kind, bonus, 1, 0) };
  }
  if (cover?.kind === "single" || cover?.kind === "backup" || cover?.kind === "unknown") {
    // At most the installation click is at stake. Partial credit when
    // the local response preserves the date but a central rez could
    // delay it, or a single breaker family could answer both stops.
    let atRisk = click;
    if (cover.kind === "backup") {
      const cash = plan.free + plan.jointRez;
      const margin = plan.turns.at(-1)!.cash - plan.floor;
      const payable = plan.jointRez + margin;
      if (cover.local <= payable && cover.joint <= cash)
        atRisk = cover.joint <= payable && cover.distinctFamilies ? 0 : click * discount;
    }
    bonus.timing -= Math.min(bonus.timing, atRisk);
  }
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
  softened = false,
) {
  const values = plans.map((p) =>
    priceScheduledScore(p, needed, terminal, discount, softened),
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
  softenThreat = false,
): EndPrice | null {
  const softened = softenThreat && b.attack.terminal &&
    softThreatEligible(b.attack.exposure, target - b.runnerPoints);
  const { kind, components } = linearPositionValue(b, target, extra, softened);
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
      softened,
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
    operations?: readonly ScoreOperation[];
    runnerNeeds?: number;
  },
  discount: number,
  budget: "reserved" | "future_clicks",
  siteQuote?: () =>
    | { status: "unproved" }
    | { status: "protected"; extra: number },
) {
  const { cards, accesses, reach, points, advance, draws, turns } = facts;
  if (
    !Number.isSafeInteger(cards) ||
    cards < 1 ||
    !Number.isSafeInteger(facts.balance) ||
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

  const quote = (balance: number) =>
    scoreFundingWindow({
      ...(facts.operations ? { operations: facts.operations } : {}),
      advance,
      placement: facts.delay ? "from_hq_delayed" : "from_hq",
      balance,
      clicks: turns,
      draws,
      gainDebt,
    });
  const horizon = (plan: ReturnType<typeof quote>) =>
    budget === "reserved" && plan.funding ? ("none" as const) : plan.kind;
  const nominal = quote(facts.balance);
  const site = horizon(nominal) === "second" ? siteQuote?.() : undefined;
  const available =
    facts.balance - (site?.status === "protected" ? site.extra : 0);
  const plan = available === facts.balance ? nominal : quote(available);
  const balance = available + advance - (plan.acceleration?.credits ?? advance);
  const { funding, effort: required } = plan;
  const window = horizon(plan);
  // A diagnostic at a fixed defense bill. The extra credit is not awarded.
  const oneMoreCreditWindow = horizon(quote(available + 1));
  const receipt = {
    cards,
    sampled,
    reach,
    access,
    points,
    advance,
    install,
    ...(plan.acceleration ? { acceleration: plan.acceleration } : {}),
    ...(gainDebt ? { gainDebt } : {}),
    funding,
    required,
    ...(site ? { site } : {}),
    creditShortfall:
      budget === "reserved" && plan.creditShortfall !== null
        ? Math.max(0, -balance)
        : plan.creditShortfall,
    scoreBlockedOnInstallTurn: facts.delay,
    nextClicks: turns[0]!,
    secondClicks: turns[1]!,
    draws,
    window,
    oneMoreCreditWindow,
    balance,
    budget,
  } as const;
  if (window === "none" || site?.status === "unproved")
    return {
      timing: 0,
      potential: 0,
      hold: { ...receipt, base: 0, installCost: 0, credited: 0 },
    };
  const bonus = ordinary(window, points);
  const installCost = linearResources(0, install, 0).clicks;
  const protectedValue = site?.status === "protected" &&
    window === "second" && facts.runnerNeeds !== undefined
    ? protectedTransferValue(points, facts.runnerNeeds, access, 0, required)
    : 0;
  const priced = priceDevelopment(
    window,
    { ...bonus, timing: bonus.timing - installCost },
    access,
    discount,
  );
  const improvement = Math.max(0, protectedValue - priced.development.credited);
  return {
    timing: priced.timing,
    potential: priced.potential + improvement,
    hold: {
      ...receipt,
      base: bonus.timing + bonus.potential,
      installCost,
      ...(protectedValue ? { protectedValue } : {}),
      credited: priced.development.credited + improvement,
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

// The comparison prices at most one liquidity requirement. Each
// installed clock remains visible even when no unique project owns it.
function scoreCreditTarget(b: Measured) {
  const facts = b.horizon.scoring;
  if (facts?.status !== "known") return;
  if (b.agendas) {
    if (b.agendas !== 1) return;
    const missing = facts.installed[0]!.creditShortfall;
    if (missing === null || missing === 0) return;
    return b.free + missing;
  }
  let target: number | undefined;
  for (const plan of facts.held) {
    if (plan.status === "open") {
      if (plan.reason === "no_standard_install") continue;
      return;
    }
    // With no certified scoring action budget, cash alone cannot help.
    if (plan.creditShortfall === null) continue;
    const amount = (plan.acceleration?.credits ?? plan.advance) + plan.afterScore;
    if (target === undefined || amount < target) target = amount;
  }
  return target;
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
  demand = false,
  capLoss = false,
  softenThreat = false,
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
  const covered = (o: EndOffer) => {
    if (ambushPriceBoundary(o, true) || o.punishment?.affectsRunner)
      return false;
    return (
      (roles.has(o.role) && roles.has(o.provider)) ||
      (o.role === "purge" &&
        (o.provider === "purge" || o.provider === "economy") &&
        !!o.virusPressure?.responses.length &&
        o.outlook?.steps?.at(-1)?.virusPressure?.shortfall === 0) ||
      (o.role === "ambush" && o.provider === "economy") ||
      (o.role === "punish" &&
        o.provider === "economy" &&
        o.economyEffect?.kind === "receipt" &&
        o.economyEffect.timing === "immediate" &&
        o.punishment?.orders.some((order) => order.use === "funding") &&
        !!o.outlook?.steps?.length) ||
      (o.role === "hand" &&
        o.provider === "hand" &&
        (o.rootActivation === "included" ||
          o.outlook?.steps?.[0]?.inactiveRoot))
    );
  };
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
  function price(b: Measured) {
    const value = withHold(
      endValue(b, target, extra, discount, lookup, softenThreat),
      holds?.get(b),
    );
    // E[min(loss, need)] <= min(E[loss], need). Preserve the uncapped
    // measurements and the distinct threat of an immediate loss.
    if (value && capLoss && b.attack.terminal) {
      const need = target - b.runnerPoints;
      if (need > 0)
        value.components.exposure =
          -linearExposurePrice(need) * Math.min(need, b.attack.exposure);
    }
    // Do not reward funding an unsecured marker over a contingent stop.
    if (value && demand && !value.hold?.counted &&
        value.schedule?.cover?.kind !== "open" &&
        value.schedule?.cover?.kind !== "alternative") {
      const need = scoreCreditTarget(b);
      if (need !== undefined && need > 2) {
        // Below two the base buffer already prices liquidity. With no
        // certified route, price at most one future income click.
        const shortfall = Math.max(0, need - Math.max(2, b.free));
        const price = linearResources(0, Math.min(1, shortfall), 0).clicks;
        value.components.liquidity -= price;
        value.demand = { target: need, free: b.free, shortfall, price };
      }
    }
    return value;
  }
  const origin =
    measured(before) && before.horizon.draws > 0 ? price(before) : undefined;
  if (origin === null) return open("unknown_protection");
  const rows = [];
  for (const [index, end] of ends.entries()) {
    const value = price(end);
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
