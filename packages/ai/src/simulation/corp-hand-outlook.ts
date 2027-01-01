import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { HandAlternative } from "../corp/hand-management/hand-outcomes";
import type { CorpTurnForecast } from "@netgrid/engine";
import { visibleInstalledRoot } from "../visible-installed-root";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRiskNotes,
} from "../corp/defense/corp-agenda-window-risk";
import { agendaTerms } from "../corp/score/score-alternatives";
import { readCorpAgendaInstallTiming } from "../actions/corp-agenda-install-score-horizon";
import { scoreSchedule } from "./corp-score-schedule";
import { spareIce } from "./corp-ice-supply";
import { fixedIncomeOpportunity } from "../corp/economy/economy-alternatives";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { vacantFortStopCost } from "../corp/defense/corp-server-protection-reserve";
import { assessInstalledIceLayer } from "../corp/defense/optional-root-rez";
import {
  plainDraw,
  hitChance,
  type Inventory,
} from "../corp/hand-management/stock-draw-terms";
import {
  ordinary,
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

// A distribution of possible effects, never an installation offer. Once the
// draw is observed, Score and Defense must rebind the actual card and fort.
function scoringDraw(
  input: AiDecisionInput,
  counts: ReadonlyMap<number, number>,
  count: number,
  cost: number,
) {
  const view = input.playerView,
    own = view.own;
  const hand = own.gripOrHq;
  const agendas = hand.filter((c) => c.type === "agenda");
  const agenda = agendas[0];
  const rd = view.servers.find((s) => s.id === "rd");
  const turns = own.corpFutureFlexibleClicks;
  const mandatory = view.corpMandatoryGrossDrawCount;
  if (
    own.clicks !== 3 ||
    !turns ||
    !mandatory ||
    agendas.length !== 1 ||
    !agenda ||
    !rd ||
    rd.ice.length !== 1 ||
    !rd.ice[0] ||
    hand.some((c) => c.type === "ice") ||
    view.servers.some(
      (s) =>
        visibleInstalledRoot(s).length ||
        (s.id !== "rd" && s.id !== "hq" && s.ice.length),
    ) ||
    own.scoreArea.length ||
    view.opponent.rig?.some((c) => c.type === "program") ||
    own.credits < cost
  )
    return;
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === agenda.instanceId &&
      a.payload?.serverId === "new_remote" &&
      a.costs.length === 1 &&
      a.costs[0]?.clicks === 1 &&
      !a.costs[0].credits &&
      !a.targetRequirements.length &&
      !a.choiceRequirements?.length,
  );
  const timing = install && readCorpAgendaInstallTiming(input, install);
  const terms = agendaTerms(input, agenda);
  if (
    install?.payload?.agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn
  )
    return;
  const layer = assessInstalledIceLayer(input, rd, rd.ice[0]);
  if (
    !timing ||
    terms.status !== "known" ||
    !layer?.payment?.blocked ||
    terms.advance !== timing.advancementRequirement ||
    turns[0] !== timing.nextCorpTurnFlexibleClicks ||
    !terms.points ||
    terms.points >= view.agendaPointsToWin - own.agendaPoints
  )
    return;
  const stock = own.stackOrRdCount;
  const draws = Math.floor((stock - count) / mandatory);
  const cash = own.credits - cost;
  const prices = new Map<number, number>();
  const supply = spareIce(
    input,
    counts,
    own.credits + own.clicks,
    (copies, price) => prices.set(price, (prices.get(price) ?? 0) + copies),
  );
  if (!supply) return;
  const options = Array.from(prices)
    .sort(([a], [b]) => a - b)
    .map(([rez, copies]) => {
      const free = cash - rez - layer.rez;
      const schedule =
        free >= 0
          ? scoreSchedule(terms.advance, terms.afterScore, free, turns, draws)
          : undefined;
      // Waiting for the mandatory draw still needs two installations next
      // turn. Give that alternative all three of today's income clicks.
      const later =
        turns[0] >= 2 && free + own.clicks + cost >= 0
          ? scoreSchedule(
              terms.advance,
              terms.afterScore,
              free + own.clicks + cost,
              [turns[0] - 2, turns[1]],
              Math.floor(stock / mandatory),
            )
          : undefined;
      return {
        rez,
        copies,
        free,
        window: schedule?.kind ?? ("none" as const),
        afterMandatory: later?.kind ?? ("none" as const),
      };
    });
  const hits = options.reduce(
    (n, x) => n + (x.window === "none" ? 0 : x.copies),
    0,
  );
  return {
    rd: layer.rez,
    advance: terms.advance,
    hits,
    chance: hitChance(stock, hits, count),
    options,
  };
}

type ScoreDraw = NonNullable<ReturnType<typeof scoringDraw>>;

type DrawTerms = {
  stock: number;
  count: number;
  delta: number;
  cost: number;
  income?: number;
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
  fort?: ScoreDraw & { credited: number; mandatory: number };
  demand?: number;
  held?: { points: number; exposure: number; stops?: number };
};

// A sample without replacement can pay for *one* alternative to a
// remaining basic credit. Count the best such operation only once.
export function priceHandDraw(t: DrawTerms) {
  const hand = t.startingHand + t.delta - t.plays;
  const discards = Math.max(0, hand - t.limit);
  const cash = t.cash - 1 - t.cost + (t.income ?? 0);
  const free = t.free - 1 - t.cost + (t.income ?? 0);
  const kept = Math.max(1, Math.min(hand, t.limit));
  const points = (t.points * t.count) / t.stock;
  const exposure = Math.min(1, t.access / kept);
  const held = t.held?.points ?? 0;
  const exposed = (points + held) * exposure;
  const agendaChance = hitChance(t.stock, t.agendas, t.count);
  const lost = t.access ? terminalThreatCost * t.winningPacket : 0;
  const resources = linearResources(free, 0, discards);
  const base =
    t.value -
    linearResources(t.free, 0, 0).liquidity +
    resources.liquidity +
    resources.overload -
    (t.demand !== undefined && t.free >= t.demand && free < t.demand
      ? linearResources(0, 1, 0).clicks
      : 0) -
    linearExposurePrice(t.target) * (exposed - (t.held?.exposure ?? 0)) -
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
        held * chance +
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
  // A useful, affordable first layer can use the same remaining click
  // as income. Only count packets without the preferred income hit.
  // This buys space, never a guaranteed stop or a new score window.
  const stops = t.held?.stops;
  const stopChance =
    stops === undefined ? undefined : hitChance(t.stock, stops, t.count);
  const remainingResources = linearResources(
    free - 1,
    0,
    Math.max(0, discards - 1),
  );
  const improvement =
    remainingResources.liquidity +
    remainingResources.overload -
    resources.liquidity -
    resources.overload;
  const installChance =
    stops && t.credits >= 2 && discards && improvement > 0
      ? hitChance(t.stock, stops + incomeCopies, t.count) - incomeChance
      : 0;
  benefit += installChance * improvement;
  // Compare only packets without another agenda or income opportunity.
  // Partition them by the cheapest useful ICE. The other packets keep the
  // ordinary hand price, including its full terminal-risk allowance.
  let offense = 0,
    transferred = 0,
    discardRelief = 0;
  if (t.fort && t.held) {
    const pool =
      t.stock - t.agendas - t.incomes.reduce((n, x) => n + x.copies, 0);
    const packets = choose(t.stock, t.count);
    // Cheapest hit in the mandatory packet, including layers that only
    // become affordable if all three income clicks are taken now.
    let waitingValue = 0,
      misses = t.stock;
    for (const o of t.fort.options) {
      if (o.afterMandatory === "none") continue;
      const weight =
        (choose(misses, t.fort.mandatory) -
          choose(misses - o.copies, t.fort.mandatory)) /
        choose(t.stock, t.fort.mandatory);
      misses -= o.copies;
      const future = ordinary(o.afterMandatory, held);
      waitingValue += weight * (future.timing + future.potential);
    }
    let remaining = pool;
    for (const o of t.fort.options) {
      const chance =
        (choose(remaining, t.count) - choose(remaining - o.copies, t.count)) /
        packets;
      remaining -= o.copies;
      if (o.window === "none" || !chance) continue;
      const bonus = ordinary(o.window, held);
      const progress =
        bonus.timing +
        bonus.potential -
        Math.max(t.fort.credited, waitingValue);
      // If the generic one-install estimate already credited this packet,
      // replace it rather than selling the same hand space twice.
      const wasInstall = installChance > 0 && o.rez <= t.free - 2 - t.cost;
      const alternative = wasInstall ? remainingResources : resources;
      const release = linearResources(o.free, 0, Math.max(0, discards - 2));
      const increment =
        progress +
        linearExposurePrice(t.target) * held * exposure +
        release.liquidity +
        release.overload -
        alternative.liquidity -
        alternative.overload;
      if (increment <= 0) continue;
      transferred += chance;
      offense += chance * increment;
      discardRelief += chance * (Math.min(2, discards) - Number(wasInstall));
    }
    benefit += offense;
  }
  return {
    ...(t.fort ? { offense, transferred } : {}),
    ...(stopChance === undefined ? {} : { stopChance, installChance }),
    hand,
    discards,
    exposed,
    agendaChance,
    iceChance: hitChance(t.stock, t.ice, t.count),
    incomeCopies,
    incomeChance,
    expectedDiscards:
      discards -
      Math.min(1, discards) * (incomeChance + installChance) -
      discardRelief,
    base,
    benefit,
    value: base + benefit,
  };
}

// A last-click draw replaces one credit on the same board. Require
// Defense's actual paid HQ accesses before pricing a smaller packet.
function paidHqDepth(input: AiDecisionInput, end: Path["after"], window?: Window) {
  if (!window?.complete || !end.attack || input.playerView.own.clicks !== 1) return;
  const notes: AgendaRiskNotes = new WeakMap();
  notes.access = new WeakMap();
  const risk = assessCorpAgendaWindowRisk({
    ...input, playerView: {...window.projectedView, legalActions: [], publicEvents: []},
    legalActions: [], eventTail: [],
  }, 0, end.defenseBudget && new Set(end.defenseBudget.eligible), notes);
  if (risk.knowledge !== "known" || risk.jointRezCredits !== end.attack.rez ||
      risk.conditionalPointExposure !== end.attack.exposure ||
      risk.maximumAccessiblePoints !== end.attack.maximum) return;
  const steps = notes.access.get(risk)?.exposure?.steps;
  if (steps?.length && steps.every(s => s.entry === "hq" && s.target === "hq" && s.depth === 1))
    return steps.length;
}

export type CashEnding = {
  window?: Window | undefined;
  demand?: number | undefined;
  credited?: number;
  head?: LegalAction;
  index: number;
  slot: number;
  path: Path;
  value: number;
};
export function reviewHandDraws(
  input: AiDecisionInput,
  inventory: Inventory,
  hidden: {
    index: number;
    action: LegalAction;
    hand: Frozen<HandAlternative>;
  }[],
  ends: CashEnding[],
  best: number | undefined,
  conditionalReference?: number,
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
  const { stock, ice, agendaValues, incomes } = inventory;
  // An empty HQ alone says nothing about a new agenda. Only an already
  // active, independently confirmed stop can waive the ordinary access risk.
  const hq = v.servers.find((s) => s.id === "hq");
  const protectedHq =
    hq?.ice.length === 1 &&
    hq.ice[0]!.rezzed &&
    !hq.root.length &&
    vacantFortStopCost(input, hq, 0) === 0;
  let heldPoints = 0;
  for (const card of own.gripOrHq) {
    if (card.type !== "agenda") continue;
    if (!card.known || !card.agendaPoints) return;
    heldPoints += card.agendaPoints;
  }
  const target = v.agendaPointsToWin - v.opponent.agendaPoints;
  if (heldPoints >= target) return;
  const counts = heldPoints ? knownCorpRdDefinitionCounts(input) : undefined;
  const stopsByFunds = new Map<number, number | null>();
  function availableStops(funds: number) {
    if (!counts) return;
    if (!stopsByFunds.has(funds))
      stopsByFunds.set(funds, spareIce(input, counts, funds)?.inDeck ?? null);
    return stopsByFunds.get(funds) ?? undefined;
  }
  const routes = ends.flatMap(
    ({ index, slot, path, value, head, credited, window, demand }) => {
      const { steps, after } = path,
        attack = after.attack;
      if (
        !attack ||
        attack.terminal ||
        attack.rd !== 0 ||
        (!heldPoints && (attack.exposure || attack.maximum)) ||
        after.overload ||
        after.agendas ||
        after.clicks ||
        path.stop !== "turn_complete" ||
        steps.length !== own.clicks
      )
        return [];
      const source =
        heldPoints && head?.type === "play_operation"
          ? own.gripOrHq.find((c) => c.known && c.instanceId === head.source)
          : undefined;
      const gain = source?.definitionId
        ? fixedIncomeOpportunity(source.definitionId)
        : undefined;
      if (
        steps.some(
          (s, i) =>
            s.clicks !== 1 ||
            s.credits ||
            s.financed ||
            s.activation ||
            (s.type !== "install_card" &&
              s.type !== "gain_credit" &&
              !(i === 0 && s.type === "play_operation" && gain?.cost === 0)),
        )
      )
        return [];
      const credits = steps.filter((s) => s.type === "gain_credit").length;
      if (
        !credits ||
        after.cash !== own.credits + credits + (gain?.net ?? 0) ||
        after.free !== after.cash - attack.rez
      )
        return [];
      // The substitution leaves the funded defense intact. For a held
      // agenda accept only a simple, reproducible HQ access model.
      // Only a known resulting hand can be the baseline for replacing
      // one credit click. An install can have another hand effect.
      const hand = after.hand?.size;
      if (
        hand === undefined ||
        after.hand?.points !== heldPoints ||
        after.hand.limit !== own.maxHandSize ||
        after.hand.stock !== stock ||
        hand !== own.gripOrHq.length - (steps.length - credits)
      )
        return [];
      const sealed = heldPoints ? attack.hq === 0 : !!protectedHq;
      const access = sealed
        ? 0
        : heldPoints &&
            v.runnerNextTurnBasicClicks &&
            attack.exposure !==
              heldPoints * Math.min(1, v.runnerNextTurnBasicClicks / hand)
          ? paidHqDepth(input, after, window)
          : v.runnerNextTurnBasicClicks;
      if (
        heldPoints &&
        (attack.remote ||
          !v.runnerNextTurnBasicClicks ||
          attack.hq !== (sealed ? 0 : 1) ||
          access === undefined ||
          attack.maximum !== (sealed ? 0 : heldPoints) ||
          Math.abs(
            attack.exposure -
              (sealed ? 0 : heldPoints * Math.min(1, access / hand)),
          ) > 1e-9)
      )
        return [];
      return [
        {
          index,
          slot,
          access,
          ...(demand !== undefined ? { demand } : {}),
          baseline: attack.exposure,
          credited,
          credits,
          plays: steps.length - credits,
          placement: after.hand.placementCost,
          free: after.free,
          cash: after.cash,
          value,
        },
      ];
    },
  );
  // Keep each distinct economic endpoint once, with its native example.
  // The underlying board evaluations and their order remain unchanged.
  const seen = new Set<string>();
  const distinct = routes.filter((r) => {
    const key = [
      r.credits,
      r.plays,
      r.placement,
      r.free,
      r.cash,
      r.value,
      r.baseline,
      r.credited,
      r.access,
      r.demand,
    ].join("/");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const draws = hidden.flatMap(({ index, action, hand }) => {
    const quote = hand.draw;
    // Keep compound effects without a price until every component can be
    // substituted. A missing quote is never equivalent to a basic draw.
    if (
      quote?.status !== "observation" ||
      !quote.preservesMandatory ||
      !quote.supply ||
      quote.income === null ||
      quote.clicks !== own.clicks - 1 ||
      quote.consumed !== quote.count ||
      quote.left + quote.consumed !== stock ||
      quote.availableDiscards === null ||
      quote.mandatory !== v.corpMandatoryGrossDrawCount
    )
      return [];
    const draw = {
      count: quote.count,
      delta: quote.delta,
      cost: quote.cost,
      ...(quote.income ? { income: quote.income } : {}),
    };
    const { agendas, points } = quote.supply;
    const { availableDiscards } = quote;
    const netCost = quote.cost - quote.income;
    const access = v.corpCentralAccessQuotes?.find(
      (q) => q.serverId === "hq" && q.complete,
    );
    const single =
      access?.complete &&
      access.effectiveAccessCount === 1 &&
      !access.serverBoundEffects.length;
    const maxAtRisk = agendaValues
      .slice(0, draw.count)
      .reduce((a, b) => a + b, heldPoints);
    const winningPacket =
      maxAtRisk < target
        ? 0
        : winningPacketChance(
            stock,
            agendaValues,
            draw.count,
            target - heldPoints,
          );
    const fort =
      counts && !quote.income
        ? scoringDraw(input, counts, draw.count, draw.cost)
        : undefined;
    const trials = distinct.flatMap((route) => {
      if (
        route.access === undefined ||
        // Substitution cannot assume the same board if the missing
        // credit would break the last funded next-turn placement.
        route.free - 1 - netCost < (route.placement ?? 0) ||
        // Playing an already disposable card also removes it from the
        // discard pool. Do not spend the same free slot twice.
        quote.discards > availableDiscards ||
        !single ||
        !v.runnerNextTurnBasicClicks
      )
        return [];
      const {
        index: anchor,
        slot,
        access,
        baseline,
        credited,
        placement: _placement,
        ...budget
      } = route;
      const stops =
        heldPoints && budget.credits >= 2 && budget.free >= 2 + netCost
          ? availableStops(budget.free - 2 - netCost)
          : undefined;
      const terms = {
        ...budget,
        ...draw,
        ice,
        stock,
        agendas,
        points,
        incomes,
        access,
        ...(fort &&
        budget.credits === 3 &&
        !budget.plays &&
        budget.cash - budget.free >= fort.rd
          ? {
              fort: {
                ...fort,
                credited: credited ?? 0,
                mandatory: v.corpMandatoryGrossDrawCount!,
              },
            }
          : {}),
        ...(heldPoints
          ? {
              held: {
                points: heldPoints,
                exposure: baseline,
                ...(stops === undefined ? {} : { stops }),
              },
            }
          : {}),
        target,
        maxAtRisk,
        winningPacket,
        startingHand: hand.before.size,
        limit: hand.before.limit,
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
        ...(fort ? { fort } : {}),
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
  const candidate =
    best === undefined ? undefined : preferredHandDraw(draws, best);
  const preferred =
    conditionalReference === undefined ||
    beatsOtherDraw(draws, conditionalReference, candidate)
      ? candidate
      : undefined;
  return { draws, ...(preferred !== undefined ? { preferred } : {}) };
}

// A hidden incumbent is never a measured endpoint. Allow a switch only
// to a better measured line (equal only for a revalidated plan), with the held points bound
// and every ordinary draw priced against an actual completion.
export function beatsHeldDraw(
  review: Frozen<ReturnType<typeof reviewHandDraws>>,
  reference: number,
  leaders: readonly number[],
  rows:
    | readonly Pick<
        import("./corp-plan-ranking").Price,
        "index" | "attack" | "total"
      >[]
    | null,
  retained?: number,
) {
  const leader = rows?.find((r) => r.index === leaders[0]);
  const incumbent = review?.draws.find((d) => d.index === reference)?.best;
  return !!(
    leader &&
    leaders.length === 1 &&
    !leader.attack.terminal &&
    leader.attack.rd === 0 &&
    incumbent?.terms.held &&
    leader.attack.maximum <= incumbent.terms.held.points &&
    leader.attack.exposure <= incumbent.estimate.exposed &&
    review?.draws.every(
      (d) =>
        d.best &&
        (d.best.estimate.value + 1e-9 < leader.total ||
          (leader.index === retained &&
            Math.abs(d.best.estimate.value - leader.total) <= 1e-9)),
    )
  );
}

// A conditional reference has no measured terminal price. Replace it
// only after comparing both draw estimates against every priced ending.
export function beatsOtherDraw(
  draws: readonly {index:number; best?:{terms: DrawTerms; estimate:ReturnType<typeof priceHandDraw>}}[],
  reference: number, preferred: number|undefined,
) {
  const better=draws.find(d=>d.index===preferred)?.best;
  return !!better && preferred!==reference &&
    (better.estimate.offense??0)>0 && better.terms.access===0 &&
    draws.some(d=>d.index===reference) &&
    draws.every(d=>d.best && (d.index===preferred ||
      d.best.estimate.value + 1e-9 < better.estimate.value));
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
      (d.best.terms.maxAtRisk < d.best.terms.target ||
        (d.best.terms.access === 0 && (d.best.estimate.offense ?? 0) > 0)) &&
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

// Conditional liquid income can separate otherwise equal economic lines.
// It cannot buy a worse board, break a commitment, or count as cash on hand.
export function compareStockIncome(
  options: import("../plans/corp-strategy-choice").CorpStrategicInput["alternatives"],
  reference: number,
  rows:
    | readonly Pick<
        import("./corp-plan-ranking").Price,
        "index" | "total" | "economicOpportunity" | "attack" | "demand"
      >[]
    | null,
  review?: Frozen<ReturnType<typeof reviewHandDraws>>,
) {
  const cash = options[reference];
  const path = cash?.outlook;
  if (
    cash?.funding?.kind !== "remaining_capacity" ||
    cash.role !== "economy" ||
    cash.provider !== "economy" ||
    path?.stop !== "turn_complete" ||
    path.limited ||
    !path.after.attack ||
    path.after.attack.terminal ||
    path.after.overload ||
    path.steps.length < 2 ||
    path.steps.some(
      (step, i) =>
        step.type !== "gain_credit" ||
        step.financed ||
        step.credits ||
        step.clicks !== 1 ||
        step.cashAfter !== path.before.cash + i + 1,
    )
  )
    return;
  const prior = rows?.find((row) => row.index === reference);
  if (rows && (!prior || rows.some((row) => row.total > prior.total))) return;
  const candidates = options.flatMap((o, index) =>
    o.freeDrawAgainstCredit &&
    o.handEffect?.basic &&
    o.outlook?.stop === "information_boundary" &&
    !o.outlook.steps.length
      ? [{ index, facts: o.handEffect.basic }]
      : [],
  );
  if (candidates.length !== 1) return;
  const { index, facts } = candidates[0]!;
  const estimate = facts.mixedEstimate;
  const net = estimate.expectedTwoActionNet;
  const trial = review?.draws.find((draw) => draw.index === index)?.best;
  // A miss still permits one ordinary credit. The endpoint has already
  // paid for defense. Never charge the same reserve a second time.
  const baseline = path.steps[1]!.cashAfter - path.before.cash;
  const onMiss = path.after.free - baseline + estimate.fallbackCreditNet;
  if (
    estimate.status !== "conditional_estimate" ||
    !net ||
    facts.remainingClicksAfter + 1 !== path.steps.length ||
    onMiss < (path.after.hand?.placementCost ?? 0) ||
    (prior?.demand && onMiss < prior.demand.target) ||
    (trial && prior && trial.estimate.value < prior.total - 1e-9)
  )
    return;
  let competingGain = 0;
  for (const row of rows ?? []) {
    if (!prior || row.total !== prior.total) continue;
    if (
      row.attack.maximum < prior.attack.maximum ||
      row.attack.exposure < prior.attack.exposure
    )
      return;
    const opportunity = row.economicOpportunity;
    if (opportunity?.status === "conditional") {
      if (opportunity.netCreditAdvantage === undefined) return;
      competingGain = Math.max(competingGain, opportunity.netCreditAdvantage);
    }
  }
  // The strict test is on the integer sum over the unseen stock. A tie
  // leaves the ordinary comparison intact, even when the draw beats cash.
  return {
    index,
    reference,
    expectedTwoActionNet: net,
    baseline,
    competingGain,
    preferred: net.numerator > (baseline + competingGain) * net.denominator,
  };
}
