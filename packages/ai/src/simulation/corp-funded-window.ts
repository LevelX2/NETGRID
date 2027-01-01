import {
  assessBoundCorpRunnerWindowRisk,
  type AgendaRiskNotes,
} from "../corp/defense/corp-agenda-window-risk";
import type {
  AiDecisionInput,
  CorpRunnerWindowRiskProjection,
} from "@netgrid/shared";
import {
  quoteAgendaDefenseSets,
  type JointBill,
} from "../corp/defense/corp-agenda-window-alternatives";
import {
  linearResources,
  linearExposurePrice,
  terminalThreatCost,
  bestScore,
} from "./corp-linear-comparison";
import { forecastScoreWindows } from "./corp-score-windows";
import { visibleInstalledRoot } from "../visible-installed-root";
import { restrictedRezSource } from "../corp/score/score-alternatives";

export type DefenseComparison = ReturnType<typeof compareFundedDefense>;
export function compareFundedDefense(
  discount: number,
  receipts?: WeakMap<
    CorpRunnerWindowRiskProjection,
    import("../corp/defense/agenda-run-economy").RunEconomy
  >,
  captureRezScenarios = false,
) {
  return (input: AiDecisionInput, window: CorpRunnerWindowRiskProjection) => {
    const notes: AgendaRiskNotes = new WeakMap();
    if (receipts) {
      notes.economy = new WeakMap();
      if (captureRezScenarios) notes.economy.captureRezScenarios = true;
    }
    const record = (
      selected: ReturnType<typeof assessBoundCorpRunnerWindowRisk>,
    ) => {
      const economy = notes.economy?.get(selected);
      if (economy) receipts!.set(window, economy);
    };
    const risk = assessBoundCorpRunnerWindowRisk(
      input,
      window,
      0,
      undefined,
      notes,
    );
    const bill = risk.knowledge === "unknown" ? notes.get(risk) : undefined;
    if (window.complete && bill?.kind === "joint_budget") {
      const current = {
        ...input,
        playerView: {
          ...window.projectedView,
          legalActions: [],
          publicEvents: [],
        },
        legalActions: [],
        eventTail: [],
      };
      const result = fundedWindow(
        input,
        window,
        current,
        bill,
        discount,
        notes.economy,
      );
      if (result) {
        record(result.risk);
        return result;
      }
    }
    record(risk);
    return { risk, comparison: undefined };
  };
}

// Compare whole quotes only. Do not combine a minimum cost from one set
// with an access bound or development schedule from another.
function fundedWindow(
  input: AiDecisionInput,
  window: CorpRunnerWindowRiskProjection,
  current: AiDecisionInput,
  bill: JointBill,
  discount: number,
  economy?: AgendaRiskNotes["economy"],
) {
  const v = current.playerView;
  if (
    !window.complete ||
    restrictedRezSource(v) ||
    v.own.corpEndTurnCreditObligation?.creditsDue
  )
    return;
  const sets = quoteAgendaDefenseSets(current, bill, economy);
  if (sets.kind === "limit") return;
  const installed = v.servers.some((s) =>
    visibleInstalledRoot(s).some((c) => c.type === "agenda"),
  );
  const needed = v.agendaPointsToWin - v.opponent.agendaPoints;
  const choices = [];
  const seen = new Set<string>();
  for (const q of sets.rows) {
    if (q.kind === "open") return;
    if (q.kind === "unfunded") continue;
    // Distinct permissions can produce an identical invoice. Keep one
    // representative when the paid sources and all access facts agree.
    const key = JSON.stringify([q.selected, q.risk]);
    if (seen.has(key)) continue;
    seen.add(key);
    const left = bill.available - q.rez;
    let development = 0;
    if (installed) {
      const plans = forecastScoreWindows(
        input,
        window,
        q.rez,
        undefined,
        undefined,
        false,
        new Set(q.eligible),
      );
      if (!plans) return;
      const best = bestScore(
        plans,
        v.agendaPointsToWin - v.own.agendaPoints,
        q.terminal,
        discount,
      );
      if (!best) return;
      development = best.timing + best.potential;
    }
    const value =
      linearResources(left, 0, 0).liquidity -
      linearExposurePrice(needed) * q.exposure -
      (q.terminal ? terminalThreatCost : 0) +
      development;
    choices.push({ q, value, development });
  }
  const winner = choices.sort(
    (a, b) =>
      b.value - a.value ||
      a.q.maximum - b.q.maximum ||
      a.q.exposure - b.q.exposure ||
      a.q.rez - b.q.rez ||
      a.q.mask - b.q.mask,
  )[0];
  if (!winner) return;
  return {
    risk: winner.q.risk,
    comparison: {
      available: bill.available,
      required: bill.rez,
      eligible: winner.q.eligible,
      alternatives: choices.map(({ q, value, development }) => ({
        paid: q.selected,
        rez: q.rez,
        maximum: q.maximum,
        exposure: q.exposure,
        terminal: q.terminal,
        development,
        value,
      })),
    },
  };
}
