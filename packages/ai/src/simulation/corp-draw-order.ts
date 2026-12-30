import type { AiDecisionInput } from "@netgrid/shared";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { knownCorpRdDefinitionCounts } from "../corp/defense/corp-central-defense-facts-adapter";
import { isMaterialCentralInstall } from "../plans/corp-strategic-offers";
import { positionContinuation } from "../plans/corp-position-search";
import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import type { Price } from "./corp-plan-ranking";
import { spareIce } from "./corp-ice-supply";
import {
  linearResources,
  linearExposurePrice,
  terminalThreatCost,
} from "./corp-linear-comparison";

type Offer = CorpStrategicInput["alternatives"][number];
type Terms = {
  stock: number;
  paired: number;
  agendas: number;
  pointsInStock: number;
  accesses: number;
  handAfter: number;
  heldPoints: number;
  target: number;
  cashAfterIncome: number;
  iceCost: number;
  pairedLiquidity: number;
};

// Compare the same two known card plays before and after a draw. Only
// the early order can replace the payout with a second affordable stop.
// Use the existing threat penalty as an upper loss charge on agenda draws.
// No next-card identity, future action or hypothetical credit is committed.
export function priceDrawOrder(t: Terms) {
  const {
    stock,
    paired,
    agendas,
    pointsInStock,
    accesses,
    handAfter,
    heldPoints,
    target,
    cashAfterIncome,
    iceCost,
    pairedLiquidity,
  } = t;
  const price = linearExposurePrice(target);
  const reserve = linearResources(cashAfterIncome - iceCost, 0, 0).liquidity;
  const remaining = stock - paired - agendas;
  const protectRd =
    reserve - price * heldPoints * Math.min(1, accesses / handAfter);
  // After drawing an agenda, cover HQ instead. Average over those draws,
  // leaving the other agendas in R&D without replacement.
  const rdExposure = agendas
    ? (Math.min(1, accesses / (stock - 1)) * pointsInStock * (agendas - 1)) /
      agendas
    : 0;
  const protectHq = reserve - price * rdExposure - terminalThreatCost;
  const early =
    (pairedLiquidity + remaining * protectRd + agendas * protectHq) / stock;
  // A late draw locks the site. With HQ defended, a blind draw leaves
  // the expected R&D density unchanged. With R&D defended, every agenda
  // draw exposes a winning combination in HQ under the stated bounds.
  const delayedHq =
    reserve - (price * accesses * pointsInStock) / stock - terminalThreatCost;
  const delayedRd =
    protectRd -
    (price * Math.min(1, accesses / handAfter) * pointsInStock +
      agendas * terminalThreatCost) /
      stock;
  return {
    remaining,
    protectRd,
    protectHq,
    early,
    delayedRd,
    delayedHq,
    delayed: Math.max(delayedRd, delayedHq),
  };
}

export function compareDrawOrder(
  input: AiDecisionInput,
  offers: readonly Offer[],
  actions: readonly string[],
  rows: readonly Price[],
  best: number,
) {
  const v = input.playerView,
    own = v.own;
  // Ordinary unmodified first layers only. The later response is an
  // estimate; the actual position must be requoted after observing the card.
  if (
    own.clicks !== 3 ||
    own.agendaPoints ||
    v.opponent.agendaPoints ||
    own.corpCreditGainDebt ||
    v.opponent.rig?.length !== 0 ||
    v.servers.some((s) => s.ice.length || s.root.length) ||
    own.gripOrHq.filter((c) => c.type === "ice").length !== 1 ||
    !own.gripOrHq.every((c) => c.known) ||
    own.gripOrHq.length - 1 > own.maxHandSize
  )
    return;
  const accesses = v.runnerNextTurnBasicClicks;
  if (
    !accesses ||
    accesses < own.gripOrHq.filter((c) => c.type === "agenda").length + 1 ||
    !["hq", "rd"].every((id) =>
      v.corpCentralAccessQuotes?.some(
        (q) =>
          q.serverId === id &&
          q.complete &&
          q.effectiveAccessCount === 1 &&
          !q.serverBoundEffects.length,
      ),
    )
  )
    return;
  const legal = (i: number) =>
    input.legalActions.find((a) => a.actionId === actions[i]);
  const draw = offers.findIndex(
    (o, i) =>
      o.outlook?.stop === "information_boundary" &&
      legal(i)?.type === "draw_card",
  );
  const request = offers[draw]?.hand?.drawOpportunity;
  const stock = own.stackOrRdCount;
  if (
    !request?.stockKnown ||
    request.remaining !== stock ||
    stock <= accesses + 1 ||
    request.remainingClicksAfter !== 2 ||
    offers[draw]!.immediate.credits ||
    offers[draw]!.immediate.clicks !== 1
  )
    return;
  const rd = rows.find((row) => row.index === best);
  const hq = rows.find(
    (row) =>
      row.centralTarget === "hq" &&
      isMaterialCentralInstall(offers[row.index]!),
  );
  if (
    !rd ||
    !hq ||
    rd.centralTarget !== "rd" ||
    !isMaterialCentralInstall(offers[best]!) ||
    rd.attack.terminal ||
    rd.attack.rd !== 0 ||
    rd.attack.hq !== 1 ||
    hq.attack.hq !== 0 ||
    hq.attack.rd !== 1 ||
    !hq.attack.terminal ||
    legal(rd.index)?.source !== legal(hq.index)?.source
  )
    return;
  const path = offers[best]!.outlook!;
  const iceCost = path.after.attack!.rez;
  const [ice, payout, credit] = path.steps;
  if (
    path.stop !== "turn_complete" ||
    path.steps.length !== 3 ||
    ice?.type !== "install_card" ||
    ice.credits !== 0 ||
    payout?.type !== "play_operation" ||
    credit?.type !== "gain_credit" ||
    path.steps.some((s) => s.clicks !== 1 || s.financed) ||
    payout.cashAfter <= own.credits ||
    credit.cashAfter !== payout.cashAfter + 1 ||
    path.after.cash !== credit.cashAfter ||
    path.after.free !== credit.cashAfter - iceCost ||
    path.after.overload ||
    path.after.agendas ||
    path.after.ice !== 1 ||
    iceCost !== offers[best]!.protection?.rez ||
    iceCost !== offers[hq.index]?.outlook?.after.attack?.rez
  )
    return;
  const incomeSource = positionContinuation(path)[0]?.source;
  if (!incomeSource) return;
  const income = offers.findIndex(
    (o, i) =>
      o.economy === "convert_immediate_operation" &&
      legal(i)?.source === incomeSource &&
      o.outlook?.steps[0]?.cashAfter === payout.cashAfter,
  );
  if (
    income === -1 ||
    !own.gripOrHq.some(
      (c) => c.instanceId === incomeSource && c.type === "operation",
    )
  )
    return;
  const heldPoints = own.gripOrHq.reduce(
    (n, c) => n + (c.type === "agenda" ? (c.agendaPoints ?? NaN) : 0),
    0,
  );
  if (
    !heldPoints ||
    rd.attack.maximum !== heldPoints ||
    Math.abs(
      rd.attack.exposure -
        heldPoints * Math.min(1, accesses / (own.gripOrHq.length - 2)),
    ) > 1e-8
  )
    return;
  const inventory = knownCorpRdDefinitionCounts(input);
  if (!inventory) return;
  let agendas = 0,
    pointsInStock = 0;
  for (const [id, count] of inventory) {
    if (!count) continue;
    const facts = planningCardFactsByDefinitionId(id);
    if (!facts) return;
    if (facts.type !== "agenda") continue;
    if (
      facts.agendaPoints === undefined ||
      facts.agendaPoints + heldPoints < v.agendaPointsToWin
    )
      return;
    agendas += count;
    pointsInStock += facts.agendaPoints * count;
  }
  const available = own.credits - iceCost;
  if (available < 0 || !agendas || agendas !== request.agendaCopies) return;
  let pairedLiquidity = 0;
  const additional = spareIce(input, inventory, available, (copies, cost) => {
    pairedLiquidity +=
      copies * linearResources(available - cost, 0, 0).liquidity;
  });
  if (!additional?.inDeck) return;
  const terms = {
    stock,
    paired: additional.inDeck,
    agendas,
    pointsInStock,
    accesses,
    handAfter: own.gripOrHq.length - 1,
    heldPoints,
    target: v.agendaPointsToWin,
    cashAfterIncome: payout.cashAfter,
    iceCost,
    pairedLiquidity,
  };
  const estimate = priceDrawOrder(terms);
  const preferred =
    estimate.early > estimate.delayed && estimate.early > rd.total;
  return {
    draw,
    rd: rd.index,
    hq: hq.index,
    income,
    terms,
    estimate,
    preferred,
  };
}
