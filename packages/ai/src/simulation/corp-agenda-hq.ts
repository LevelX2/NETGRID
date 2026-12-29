import type { CorpTurnForecast } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import {
  positionContinuation,
  type CorpPositionOutlook,
} from "../plans/corp-position-search";
import { readCorpAgendaInstallTiming } from "../actions/corp-agenda-install-score-horizon";
import { heldAgendaFacts } from "./corp-draw-runner-window";
import { priceHeldAgenda } from "./corp-linear-comparison";
import { scoringTurns } from "./corp-score-schedule";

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
  const done = { status: "known" as const, values, byAgenda };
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
      );
      clocks?.set(end, held.hold.window);
      const previous = values.get(end);
      if (!previous || held.hold.credited > previous.hold.credited)
        values.set(end, held);
    }
  }
  return done;
}
