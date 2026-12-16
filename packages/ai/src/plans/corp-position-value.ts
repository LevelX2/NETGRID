import type { AiDecisionInput, PlayerView } from "@netgrid/shared";
import type { CorpRunnerWindowRiskProjection } from "@netgrid/shared";
import {
  assessCorpAgendaWindowRisk,
  type CorpAgendaWindowRisk,
} from "../corp/defense/corp-agenda-window-risk";
import type { CorpStrategicContext, Frozen } from "./corp-strategic-offers";

type Context = Frozen<CorpStrategicContext>;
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
  window?: CorpRunnerWindowRiskProjection,
) {
  const next = window?.complete ? window.projectedView : undefined;
  const risk = window
    ? next
      ? assessCorpAgendaWindowRisk({
          ...input,
          playerView: { ...next, legalActions: [], publicEvents: [] },
          legalActions: [],
        })
      : undefined
    : assessCorpAgendaWindowRisk(input);
  const attack = risk ? threats(risk) : null;
  const own = v.own;
  const cash = own.credits - (own.installRezOnlyCredits ?? 0);
  const spendable = next
    ? next.own.credits - (next.own.installRezOnlyCredits ?? 0)
    : cash;
  const free = spendable - (attack?.rez ?? 0);
  const budget = own.corpFutureFlexibleClicks;
  const agendas = v.servers.flatMap((s) =>
    s.root.filter((a) => a.known && a.type === "agenda"),
  );
  let progress = 0,
    nextTurn = 0,
    secondTurn = 0;
  for (const a of agendas) {
    const done = a.advancementCounters ?? 0;
    progress += done;
    if (!budget || a.advancementRequirement === undefined) continue;
    const missing = Math.max(
      0,
      a.advancementRequirement + (a.agendaDifficultyModifier ?? 0) - done,
    );
    // Ordinary one-credit advances only. Excludes unobserved future draws
    // and income. Alternatives compete for the same clicks and reserve.
    const effort = missing + Math.max(0, missing - free);
    if (effort <= budget[0]) nextTurn++;
    else if (effort <= budget[0] + budget[1]) secondTurn++;
  }
  const ice = v.servers.flatMap((s) => s.ice);
  return {
    points: own.agendaPoints,
    runnerPoints: v.opponent.agendaPoints,
    cash,
    free,
    clicks: own.clicks,
    agendas: agendas.length,
    progress,
    nextTurn,
    secondTurn,
    futureBudget: !!budget,
    ice: ice.length,
    activeIce: ice.filter((i) => i.rezzed).length,
    pressureHQ: own.gripOrHq.filter((c) => c.type === "agenda").length,
    overload: Math.max(0, own.gripOrHq.length - own.maxHandSize),
    attack,
    window: attack
      ? "measured"
      : window?.complete === false
        ? window.reason
        : risk?.knowledge === "unknown"
          ? "unresolved_risk"
          : "open",
  };
}
type Position = Frozen<ReturnType<typeof positionBoard>>;

// Identical utility on the present position and every reachable successor.
// The public opponent history weights sites, without adding three budgets.
export function positionComponents(c: Context, b: Position) {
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
  const liquidity = Math.min(b.free, Math.max(4, reserve));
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
    funding: 3 * liquidity - 3 * Math.max(0, reserve - b.free),
    resources:
      Math.min(10, Math.max(0, b.free - liquidity)) +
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
export function positionDelta(c: Context, before: Position, after: Position) {
  const a = positionComponents(c, before),
    b = positionComponents(c, after);
  for (const key of Object.keys(b) as (keyof typeof b)[]) b[key] -= a[key];
  return b;
}
export function totalPosition(parts: ReturnType<typeof positionComponents>) {
  const value = Object.values(parts).reduce((a, b) => a + b, 0);
  if (!Number.isFinite(value)) throw Error("corp_position:invalid_value");
  return value;
}
