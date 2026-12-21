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

export type ReserveDemand =
  | "central"
  | "next_agenda"
  | "second_agenda"
  | "covered";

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
  if (demand === "second_agenda") return (agendas * (agendas - 1)) / pairs;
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
