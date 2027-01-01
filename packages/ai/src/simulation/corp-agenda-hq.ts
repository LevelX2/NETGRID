import type { CorpTurnForecast } from "@netgrid/engine";
import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import {
  assessAccessAfterSaving,
  assessCorpAgendaWindowRisk,
  type AgendaRezLedger,
} from "../corp/defense/corp-agenda-window-risk";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import {
  positionContinuation,
  type CorpPositionOutlook,
} from "../plans/corp-position-search";
import { readCorpAgendaInstallTiming } from "../actions/corp-agenda-install-score-horizon";
import { heldAgendaFacts } from "./corp-draw-runner-window";
import { priceHeldAgenda } from "./corp-linear-comparison";
import { scoreFundingWindow, scoringTurns } from "../corp/score/score-funding-windows";

export type HoldWindows = WeakMap<object, ReturnType<CorpTurnForecast["wait"]>>;
type Line = { head: string; outlook: CorpPositionOutlook };

// The Engine certifies any wait after installation on the current offers.
// This rule follows the card to any site. No future server is assumed.
export function scoreDelayOnInstall(input: AiDecisionInput, agenda: string) {
  let delay: boolean | undefined;
  for (const action of input.legalActions) {
    if (action.type !== "install_card" || action.source !== agenda) continue;
    if (!readCorpAgendaInstallTiming(input, action)) return;
    const blocked =
      action.payload?.agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn;
    if (blocked !== undefined && blocked !== true) return;
    if (delay !== undefined && delay !== (blocked === true)) return;
    delay = blocked === true;
  }
  return delay;
}

// A second-turn transfer has to survive another Runner window. The
// original offer establishes standard placement only, never future legality.
export function holdSiteQuote(
  input: AiDecisionInput,
  current: AiDecisionInput,
  agenda: string,
  reserved: number,
) {
  if (input.profileId !== "corp-maestro-v0.1-hard") return;
  return () => {
    let extra: number | undefined;
    for (const site of current.playerView.servers) {
      if (
        !isRemoteServerId(site.id) ||
        !site.ice.length ||
        visibleInstalledRoot(site).length
      )
        continue;
      const target = input.playerView.servers.some((s) => s.id === site.id)
        ? site.id
        : "new_remote";
      if (
        !input.legalActions.some(
          (a) =>
            a.type === "install_card" &&
            a.source === agenda &&
            a.payload?.placement === "root" &&
            a.payload.serverId === target &&
            !a.payload.rootReplacement &&
            a.costs.length === 1 &&
            a.costs[0]!.clicks === 1 &&
            (a.costs[0]!.credits ?? 0) === 0,
        )
      )
        continue;
      const ledger: AgendaRezLedger = new WeakMap();
      const risk = assessCorpAgendaWindowRisk(
        current,
        0,
        undefined,
        undefined,
        ledger,
        site.id,
      );
      if (
        risk.knowledge !== "known" ||
        risk.servers.find((s) => s.serverId === site.id)?.accessProbability
          .numerator !== 0
      )
        continue;
      const saved = assessAccessAfterSaving(current, risk, ledger, site.id);
      if (
        saved?.servers.find((s) => s.serverId === site.id)?.accessProbability
          .numerator !== 0
      )
        continue;
      const cost = Math.max(0, risk.jointRezCredits - reserved);
      if (extra === undefined || cost < extra) extra = cost;
      if (!extra) break;
    }
    return extra === undefined
      ? { status: "unproved" as const }
      : { status: "protected" as const, extra };
  };
}

// Price the cheapest concrete project, not the sum of competing budgets.
// This is a demand for funds, not proof of a safe future installation.
export function agendaDemand(
  input: AiDecisionInput,
  window: ReturnType<CorpTurnForecast["wait"]> | undefined,
) {
  if (!window?.complete || input.profileId !== "corp-maestro-v0.1-hard") return;
  const view = window.projectedView;
  const draws = scoringTurns(view);
  if (
    !draws ||
    view.own.corpEndTurnCreditObligation?.creditsDue ||
    view.own.corpCreditGainDebt
  )
    return;
  let target: number | undefined;
  for (const card of view.own.gripOrHq) {
    if (!card.known || card.type !== "agenda") continue;
    const agenda = card.instanceId;
    if (
      !input.legalActions.some(
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.placement === "root" &&
          !a.payload.rootReplacement &&
          a.costs.length === 1 &&
          a.costs[0]!.clicks === 1 &&
          (a.costs[0]!.credits ?? 0) === 0,
      )
    )
      continue;
    const facts = heldAgendaFacts({ input, agenda }, window);
    const delay = scoreDelayOnInstall(input, agenda);
    if (facts.status !== "known" || !facts.turns || delay === undefined) return;
    // Test the deadline with the entire reserve paid. Extra cash can
    // never make up a missing installation turn.
    const funded = scoreFundingWindow({
      advance: facts.info.advance,
      placement: delay ? "from_hq_delayed" : "from_hq",
      balance: 0,
      clicks: facts.turns,
      draws,
      gainDebt: 0,
    });
    if (funded.kind === "none") continue;
    const need = facts.info.advance + facts.info.afterScore;
    if (target === undefined || need < target) target = need;
  }
  return target;
}

// Only a standard installation actually reached by an admitted alternative
// makes the same initial HQ copy eligible. No unoffered future action gets
// a vote. Bind privately and send only scalars to the linear comparison.
export function compareHolding(
  input: AiDecisionInput,
  lines: Line[],
  windows: HoldWindows,
  discount: number,
  scoreHorizon = false,
) {
  const values = new Map<object, ReturnType<typeof priceHeldAgenda>>();
  const open = (reason: string) => ({ status: "open" as const, reason });
  // With competing HQ copies the best credited card can be a different
  // one. Keep each copy's actual clock private, keyed by its endpoint.
  type Window = ReturnType<typeof priceHeldAgenda>["hold"]["window"];
  const byAgenda = new Map<string, Map<object, Window>>();
  const usable = new Map<
    string,
    WeakMap<object, ReturnType<typeof priceHeldAgenda>["hold"]>
  >();
  const done = { status: "known" as const, values, byAgenda, usable };
  if (
    lines.some(
      ({ outlook: o }) =>
        o.stop !== "turn_complete" || o.limited || !o.after.attack,
    )
  )
    return done;
  const hand = input.playerView.own.gripOrHq;
  const agendas = new Set<string>();
  for (const { head, outlook } of lines) {
    const path = positionContinuation(outlook);
    for (const [i, step] of outlook.steps.entries()) {
      if (step.type !== "install_card") continue;
      const source = i === 0 ? head : path[i - 1]!.source;
      if (
        !hand.some(
          (c) => c.instanceId === source && c.known && c.type === "agenda",
        )
      )
        continue;
      if (step.clicks !== 1 || step.credits !== 0)
        return open("hq_install_cost");
      if (source) agendas.add(source);
    }
  }
  if (!agendas.size) return done;
  const before = lines[0]!.outlook.before;
  const ends = lines.map((l) => l.outlook.after);
  if (
    before.attack &&
    before.free >= 0 &&
    before.horizon?.draws &&
    before.futureBudget
  )
    ends.push(before);
  // Reprice each copy in its actual end position. A different project can
  // be installed along the way. Only one score window can be credited.
  for (const agenda of [...agendas].sort()) {
    const clocks = agendas.size > 1 ? new Map<object, Window>() : undefined;
    if (clocks) byAgenda.set(agenda, clocks);
    const funded = new WeakMap<
      object,
      ReturnType<typeof priceHeldAgenda>["hold"]
    >();
    usable.set(agenda, funded);
    const delay = scoreDelayOnInstall(input, agenda);
    if (delay === undefined) return open("hq_install_timing");
    for (const end of ends) {
      const window = windows.get(end);
      if (!window?.complete || !end.attack) return open("hq_window");
      const view = window.projectedView;
      if (!view.own.gripOrHq.some((c) => c.instanceId === agenda)) continue;
      const facts = heldAgendaFacts({ input, agenda }, window);
      if (facts.status === "open") return open(facts.reason);
      if (facts.hq.status === "open") return open(facts.hq.reason);
      if (!facts.turns || !facts.info.points) return open("hq_terms");
      const { points, advance, afterScore } = facts.info;
      const draws = scoreHorizon ? scoringTurns(view) : facts.draws;
      if (draws === undefined) return open("unknown_draw_cost");
      const held = priceHeldAgenda(
        {
          cards: facts.hq.cards,
          accesses: facts.hq.accesses,
          reach: end.attack.hq,
          points,
          advance,
          delay,
          turns: facts.turns,
          draws,
          balance: end.free - advance - afterScore,
          gainDebt: scoreHorizon ? (view.own.corpCreditGainDebt ?? 0) : 0,
        },
        discount,
        "future_clicks",
        scoreHorizon
          ? holdSiteQuote(input, facts.current, agenda, end.attack.rez)
          : undefined,
      );
      clocks?.set(end, held.hold.window);
      // Only a nominal deadline. Even a funded copy can be stolen.
      if (
        held.hold.window !== "none" &&
        !held.hold.funding &&
        held.hold.balance >= 0
      )
        funded.set(end, held.hold);
      const previous = values.get(end);
      if (!previous || held.hold.credited > previous.hold.credited)
        values.set(end, held);
    }
  }
  return done;
}
