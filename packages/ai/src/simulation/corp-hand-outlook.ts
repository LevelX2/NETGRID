import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpTurnForecast } from "@netgrid/engine";
import { vacantFortStopCost } from "../corp/defense/corp-server-protection-reserve";
import { assessInstalledIceLayer } from "../corp/defense/optional-root-rez";
import {
  plainDraw,
  hitChance,
  type Inventory,
} from "../corp/hand-management/stock-draw-terms";
import {
  linearResources,
  linearExposurePrice,
  terminalThreatCost,
} from "./corp-linear-comparison";
import type { CorpPositionOutlook } from "../plans/corp-position-search";
import type { Frozen } from "../plans/corp-strategic-offers";

type Path = Frozen<CorpPositionOutlook>;
type Window = ReturnType<CorpTurnForecast["wait"]>;

export function handTempoValue(stock: number, payable: number, draws: number) {
  return linearResources(0, 1, 0).clicks * hitChance(stock, payable, draws);
}

// One earlier installation frees one future action only when the projected
// hand can actually use it. It is an option, never current protection or cash.
export function preparedHand(
  input: AiDecisionInput,
  path: Path,
  window: Window | undefined,
  inventory: Inventory,
) {
  const v = input.playerView;
  if (
    !window?.complete ||
    path.stop !== "turn_complete" ||
    path.after.overload ||
    path.after.attack?.rd !== 0 ||
    path.after.attack.maximum ||
    path.after.attack.terminal ||
    v.own.gripOrHq.some((c) => c.type === "agenda") ||
    v.servers.find((s) => s.id === "hq")?.ice.length ||
    !path.steps.every(
      (s) => s.type === "gain_credit" || s.type === "install_card",
    )
  )
    return;
  const view = window.projectedView,
    own = view.own;
  const hq = view.servers.find((s) => s.id === "hq"),
    ice = hq?.ice[0];
  if (
    !ice ||
    !hq ||
    hq.ice.length !== 1 ||
    !v.own.gripOrHq.some(
      (c) => c.instanceId === ice.instanceId && c.type === "ice",
    ) ||
    own.credits !== path.after.cash ||
    own.corpCreditGainDebt ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue ||
    view.corpMandatoryGrossDrawCount === undefined ||
    !own.corpFutureFlexibleClicks
  )
    return;
  const state = { ...view, legalActions: [], publicEvents: [] };
  const layer = assessInstalledIceLayer(
    { ...input, playerView: state, legalActions: [], eventTail: [] },
    hq,
    ice,
  );
  if (!layer?.payment?.blocked) return;
  const actions = own.corpFutureFlexibleClicks[0] - 1;
  const mandatory = view.corpMandatoryGrossDrawCount;
  const hand = own.gripOrHq.length,
    limit = own.maxHandSize;
  if (actions < 1 || hand >= limit || mandatory < 1) return;
  // One click is for income. For each further play require a distinct,
  // still held card with a currently offered free installation.
  const outlets = new Set(
    input.legalActions
      .filter(
        (a) =>
          a.type === "install_card" &&
          a.payload?.serverId === "new_remote" &&
          a.costs.length === 1 &&
          a.costs[0]?.clicks === 1 &&
          !a.costs[0].credits &&
          own.gripOrHq.some((c) => c.instanceId === a.source),
      )
      .map((a) => a.source),
  );
  if (outlets.size < actions - 1) return;
  const choices = input.legalActions.flatMap((a) => {
    if (
      a.type !== "play_operation" ||
      !own.gripOrHq.some((c) => c.instanceId === a.source)
    )
      return [];
    const draw = plainDraw(input, a);
    if (
      !draw ||
      draw.delta < 1 ||
      draw.cost > path.after.free ||
      mandatory + draw.count >= inventory.stock
    )
      return [];
    const after = hand + mandatory + draw.delta;
    // The last free slot must make a difference in the two-card-play scenario.
    if (after - actions !== limit || hand + mandatory - actions > limit)
      return [];
    const gap = Math.max(0, layer.rez + draw.cost - own.credits);
    const payable = inventory.incomes
      .filter((x) => x.cost + draw.cost <= own.credits && x.net >= gap)
      .reduce((n, x) => n + x.copies, 0);
    const value = handTempoValue(
      inventory.stock,
      payable,
      mandatory + draw.count,
    );
    return [
      {
        cash: own.credits,
        ice: ice.instanceId,
        rez: layer.rez,
        operation: a.actionId,
        hand,
        mandatory,
        delta: draw.delta,
        actions,
        limit,
        afterPlays: after - actions,
        ifDeferred: after - actions + 1,
        stock: inventory.stock,
        draws: mandatory + draw.count,
        payable,
        gap,
        gapAfterDefense: Math.max(0, layer.rez + draw.cost - path.after.free),
        value,
      },
    ];
  });
  return choices.length === 1 && choices[0]!.value > 0 ? choices[0] : undefined;
}

// Count unordered packets that contain enough points, even if the Runner
// could take the entire packet. This is an upper bound on a winning access.
function choose(n: number, k: number) {
  if (k < 0 || k > n) return 0;
  let ways = 1;
  for (let i = 1; i <= Math.min(k, n - k); i++) ways = (ways * (n + 1 - i)) / i;
  return ways;
}
export function winningPacketChance(
  stock: number,
  values: readonly number[],
  count: number,
  target: number,
) {
  const packets = Array.from(
    { length: Math.min(count, values.length) + 1 },
    () => new Map<number, number>(),
  );
  packets[0]!.set(0, 1);
  for (const points of values) {
    for (let n = packets.length - 1; n > 0; n--) {
      const row = packets[n]!;
      for (const [sum, ways] of packets[n - 1]!) {
        const key = Math.min(target, sum + points);
        row.set(key, (row.get(key) ?? 0) + ways);
      }
    }
  }
  const wins = packets.reduce(
    (total, row, n) =>
      total + (row.get(target) ?? 0) * choose(stock - values.length, count - n),
    0,
  );
  return wins / choose(stock, count);
}

type DrawTerms = {
  stock: number;
  count: number;
  delta: number;
  cost: number;
  agendas: number;
  points: number;
  ice: number;
  maxAtRisk: number;
  winningPacket: number;
  target: number;
  startingHand: number;
  limit: number;
  plays: number;
  credits: number;
  free: number;
  cash: number;
  value: number;
  incomes: Inventory["incomes"];
  access: number;
};

// A sample without replacement can pay for *one* alternative to a
// remaining basic credit. Count the best such operation only once.
export function priceHandDraw(t: DrawTerms) {
  const hand = t.startingHand + t.delta - t.plays;
  const discards = Math.max(0, hand - t.limit);
  const cash = t.cash - 1 - t.cost;
  const free = t.free - 1 - t.cost;
  const kept = Math.max(1, Math.min(hand, t.limit));
  const points = (t.points * t.count) / t.stock;
  const exposure = Math.min(1, t.access / kept);
  const exposed = points * exposure;
  const agendaChance = hitChance(t.stock, t.agendas, t.count);
  const lost = t.access ? terminalThreatCost * t.winningPacket : 0;
  const resources = linearResources(free, 0, discards);
  const base =
    t.value -
    linearResources(t.free, 0, 0).liquidity +
    resources.liquidity +
    resources.overload -
    linearExposurePrice(t.target) * exposed -
    lost;
  const extraExposure =
    Math.min(1, t.access / Math.max(1, Math.min(hand - 1, t.limit))) - exposure;
  let incomeCopies = 0,
    incomeChance = 0,
    benefit = 0,
    coveredPoints = 0;
  if (t.credits >= 2) {
    for (const term of t.incomes) {
      if (term.cost > cash - 1 || term.net <= 1) continue;
      const improved = linearResources(
        free + term.net - 1,
        0,
        Math.max(0, discards - 1),
      );
      const increment =
        improved.liquidity +
        improved.overload -
        resources.liquidity -
        resources.overload;
      if (increment <= 0) continue;
      incomeCopies += term.copies;
      const chance = hitChance(t.stock, incomeCopies, t.count);
      // Condition on one particular agenda being in the packet. Its other
      // slots can still contain an income card, but it cannot be one itself.
      const pointsWithIncome =
        points * hitChance(t.stock - 1, incomeCopies, t.count - 1);
      benefit +=
        (chance - incomeChance) * increment -
        (pointsWithIncome - coveredPoints) *
          extraExposure *
          linearExposurePrice(t.target);
      coveredPoints = pointsWithIncome;
      incomeChance = chance;
    }
  }
  return {
    hand,
    discards,
    exposed,
    agendaChance,
    iceChance: hitChance(t.stock, t.ice, t.count),
    incomeCopies,
    incomeChance,
    expectedDiscards: discards - Math.min(1, discards) * incomeChance,
    base,
    benefit,
    value: base + benefit,
  };
}

export type CashEnding = {
  index: number;
  slot: number;
  path: Path;
  value: number;
};
export function reviewHandDraws(
  input: AiDecisionInput,
  inventory: Inventory,
  hidden: { index: number; action: LegalAction }[],
  ends: CashEnding[],
  best: number | undefined,
) {
  const v = input.playerView,
    own = v.own;
  if (
    !hidden.length ||
    !v.corpMandatoryGrossDrawCount ||
    own.corpCreditGainDebt ||
    own.installRezOnlyCredits ||
    own.corpEndTurnCreditObligation?.creditsDue
  )
    return;
  const { stock, agendas, points, ice, agendaValues, incomes } = inventory;
  // An empty HQ alone says nothing about a new agenda. Only an already
  // active, independently confirmed stop can waive the ordinary access risk.
  const hq = v.servers.find((s) => s.id === "hq");
  const protectedHq =
    hq?.ice.length === 1 &&
    hq.ice[0]!.rezzed &&
    !hq.root.length &&
    vacantFortStopCost(input, hq, 0) === 0;
  const routes = ends.flatMap(({ index, slot, path, value }) => {
    const { steps, after } = path,
      attack = after.attack;
    if (
      !attack ||
      attack.terminal ||
      attack.rd !== 0 ||
      attack.exposure ||
      attack.maximum ||
      after.overload ||
      after.agendas ||
      after.clicks ||
      path.stop !== "turn_complete" ||
      steps.length !== own.clicks ||
      steps.some(
        (s) =>
          s.clicks !== 1 ||
          s.credits ||
          s.financed ||
          s.activation ||
          (s.type !== "install_card" && s.type !== "gain_credit"),
      )
    )
      return [];
    const credits = steps.filter((s) => s.type === "gain_credit").length;
    if (
      !credits ||
      after.cash !== own.credits + credits ||
      after.free !== after.cash - attack.rez
    )
      return [];
    return [
      {
        index,
        slot,
        credits,
        plays: steps.length - credits,
        free: after.free,
        cash: after.cash,
        value,
      },
    ];
  });
  // Keep each distinct economic endpoint once, with its native example.
  // The underlying board evaluations and their order remain unchanged.
  const seen = new Set<string>();
  const distinct = routes.filter((r) => {
    const key = [r.credits, r.plays, r.free, r.cash, r.value].join("/");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const draws = hidden.flatMap(({ index, action }) => {
    const draw = plainDraw(input, action);
    if (!draw || draw.count + v.corpMandatoryGrossDrawCount! > stock) return [];
    const access = v.corpCentralAccessQuotes?.find(
      (q) => q.serverId === "hq" && q.complete,
    );
    const single =
      access?.complete &&
      access.effectiveAccessCount === 1 &&
      !access.serverBoundEffects.length;
    const target = v.agendaPointsToWin - v.opponent.agendaPoints;
    const maxAtRisk = agendaValues
      .slice(0, draw.count)
      .reduce((a, b) => a + b, 0);
    const winningPacket =
      maxAtRisk < target
        ? 0
        : winningPacketChance(stock, agendaValues, draw.count, target);
    const trials = distinct.flatMap((route) => {
      if (
        route.free < 1 + draw.cost ||
        !single ||
        !v.runnerNextTurnBasicClicks ||
        own.gripOrHq.some((c) => c.type === "agenda")
      )
        return [];
      const { index: anchor, slot, ...budget } = route;
      const terms = {
        ...budget,
        ...draw,
        ice,
        stock,
        agendas,
        points,
        incomes,
        access: protectedHq ? 0 : v.runnerNextTurnBasicClicks,
        target,
        maxAtRisk,
        winningPacket,
        startingHand: own.gripOrHq.length,
        limit: own.maxHandSize,
      };
      return [{ anchor, slot, terms, estimate: priceHandDraw(terms) }];
    });
    const strongest = trials.sort(
      (a, b) =>
        b.estimate.value - a.estimate.value ||
        a.anchor - b.anchor ||
        a.slot - b.slot,
    )[0];
    // The stock facts remain useful even if no safe measured line permits
    // the substitution. Never turn an unproved reserve into current cash.
    return [
      {
        index,
        action: action.actionId,
        ...draw,
        stock,
        agendas,
        ice,
        agendaChance: hitChance(stock, agendas, draw.count),
        iceChance: hitChance(stock, ice, draw.count),
        incomeChance: hitChance(
          stock,
          incomes.reduce((n, x) => n + x.copies, 0),
          draw.count,
        ),
        ...(strongest ? { best: strongest } : {}),
        trials,
      },
    ];
  });
  if (!draws.length) return;
  const preferred =
    best === undefined ? undefined : preferredHandDraw(draws, best);
  return { draws, ...(preferred !== undefined ? { preferred } : {}) };
}

export function preferredHandDraw(
  draws: readonly {
    index: number;
    best?: { terms: DrawTerms; estimate: ReturnType<typeof priceHandDraw> };
  }[],
  best: number,
) {
  const contenders = draws.filter(
    (d) =>
      d.best &&
      d.best.estimate.value > best + 1e-9 &&
      d.best.terms.maxAtRisk < d.best.terms.target &&
      !d.best.estimate.discards &&
      d.best.estimate.benefit > 0,
  );
  const leaders = contenders.filter((d) =>
    contenders.every(
      (other) => other.best!.estimate.value <= d.best!.estimate.value + 1e-9,
    ),
  );
  return leaders.length === 1 ? leaders[0]!.index : undefined;
}
