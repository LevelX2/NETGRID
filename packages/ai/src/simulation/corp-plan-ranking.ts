import type { Components } from "./corp-draw-linear";
import type {
  priceDevelopment,
  priceHeldAgenda,
} from "./corp-linear-comparison";

export type Hold = ReturnType<typeof priceHeldAgenda>["hold"] & {
  counted: boolean;
};
export type Price = {
  index: number;
  components: Components;
  total: number;
  attack: { maximum: number; exposure: number; terminal: boolean };
  protected?: boolean;
  contested?: { next: boolean; funded: boolean; theftWins: boolean };
  hold?: Hold;
  development?: ReturnType<typeof priceDevelopment>["development"];
  endings?: {
    path: string[];
    total: number;
    hold?: Hold;
    development?: ReturnType<typeof priceDevelopment>["development"];
  }[];
};

// An exposed fort is still exposed. Compare its discounted progress with
// the extra cost already present in the two linear scores, without adding
// a second bonus for taking a risk.
function compareRisk(winner: Price, held: Price) {
  const { next, funded, theftWins } = winner.contested!;
  const before = held.attack,
    after = winner.attack;
  const gain =
    winner.components.timing +
    winner.components.potential -
    held.components.timing -
    held.components.potential;
  const cost = held.components.exposure - winner.components.exposure;
  const extra = after.exposure - before.exposure;
  function decision(reason: string, allowed = false) {
    return { against: held.index, reason, extra, gain, cost, allowed };
  }
  if (!held.hold) return decision("no_hold");
  if (theftWins) return decision("theft_wins");
  if (!funded) return decision("shortfall");
  if (!next) return decision("no_score_next");
  if (after.terminal && !before.terminal) return decision("new_terminal");
  if (after.maximum > before.maximum) return decision("higher_maximum");
  if (extra <= 0) return decision("no_extra_exposure", true);
  if (held.hold.window === "next") return decision("no_time_saved");
  if (gain <= cost + 1e-9) return decision("insufficient_progress");
  return decision("earlier_score", true);
}

// Only one strictly best executable slot may replace the incumbent.
export function rankCorpPlans(rows: Price[], reference: number) {
  const prior = rows.find((row) => row.index === reference);
  if (
    !prior ||
    rows.length < 2 ||
    rows.some(
      (r, i) =>
        !Number.isSafeInteger(r.index) ||
        r.index < 0 ||
        (i > 0 && r.index <= rows[i - 1]!.index) ||
        !Number.isFinite(r.total) ||
        !Number.isFinite(r.attack.exposure) ||
        !Number.isFinite(r.attack.maximum),
    )
  )
    throw Error("corp_competition:invalid_prices");
  const values = rows.map((r) => r.total);
  const best = Math.max(...values);
  const leaders = rows
    .filter((r) => best - r.total <= 1e-9)
    .map((r) => r.index);
  const winner = rows.find((row) => row.index === leaders[0])!;
  if (leaders.length !== 1) return { reason: "tie", rows, leaders };
  if (winner === prior) return { reason: "reference", rows, leaders };
  if (winner.protected === false) {
    if (!winner.contested) return { reason: "unfunded", rows, leaders };
    // An incumbent operation can be worse than a credit click. Require
    // the same guard against every equally best way of keeping the card.
    let risk = compareRisk(winner, prior);
    const holds = rows.filter((r) => r.hold);
    const bestHold = Math.max(...holds.map((r) => r.total));
    for (const held of holds) {
      if (!risk.allowed) break;
      if (bestHold - held.total <= 1e-9) risk = compareRisk(winner, held);
    }
    const reason = risk.allowed
      ? "change"
      : risk.reason === "shortfall"
        ? "unfunded"
        : "increased_risk";
    return { reason, risk, rows, leaders };
  }
  const before = prior.attack,
    after = winner.attack;
  const increased =
    after.maximum > before.maximum ||
    after.exposure > before.exposure ||
    (after.terminal && !before.terminal);
  return { reason: increased ? "increased_risk" : "change", rows, leaders };
}
