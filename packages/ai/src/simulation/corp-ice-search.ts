import { minimumCorpIceInstallCredits } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import type { Inventory } from "../corp/hand-management/stock-draw-terms";
import type { CorpPositionOutlook } from "../plans/corp-position-search";
import type { Frozen } from "../plans/corp-strategic-offers";
import { spareIce } from "./corp-ice-supply";
import { linearExposurePrice, linearResources } from "./corp-linear-comparison";

type Terms = {
  site: "hq" | "rd";
  stock: number;
  ice: number;
  agendas: number;
  points: number;
  target: number;
  access: number;
  hqAccess: number;
  hand: number;
  limit: number;
  installFloor: number;
  demand?: number;
  stops: readonly { copies: number; rez: number }[];
  anchor: number;
  value: number;
  free: number;
};

// Substitute one basic income click for the draw. Only a hit can replace
// the second click. Prices are estimates; no reduction of terminal danger
// or guarantee of a successful future installation follows from them.
export function priceIceSearch(t: Terms) {
  const missHand = t.hand + 1;
  const discards = Math.max(0, missHand - t.limit);
  const resources = (free: number, overflow: number) => {
    const value = linearResources(free, 0, overflow);
    if (t.demand !== undefined && t.demand > Math.max(2, free))
      value.liquidity -= linearResources(0, 1, 0).clicks;
    return value;
  };
  const miss = resources(t.free - 1, discards);
  const normal = resources(t.free, 0);
  const agendaCost =
    ((linearExposurePrice(t.target) * t.points) / t.stock) *
    Math.min(1, t.hqAccess / Math.max(1, Math.min(missHand, t.limit)));
  let affordable = 0,
    effective = 0,
    benefit = 0;
  for (const { copies, rez } of t.stops) {
    effective += copies;
    const free = t.free - 2 - t.installFloor - rez;
    if (free < 0) continue;
    affordable += copies;
    const hit = resources(free, 0);
    // At most one credible access saved. The rest of the Runner window
    // and the price of an immediate loss remain in the measured anchor.
    const delta =
      linearExposurePrice(t.target) * t.access +
      hit.liquidity -
      miss.liquidity +
      hit.overload -
      miss.overload;
    benefit += (copies / t.stock) * Math.max(0, delta);
  }
  const drawCost =
    normal.liquidity - miss.liquidity - miss.overload + agendaCost;
  return {
    effective,
    affordable,
    chance: affordable / t.stock,
    discards,
    agendaCost,
    drawCost,
    benefit,
    preservesReserve: t.free >= 1,
    ...(t.free >= 1 ? { value: t.value - drawCost + benefit } : {}),
  };
}

// A search can displace an already measured recommendation only if
// even the miss can fund that very line. Keep separately priced draws
// and actual scoring opportunities in their own comparison.
export function profitableIceSearch(
  quote: NonNullable<ReturnType<typeof reviewIceSearch>>,
  leaders: readonly number[],
  rows: readonly {
    index: number;
    total: number;
    attack: { terminal: boolean };
    schedule?: { kind: string };
  }[],
) {
  const { terms, estimate } = quote;
  return (
    leaders.length === 1 &&
    leaders[0] === terms.anchor &&
    estimate.value !== undefined &&
    estimate.discards === 0 &&
    estimate.benefit > 0 &&
    (terms.hqAccess === 0 || !terms.agendas) &&
    rows.every(
      (r) =>
        r.attack.terminal &&
        r.schedule?.kind !== "next" &&
        r.total + 1e-9 < estimate.value!,
    )
  );
}

export function reviewIceSearch(
  input: AiDecisionInput,
  site: "hq" | "rd",
  inventory: Inventory,
  index: number,
  server: { expectedAgendaLoss: { numerator: number; denominator: number } },
  hqAccess: number,
  paths: readonly {
    index: number;
    value: number;
    reuse: boolean;
    demand?: number;
    path: Frozen<CorpPositionOutlook>;
  }[],
) {
  const v = input.playerView,
    own = v.own;
  const { numerator, denominator } = server.expectedAgendaLoss;
  const access = numerator / denominator;
  if (
    own.clicks < 2 ||
    own.corpCreditGainDebt ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue ||
    !v.corpMandatoryGrossDrawCount ||
    inventory.stock <= v.corpMandatoryGrossDrawCount
  )
    return;
  const counts = knownCorpRdDefinitionCounts(input);
  const installFloor = minimumCorpIceInstallCredits(v, site);
  if (!counts || installFloor === undefined) return;
  const stops: { copies: number; rez: number }[] = [];
  if (
    !spareIce(input, counts, Number.MAX_SAFE_INTEGER, (copies, rez) =>
      stops.push({ copies, rez }),
    )
  )
    return;
  const { stock, ice, agendas, points } = inventory;
  const trials = paths.flatMap(({ index, path, value, reuse, demand }) => {
    const { steps, after } = path;
    // Keep an identical board before the two replaceable money clicks.
    // The only allowed prefix is a free face-down asset or ICE elsewhere.
    if (
      path.stop !== "turn_complete" ||
      after.overload ||
      after.agendas ||
      !after.attack ||
      after.cash - after.attack.rez !== after.free ||
      steps.length !== own.clicks ||
      steps.length > 3 ||
      !steps.slice(-2).every((s) => s.type === "gain_credit") ||
      steps.some(
        (s) =>
          s.clicks !== 1 ||
          s.credits ||
          s.financed ||
          s.activation ||
          (s.type !== "gain_credit" && s.type !== "install_card"),
      )
    )
      return [];
    const gains = steps.filter((s) => s.type === "gain_credit").length;
    if (after.cash !== own.credits + gains) return [];
    const terms: Terms = {
      site,
      stock,
      ice,
      agendas,
      points,
      installFloor,
      stops,
      target: v.agendaPointsToWin - v.opponent.agendaPoints,
      access:
        after.attack[site] === 1
          ? Math.max(
              0,
              Math.min(
                after.attack.exposure,
                v.agendaPointsToWin - v.opponent.agendaPoints,
              ) - Math.max(0, after.attack.exposure - access),
            )
          : 0,
      hqAccess: after.attack.hq === 1 ? hqAccess : 0,
      hand: own.gripOrHq.length - (steps.length - gains),
      limit: own.maxHandSize,
      anchor: index,
      value,
      free: after.free,
      ...(demand !== undefined ? { demand } : {}),
    };
    return [{ terms, reuse, estimate: priceIceSearch(terms) }];
  });
  // A line that cannot pay the same defense is only a shortfall witness.
  const best = trials.sort(
    (a, b) =>
      Number(b.estimate.preservesReserve) -
        Number(a.estimate.preservesReserve) ||
      (b.estimate.value ?? b.terms.value) -
        (a.estimate.value ?? a.terms.value) ||
      Number(b.reuse) - Number(a.reuse) ||
      a.terms.anchor - b.terms.anchor,
  )[0];
  return best && { index, ...best };
}
