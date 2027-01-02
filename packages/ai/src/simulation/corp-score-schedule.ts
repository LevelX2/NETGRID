import type { scoreSchedule } from "../corp/score/score-funding-windows";
export { scoreSchedule, scoringTurns } from "../corp/score/score-funding-windows";

export type ScoreSchedule = ReturnType<typeof scoreSchedule> & {
  points: number;
  jointRez: number;
  newInstallation?: true;
  cover?: NonNullable<ReturnType<typeof import("../corp/defense/agenda-cover").agendaCover>>;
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
