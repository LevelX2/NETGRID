import {
  assessBoundCorpRunnerWindowRisk,
  type AgendaRiskNotes,
  type CorpAgendaWindowRisk,
} from "../corp/defense/corp-agenda-window-risk";
import type {
  AiDecisionInput,
  CorpRunnerWindowRiskProjection,
} from "@netgrid/shared";
import {
  agendaDefenseOffers,
  preservesAgendaAccess,
  type JointBill,
} from "../corp/defense/corp-agenda-window-alternatives";
import {
  linearResources,
  linearExposurePrice,
  terminalThreatCost,
  bestScore,
} from "./corp-linear-comparison";
import { scoresForDefense, type NextScoreReserve } from "./corp-score-windows";
import type { ScoreSchedule } from "./corp-score-schedule";
import { visibleInstalledRoot } from "../visible-installed-root";
import {
  restrictedRezSource,
  scoreBudget,
} from "../corp/score/score-alternatives";

// Position scoring consumes this receipt and supplies the common prices
// below. Keep its boundary independent of the inferred position type.
type KnownRisk = Extract<CorpAgendaWindowRisk, { knowledge: "known" }>;
type DefenseBudget = {
  available: number;
  required: number;
  restricted: boolean;
  eligible: string[];
  alternatives: {
    competing: boolean;
    scoreReserve?: NextScoreReserve;
    paid: JointBill["items"];
    rez: number;
    free: number;
    servers: KnownRisk["servers"];
    maximum: number;
    exposure: number;
    terminal: boolean;
    development: number;
    value: number;
  }[];
};

export type DefenseComparison = (
  input: AiDecisionInput,
  window: CorpRunnerWindowRiskProjection,
) =>
  | { risk: KnownRisk; comparison: DefenseBudget }
  | { risk: CorpAgendaWindowRisk; comparison: undefined };

export function compareFundedDefense(
  discount: number,
  receipts?: WeakMap<
    CorpRunnerWindowRiskProjection,
    import("../corp/defense/agenda-run-economy").RunEconomy
  >,
  captureRezScenarios = false,
): DefenseComparison {
  return (input, window) => {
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
    if (
      !window.complete ||
      restrictedRezSource(window.projectedView) ||
      window.projectedView.own.corpEndTurnCreditObligation?.creditsDue
    ) {
      const risk = assessBoundCorpRunnerWindowRisk(
        input,
        window,
        0,
        undefined,
        notes,
      );
      record(risk);
      return { risk, comparison: undefined };
    }
    const current: AiDecisionInput = {
      ...input,
      playerView: {
        ...window.projectedView,
        legalActions: [],
        publicEvents: [],
      },
      legalActions: [],
      eventTail: [],
    };
    const accessOnly =
      input.profileId === "corp-maestro-v0.1-hard" &&
      "plannedDiscardCount" in window &&
      !window.projectedView.servers.some((s) =>
        visibleInstalledRoot(s).some((c) => c.type === "agenda"),
      );
    const { risk, offers } = agendaDefenseOffers(
      current,
      notes,
      accessOnly ? "access_only" : "board",
    );
    const result = offers && fundedWindow(input, window, offers, discount);
    record(result?.risk ?? risk);
    return result ?? { risk, comparison: undefined };
  };
}

// Compare whole quotes only. Do not combine a minimum cost from one set
// with an access bound or development schedule from another.
function fundedWindow(
  input: AiDecisionInput,
  window: Extract<CorpRunnerWindowRiskProjection, { complete: true }>,
  {
    basis: bill,
    sets,
    ledger,
  }: NonNullable<ReturnType<typeof agendaDefenseOffers>["offers"]>,
  discount: number,
) {
  const v = window.projectedView;
  if (sets.kind === "limit") return;
  const installed = v.servers.some((s) =>
    visibleInstalledRoot(s).some((c) => c.type === "agenda"),
  );
  const budget = installed ? scoreBudget(input, v) : undefined;
  if (budget?.status === "open") return;
  const required =
    bill.kind === "funded" ? bill.risk.jointRezCredits : bill.rez;
  const needed = v.agendaPointsToWin - v.opponent.agendaPoints;
  const choices = [];
  const deadlines =
    budget && bill.kind === "funded"
      ? new WeakMap<ScoreSchedule, NextScoreReserve>()
      : undefined;
  const seen = new Set<string>();
  // Prefer a superset for identical bills. A fort that has no agenda
  // yet must not lose permission to quote its ICE when later requested.
  for (let i = sets.rows.length - 1; i >= 0; i--) {
    const q = sets.rows[i]!;
    if (q.kind === "open") return;
    if (q.kind === "unfunded") continue;
    // Distinct permissions can produce an identical invoice. Keep one
    // representative when the paid sources and all access facts agree.
    const key = JSON.stringify([q.selected, q.risk]);
    if (seen.has(key)) continue;
    seen.add(key);
    const left = sets.available - q.rez;
    let development = 0;
    let reserve: NextScoreReserve | undefined;
    if (budget) {
      const plans = scoresForDefense(input, window, budget, q.risk, ledger, {
        deadlines,
      });
      if (!plans) return;
      const best = bestScore(
        plans,
        v.agendaPointsToWin - v.own.agendaPoints,
        q.terminal,
        discount,
      );
      if (!best) return;
      development = best.timing + best.potential;
      reserve = deadlines?.get(best.schedule);
    }
    const value =
      linearResources(left, 0, 0).liquidity -
      linearExposurePrice(needed) * q.exposure -
      (q.terminal ? terminalThreatCost : 0) +
      development;
    // Liquidity alone cannot release a funded tax. Two defenses may
    // expose the same points but charge the Runner very different sums.
    // Reassign a paid reserve only to a protected deadline it blocks.
    const scoreReserve =
      bill.kind === "funded" &&
      reserve &&
      reserve.credits > sets.available - required
        ? reserve
        : undefined;
    const competing =
      bill.kind === "joint_budget" ||
      q.risk === bill.risk ||
      (!!scoreReserve &&
        !q.terminal &&
        q.servers.find((site) => site.serverId === scoreReserve.server)
          ?.accessProbability.numerator === 0 &&
        preservesAgendaAccess(bill.risk, q.risk));
    choices.push({ q, value, development, competing, scoreReserve });
  }
  const winner = choices.sort(
    (a, b) =>
      Number(b.competing) - Number(a.competing) ||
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
      available: sets.available,
      required,
      restricted: winner.q.eligible.length < sets.sources.length,
      eligible: winner.q.eligible,
      alternatives: choices.map(
        ({ q, value, development, competing, scoreReserve }) => ({
          competing,
          ...(scoreReserve ? { scoreReserve } : {}),
          paid: q.selected,
          rez: q.rez,
          free: sets.available - q.rez,
          servers: q.servers,
          maximum: q.maximum,
          exposure: q.exposure,
          terminal: q.terminal,
          development,
          value,
        }),
      ),
    },
  };
}
