import { linearResources } from "./corp-linear-comparison";

// The two alternatives use the same ICE and later payload. Deferring
// construction earns one credit now and consumes a future install click.
// Only an earlier milestone can be worth the price of that one click.
export type FortUse =
  | { kind: "agenda"; advance: number; afterScore: number; delay: boolean }
  | { kind: "income"; cost: number; payout: number };

export function fortTiming(
  use: FortUse,
  funds: number,
  turns: readonly number[],
  draws: number,
) {
  function milestone(build: 0 | 1) {
    const cash = funds + build;
    const cost =
      use.kind === "agenda" ? use.advance + use.afterScore : use.cost;
    const effort =
      build +
      1 +
      (use.kind === "agenda" ? use.advance : 0) +
      Math.max(0, cost - cash);
    if (!draws) return null;
    const first = turns[0]!;
    if (use.kind === "income") {
      // Only a net positive first payment within this horizon. No
      // speculative later instalments, sale, or overlapping agenda.
      return draws >= 2 && effort <= first && use.payout > cost ? 2 : null;
    }
    if (!use.delay && effort <= first) return 1;
    if (use.delay && first < build + 1) return null;
    return draws >= 2 && effort <= first + turns[1]! ? 2 : null;
  }
  const prepared = milestone(0);
  const deferred = milestone(1);
  return {
    kind: use.kind,
    prepared,
    deferred,
    earlier: prepared !== null && (deferred === null || prepared < deferred),
  };
}

// The response before the transfer can cost one or both central rezzes.
// The site uses the same physical ICE before and after the transfer. Losing
// the agenda beforehand rules out the corresponding scoring continuation.
export function preparedAgendaDeadlines(facts: {
  advance: number;
  afterScore: number;
  delay: boolean;
  turns: readonly number[];
  draws: number;
  cash: number;
  hqSafe: boolean;
  rdSafe: boolean;
  hqRez: number;
  rdRez: number;
  siteRez: number;
  jointRez: number;
}) {
  const {
    advance,
    afterScore,
    delay,
    turns,
    draws,
    cash,
    siteRez,
    jointRez,
    hqSafe,
    rdSafe,
  } = facts;
  const use = { kind: "agenda" as const, advance, afterScore, delay };
  const timing = (bill: number) =>
    fortTiming(use, cash - bill, turns, draws).prepared;
  // Give the deferred build all the money it needs. Only a genuinely
  // saved construction click can improve this optimistic lower bound.
  return {
    deferred: fortTiming(use, advance + afterScore, turns, draws).deferred,
    unopposed: timing(0),
    siteOnly: timing(siteRez),
    hqAndSite: hqSafe ? timing(facts.hqRez + siteRez) : null,
    rdAndSite: rdSafe ? timing(facts.rdRez + siteRez) : null,
    defended: hqSafe && rdSafe ? timing(jointRez) : null,
    margin: cash - jointRez - advance - afterScore,
  };
}

export type ReserveDemand =
  | "central"
  | "next_agenda"
  | "second_agenda"
  | "covered";

/** Two distinct draws both hit an agenda. Independent of unknown replacement
 * ICE stock, when there is no held replacement. */
export function missingSecondAgendaReserve(cards: number, agendas: number) {
  if (
    ![cards, agendas].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    agendas > cards
  )
    throw Error("corp_fort:inventory");
  return cards < 2 ? null : (agendas * (agendas - 1)) / (cards * (cards - 1));
}

// The draws that bring another agenda cannot also be replacement ICE.
// Count the joint event without replacement, not a product of marginals.
export function missingReserve(
  demand: ReserveDemand,
  cards: number,
  agendas: number,
  spares: number,
  inHand: number,
) {
  if (
    ![cards, agendas, spares, inHand].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    agendas + spares > cards
  )
    throw Error("corp_fort:inventory");
  if (demand === "covered" || inHand) return 0;
  if (cards < 2) return null;
  const misses = cards - spares;
  const other = misses - agendas;
  const pairs = cards * (cards - 1);
  if (demand === "second_agenda")
    return missingSecondAgendaReserve(cards, agendas);
  if (demand === "next_agenda")
    return (misses * (misses - 1) - other * (other - 1)) / pairs;
  return (misses * (misses - 1)) / pairs;
}

export function priceFort(
  earlier: number,
  missing: number,
  before: number,
  after: number,
) {
  if (
    ![earlier, missing].every((p) => Number.isFinite(p) && p >= 0 && p <= 1) ||
    ![before, after].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    after > before
  )
    throw Error("corp_fort:price");
  const click = linearResources(0, 1, 0).clicks;
  const tempo = click * earlier;
  const scarcity = click * missing;
  const liquidity =
    linearResources(after, 0, 0).liquidity -
    linearResources(before, 0, 0).liquidity;
  return { tempo, scarcity, liquidity, total: tempo - scarcity + liquidity };
}

// A speculative use can be declined. The alternative keeps the uncommitted
// credits, but cannot undo the ICE installation or give its card back.
export function fortUseValue(
  earlier: number,
  free: number,
  funds: number,
  optional: boolean,
  protectedValue = 0,
) {
  const price = priceFort(earlier, 0, free, funds);
  const tempo = Math.max(price.tempo, protectedValue);
  const liquidity = price.liquidity;
  const total = tempo + liquidity;
  const use = !optional || total > 0;
  return {
    earlier,
    ...(protectedValue ? { protectedValue } : {}),
    reserveImpact: liquidity,
    use,
    tempo: use ? tempo : 0,
    liquidity: use ? liquidity : 0,
    value: use ? total : 0,
  };
}

type Opportunity = ReturnType<typeof fortUseValue>;

export function fortChange(
  before: Opportunity | undefined,
  after: Opportunity | undefined,
  missing: number,
) {
  const tempo = (after?.tempo ?? 0) - (before?.tempo ?? 0);
  const liquidity = (after?.liquidity ?? 0) - (before?.liquidity ?? 0);
  const scarcity = linearResources(0, 1, 0).clicks * missing;
  return {
    previous: before?.use ? before.earlier : 0,
    tempo,
    liquidity,
    scarcity,
    total: tempo + liquidity - scarcity,
  };
}
