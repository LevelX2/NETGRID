import type { prepareAmbushReview } from "../corp/ambush/ambush-outlook";
import { heldPlacementCost } from "../corp/hand-management/hand-reserve";
import { handPosition } from "../corp/hand-management/hand-inventory-facts";
import { scoreAlternatives } from "../corp/score/score-alternatives";
import { economyBalance } from "../corp/economy/economy-alternatives";
import type { AiDecisionInput, PlayerView } from "@netgrid/shared";
import type { CorpRunnerWindowRiskProjection } from "@netgrid/shared";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import {
  assessCorpAgendaWindowRisk,
  type CorpAgendaWindowRisk,
} from "../corp/defense/corp-agenda-window-risk";
import type { CorpStrategicContext, Frozen } from "./corp-strategic-offers";
import {
  observeAgendaWindow,
  type AgendaWindowObservation,
} from "./corp-agenda-observation";

type Context = Frozen<CorpStrategicContext>;
export const reserveShortfallCost = 3;
type Board = Omit<PlayerView, "legalActions" | "publicEvents">;
function threats(r: CorpAgendaWindowRisk) {
  if (r.knowledge !== "known") return null;
  const access = (target: "hq" | "rd" | "remote") =>
    Math.max(
      0,
      ...r.servers
        .filter((s) =>
          target === "remote"
            ? !["hq", "rd", "archives"].includes(s.serverId)
            : s.serverId === target,
        )
        .map(
          (s) =>
            s.accessProbability.numerator / s.accessProbability.denominator,
        ),
    );
  return {
    hq: access("hq"),
    rd: access("rd"),
    remote: access("remote"),
    rez: r.jointRezCredits,
    exposure: r.conditionalPointExposure,
    maximum: r.maximumAccessiblePoints,
    terminal: r.terminalAccessPossible,
  };
}

// Attack scenarios share a runner budget. The maximum is an exposure bound,
// never a claim about a hidden grip, a chosen target or a successful steal.
export function positionBoard(
  input: AiDecisionInput,
  v: Board,
  window: CorpRunnerWindowRiskProjection,
  earlyDefense = false,
  goalPressure = false,
  observe?: (window: AgendaWindowObservation) => void,
  measureDevelopment = false,
  compareDefense?: import("../simulation/corp-funded-window").DefenseComparison,
  measureScores = false,
  reviewAmbush?: ReturnType<typeof prepareAmbushReview>,
) {
  const next = window.complete ? window.projectedView : undefined;
  const choice =
    next && compareDefense ? compareDefense(input, window) : undefined;
  const risk =
    choice?.risk ??
    (next
      ? assessCorpAgendaWindowRisk({
          ...input,
          playerView: { ...next, legalActions: [], publicEvents: [] },
          legalActions: [],
        })
      : undefined);
  const attack = risk ? threats(risk) : null;
  if (observe && next && risk)
    observe(observeAgendaWindow(input.playerView, next, risk));
  const own = v.own;
  const retained =
    window.complete && "plannedDiscardCount" in window
      ? window.projectedView
      : v;
  const hand = handPosition(retained);
  const balance = economyBalance(own);
  const cash = balance.general;
  // The Runner window already reflects turn-end payments and expiration.
  const spendable = next ? economyBalance(next.own).general : cash;
  const free = spendable - (attack?.rez ?? 0);
  const scoring =
    measureScores && next && risk?.knowledge === "known"
      ? scoreAlternatives(input, next, risk)
      : undefined;
  const budget = own.corpFutureFlexibleClicks;
  const projects:
    | {
        kind: "next" | "second";
        points: number | null;
        access: number | null;
      }[]
    | undefined = measureDevelopment ? [] : undefined;
  const horizon = {
    draws: scoring?.status === "known" ? scoring.draws : own.stackOrRdCount,
    ...(scoring ? { scoring } : {}),
    nextPoints: 0,
    secondPoints: 0,
    ...(projects ? { projects } : {}),
  };
  let agendas = 0,
    progress = 0,
    nextTurn = 0,
    secondTurn = 0;
  function count(kind: "next" | "second", points: number | undefined) {
    if (kind === "next") {
      nextTurn++;
      if (points !== undefined)
        horizon.nextPoints = Math.max(horizon.nextPoints, points);
    } else {
      secondTurn++;
      if (points !== undefined)
        horizon.secondPoints = Math.max(horizon.secondPoints, points);
    }
  }
  for (const site of v.servers) {
    for (const a of visibleInstalledRoot(site)) {
      if (!a.known || a.type !== "agenda") continue;
      agendas++;
      const done = a.advancementCounters ?? 0;
      progress += done;
      if (measureScores || !budget || a.advancementRequirement === undefined)
        continue;
      // A credit still needed after the joint rez costs one future action.
      const missing = Math.max(0, a.advancementRequirement - done);
      const effort = missing + Math.max(0, missing - free);
      const soon = effort <= budget[0] && (!goalPressure || horizon.draws >= 1);
      if (
        !soon &&
        (effort > budget[0] + budget[1] || (goalPressure && horizon.draws < 2))
      )
        continue;
      count(soon ? "next" : "second", a.agendaPoints);
      if (!projects) continue;
      // Bind the actual agenda to the same defense quote as the joint bill.
      // Only anonymous alternatives leave this projection.
      const fort = next?.servers.find((s) => s.id === site.id);
      const p =
        risk?.knowledge === "known" &&
        fort &&
        visibleInstalledRoot(fort).some((c) => c.instanceId === a.instanceId)
          ? risk.servers.find((s) => s.serverId === site.id)?.accessProbability
          : undefined;
      projects.push({
        kind: soon ? "next" : "second",
        points: a.agendaPoints ?? null,
        access: p ? p.numerator / p.denominator : null,
      });
    }
  }
  // In the independent comparison, even a foreign action uses the
  // same deadline and post-defense payment as the detailed score plan.
  if (scoring?.status === "known") {
    for (const { kind, points, access } of scoring.installed) {
      if (kind === "none") continue;
      count(kind, points);
      projects?.push({ kind, points, access });
    }
  }
  const ice = v.servers.flatMap((s) => s.ice);
  return {
    ...(reviewAmbush
      ? { ambush: reviewAmbush(v, next, attack?.rez ?? null) }
      : {}),
    points: own.agendaPoints,
    runnerPoints: v.opponent.agendaPoints,
    cash,
    free,
    ...(measureDevelopment
      ? {
          settlement: {
            ...balance,
            atRunnerWindow: next ? spendable : null,
            afterDefense: attack ? free : null,
          },
        }
      : {}),
    clicks: own.clicks,
    agendas,
    progress,
    nextTurn,
    secondTurn,
    ...(goalPressure ? { horizon } : {}),
    // An unresolved score quote cannot certify a deadline. It does
    // not suppress a measured board with no installed project.
    futureBudget:
      measureScores && agendas ? scoring?.status === "known" : !!budget,
    ice: ice.length,
    ...(earlyDefense
      ? {
          centralLayers: {
            hq: v.servers.find((s) => s.id === "hq")!.ice.length,
            rd: v.servers.find((s) => s.id === "rd")!.ice.length,
          },
        }
      : {}),
    activeIce: ice.filter((i) => i.rezzed).length,
    pressureHQ: hand.agendas,
    overload: hand.discards,
    ...(measureDevelopment
      ? {
          hand: {
            ...hand,
            placementCost:
              attack && (hand.agendas || agendas)
                ? heldPlacementCost(input, retained, free)
                : null,
          },
        }
      : {}),
    attack,
    ...(choice?.comparison ? { defenseBudget: choice.comparison } : {}),
    window: attack
      ? "measured"
      : window.complete === false
        ? window.reason
        : risk?.knowledge === "unknown"
          ? "unresolved_risk"
          : "open",
  };
}
type Position = Frozen<ReturnType<typeof positionBoard>>;

type ReceiptStep = {
  activation?: "ice_sale" | "payout";
  clicks?: number;
  type: string;
  cashAfter: number;
  restrictedAfter?: number;
  credits: number;
};
export type IncomeUse = {
  kind: "no_income" | "payment" | "defense" | "reserve" | "buffer" | "surplus";
  amount: number;
  activationAt?: number;
  tempo?: number;
  required: number;
  payment: string | null;
  at: number | null;
};

// Remove just the first receipt. Track the observed chain including all
// other receipts and costs. Credit a dependency only at its first shortfall.
export function traceIncome(
  c: Context,
  before: Position,
  after: Position,
  steps: readonly ReceiptStep[],
): IncomeUse {
  const first = steps[0];
  if (!first) throw Error("corp_position:missing_receipt");
  const receipt = steps.findIndex((s) => s.activation);
  const start =
    first.type === "gain_credit" || first.type === "play_operation"
      ? 0
      : receipt;
  const general = (step: ReceiptStep) =>
    step.cashAfter - (step.restrictedAfter ?? 0);
  const amount =
    start < 0
      ? 0
      : Math.max(
          0,
          general(steps[start]!) -
            (start === 0 ? before.cash : general(steps[start - 1]!)),
        );
  // Count only consecutive collections. Compare with the same clicks
  // spent on basic credits, including investment costs. Never reward a
  // sacrifice for cash alone or a credit already used to fund the plan.
  let extra = 0;
  if (
    receipt >= 0 &&
    steps[receipt]!.activation === "payout" &&
    steps
      .slice(0, receipt)
      .every((s) => s.type === "install_card" || s.type === "rez_card")
  ) {
    let end = receipt;
    while (steps[end + 1]?.activation === "payout") end++;
    const clicks = steps.slice(0, end + 1).reduce((n, s) => {
      if (s.clicks === undefined)
        throw Error("corp_position:missing_income_clicks");
      return n + s.clicks;
    }, 0);
    extra = Math.max(0, general(steps[end]!) - before.cash - clicks);
  }
  const use = (
    kind: IncomeUse["kind"],
    required = 0,
    at: number | null = null,
    payment: string | null = null,
  ): IncomeUse => ({
    kind,
    amount,
    required,
    at,
    payment,
    ...(receipt >= 0
      ? {
          activationAt: receipt,
          tempo: kind === "surplus" ? Math.min(3, extra) : 0,
        }
      : {}),
  });
  if (!amount) return use("no_income");
  for (let i = start + 1; i < steps.length; i++) {
    const prev = steps[i - 1]!,
      step = steps[i]!;
    const available =
      step.type === "install_card" || step.type === "rez_card"
        ? prev.cashAfter
        : general(prev);
    if (
      step.credits > 0 &&
      step.credits <= available &&
      step.credits > available - amount
    )
      return use("payment", step.credits, i, step.type);
  }
  const reserve =
    c.intent.reserve.kind === "credits" ? c.intent.reserve.required : 0;
  if (
    after.attack &&
    after.attack.rez > 0 &&
    after.free >= 0 &&
    after.free < amount
  )
    return use("defense", after.attack.rez);
  // A new joint rez quote can reduce the available balance even after
  // a collection. That receipt still funds the reserve. It cannot also
  // earn a surplus bonus by comparison with an unpriced initial window.
  if (
    reserve > 0 &&
    after.free - amount < reserve &&
    (after.free > before.free || steps[start]?.activation === "payout")
  )
    return use("reserve", reserve);
  return use(after.free - amount < 2 ? "buffer" : "surplus");
}

// Identical utility on the present position and every reachable successor.
// The public opponent history weights sites, without adding three budgets.
export function positionComponents(c: Context, b: Position, purpose = false) {
  const p = c.position,
    r = b.attack;
  const matchPoint = c.pointsToWin - b.runnerPoints <= 2;
  const closing = c.pointsToWin - b.points <= 2;
  const fast = c.deck.automatic.primary.some((x) => x === "corp.fast_advance");
  const ready = (goal: string) =>
    c.tools.some(
      (w) =>
        w.goal === goal &&
        w.groups.length > 0 &&
        w.groups.every((g) => g.inHand > 0),
    );
  const reserve =
    c.intent.reserve.kind === "credits" ? c.intent.reserve.required : 0;
  const weights = [p.hqPressure, p.rdPressure, p.remotePressure];
  const focused = r
    ? Math.max(r.hq * weights[0]!, r.rd * weights[1]!, r.remote * weights[2]!)
    : 0;
  // In the purpose trial only an explicit reserve supports the high
  // marginal value. A small general float has no value above two credits.
  const liquidity = Math.min(b.free, purpose ? reserve : Math.max(4, reserve));
  const opportunities = b.nextTurn > 0 ? 1 : b.secondTurn > 0 ? 0.4 : 0;
  const development = b.agendas + Math.min(6, b.progress);
  return {
    progress:
      100 * b.points -
      110 * b.runnerPoints +
      (b.points >= c.pointsToWin ? 10000 : 0) -
      (b.runnerPoints >= c.pointsToWin ? 10000 : 0) +
      development * 5,
    timing: Math.round(opportunities * (closing ? 30 : 14)),
    defense: 3 * b.ice + 3 * b.activeIce - b.pressureHQ * (matchPoint ? 6 : 3),
    exposure: r
      ? -(r.terminal ? 90 : 0) -
        Math.round((matchPoint ? 22 : 13) * r.exposure + 9 * focused)
      : 0,
    funding:
      3 * liquidity - reserveShortfallCost * Math.max(0, reserve - b.free),
    resources:
      Math.min(
        purpose ? Math.max(0, 2 - reserve) : 10,
        Math.max(0, b.free - liquidity),
      ) +
      3 * b.clicks -
      5 * b.overload,
    deck:
      (fast || ready("accelerated_score") ? 3 : 1) * development +
      (ready("central_protection") ? 2 : 0) * b.ice +
      (ready("fund_setup") ? 1 : 0) * liquidity,
    opportunity: 0,
    abilities: 0,
  };
}
// One ordinary scoring window, never the sum of competing agendas.
// A possible winning access is a risk, not an observed runner win.
export function raceValue(target: number, b: Position) {
  if (!b.horizon) throw Error("corp_position:missing_horizon");
  if (b.points >= target || b.runnerPoints >= target) return 0;
  const { draws, nextPoints, secondPoints } = b.horizon;
  const needed = target - b.points;
  const threat = b.attack?.terminal === true;
  const deadline = draws <= 2;
  const window =
    draws >= 1 && nextPoints >= needed
      ? deadline
        ? 94
        : 52
      : draws >= 2 && secondPoints >= needed
        ? deadline
          ? 48
          : 24
        : 0;
  const clock = draws === 0 ? -180 : draws <= 3 ? -12 * (4 - draws) : 0;
  return (
    clock + (threat ? -148 : 0) + (threat ? Math.round(window / 4) : window)
  );
}
export function positionDelta(
  c: Context,
  before: Position,
  after: Position,
  income?: IncomeUse,
  earlyDefense = false,
  goalPressure = false,
) {
  const a = positionComponents(c, before, !!income),
    b = positionComponents(c, after, !!income);
  for (const key of Object.keys(b) as (keyof typeof b)[]) b[key] -= a[key];
  // A demonstrated payment earns one click of tempo, never a second
  // credit for the receipt or the rez already present on the final board.
  if (goalPressure)
    b.opportunity =
      raceValue(c.pointsToWin, after) - raceValue(c.pointsToWin, before);
  if (income?.kind === "payment") b.funding += 3;
  b.resources += income?.tempo ?? 0;
  if (earlyDefense && before.attack && after.attack) {
    // Reward reducing the worst accessible central, then breaking the
    // symmetry if both had been open. No premium per installed layer.
    const risk = (r: NonNullable<Position["attack"]>) =>
      Math.max(r.hq, r.rd) + 0.5 * (r.hq + r.rd);
    b.defense += Math.round(6 * (risk(before.attack) - risk(after.attack)));
    if (!before.centralLayers || !after.centralLayers)
      throw Error("corp_position:missing_central_layers");
    for (const site of ["hq", "rd"] as const) {
      const layers =
        after.centralLayers[site] - Math.max(1, before.centralLayers[site]);
      if (layers > 0 && after.attack[site] >= before.attack[site]) {
        // Remove the generic construction and deck bonuses plus the
        // opportunity cost of an extra install with no measured benefit.
        b.defense -= layers * 6;
        b.deck -=
          layers *
          (c.tools.some(
            (w) =>
              w.goal === "central_protection" &&
              w.groups.length > 0 &&
              w.groups.every((g) => g.inHand > 0),
          )
            ? 2
            : 0);
      }
    }
  }
  return b;
}
export function totalPosition(parts: ReturnType<typeof positionComponents>) {
  const value = Object.values(parts).reduce((a, b) => a + b, 0);
  if (!Number.isFinite(value)) throw Error("corp_position:invalid_value");
  return value;
}
