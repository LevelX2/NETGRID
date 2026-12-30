import { settleCorpCreditGainDebt } from "@netgrid/engine";
export { scoringTurns } from "../corp/score/score-funding-windows";

// A forfeit intercepts future income only, never the existing pool.
export function fundingClicks(gap: number, gainDebt: number) {
  if (
    ![gap, gainDebt, gap + gainDebt].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  )
    throw Error("corp_agenda:invalid_funding");
  return gap === 0 ? 0 : gap + gainDebt;
}

export function scoreSchedule(
  advance: number,
  floor: number,
  free: number,
  clicks: readonly number[],
  draws: number,
  gainDebt = 0,
) {
  if (
    clicks.length !== 2 ||
    ![advance, floor, free, ...clicks, draws].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  )
    throw Error("corp_agenda:invalid_schedule");
  const next = clicks[0]!,
    second = clicks[1]!;
  const funding = fundingClicks(Math.max(0, advance + floor - free), gainDebt);
  const effort = advance + funding;
  const kind =
    draws && effort <= next
      ? ("next" as const)
      : draws >= 2 && effort <= next + second
        ? ("second" as const)
        : ("none" as const);
  // Basic income first is one feasible allocation, not an instruction.
  // Never move a payment to before the Runner window that enables it.
  let cash = free,
    left = advance,
    needed = funding,
    debt = gainDebt;
  const turns = clicks
    .slice(0, Math.min(draws, kind === "next" ? 1 : 2))
    .map((budget) => {
      const money = Math.min(needed, budget);
      const { intercepted, poolGain, remainingDebt } = settleCorpCreditGainDebt(
        money,
        debt,
      );
      debt = remainingDebt;
      const counters = Math.min(budget - money, left, cash + poolGain);
      needed -= money;
      left -= counters;
      cash += poolGain - counters;
      return { budget, money, intercepted, counters, cash, remaining: left };
    });
  return {
    kind,
    advance,
    floor,
    free,
    gainDebt,
    funding,
    effort,
    draws,
    turns,
    shortfall: left + needed,
    reason:
      kind !== "none"
        ? ("reachable" as const)
        : draws < 2 && effort <= next + second
          ? ("mandatory_draw" as const)
          : ("outside_horizon" as const),
  };
}

export type ScoreSchedule = ReturnType<typeof scoreSchedule> & {
  points: number;
  jointRez: number;
  progress?: { counters: number; remainingInHq: number };
  opportunity?: {
    attacks?: Pick<
      import("../corp/defense/agenda-access-observation").AgendaAccessObservation,
      "maximum" | "exposure"
    >;
    rdCombination?: NonNullable<
      ReturnType<
        typeof import("../corp/defense/rd-point-window").singleRdCombination
      >
    >;
    // Same board and paid ICE as the first window. No future Corp actions.
    rdAfterSaving?: {
      access: number;
      maximum: number;
      exposure: number;
      terminal: boolean;
    };
    rdFollowUp?: {
      install: number;
      rez: number;
      margin: number;
      status: "funded" | "short";
    };
    // Counterfactual at the same endpoint, keeping the Engine's next-score
    // reserve instead of committing it to the full activation bill.
    scoreFirst?:
      | { status: "unknown"; reason: string }
      | {
          status: "known";
          reserved: number;
          shortfall: number;
          rez: number;
          access: number;
          rd: number;
          maximum: number;
          exposure: number;
          terminal: boolean;
        };
    sameInstalledAgenda: boolean;
    runnerTurns: number;
    spareClicks: number;
    spareCredits: number;
    remainingPoints: number;
    hqAgendas: number;
    hqCards: number;
    reward?: NonNullable<
      ReturnType<
        typeof import("../corp/defense/score-rez-outlook").forecastScoreRez
      >
    >;
  };
  access: number;
  afterSaving: { creditsGained: number; clicks: number; access: number } | null;
};

export function accessBound(plan: ScoreSchedule) {
  if (plan.kind === "second" && !plan.afterSaving)
    throw Error("corp_agenda:missing_saving_probe");
  // Alternative attacks against the same board. No independence assumption.
  return plan.afterSaving
    ? Math.max(plan.access, plan.afterSaving.access)
    : plan.access;
}
