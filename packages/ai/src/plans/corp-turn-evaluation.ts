import type {
  CorpAllocationInput,
  CorpAllocationValues,
} from "./corp-allocation-evaluation";

export type CorpTurnStep = Readonly<{
  use: "ice" | "agenda" | "advance" | "income";
  site: "hq" | "rd" | "remote" | null;
  paid: number;
  clicks: number;
  income: number;
  cashAfter: number;
  clicksAfter: number;
  rezAfter: number;
}>;

export type CorpTurnRoute = Readonly<{
  steps: readonly CorpTurnStep[];
  hq: number;
  rd: number;
  remote: number;
  cash: number;
  rez: number;
  afterRez: number;
  agenda: Readonly<{
    planned: boolean;
    protected: boolean;
    points: number;
    credits: number;
    clicks: number;
    nextClicks: number;
    requiredBeforeNextTurn: number;
    gapAfterRez: number;
    onTime: boolean;
  }> | null;
}>;

export type CorpTurnInput = Readonly<{
  schema: "corp-opening-turn-v1";
  opening: CorpAllocationInput;
  score: CorpTurnRoute;
  central: CorpTurnRoute;
}>;
export type CorpTurnTrial = {
  evaluate: (input: CorpTurnInput) => CorpAllocationValues;
  capture: (receipt: {
    input: CorpTurnInput;
    values: CorpAllocationValues;
    confirmed: "central" | "score";
  }) => void;
};

// Compare outcomes of the turn, independently of planner scores and action order.
// Full rez is a conditional stress budget. It is not a forced payment.
export function evaluateCorpTurn(input: CorpTurnInput): CorpAllocationValues {
  function value(line: CorpTurnRoute) {
    const a = line.agenda;
    const coverage = Number(line.hq > 0) + Number(line.rd > 0);
    const liquidity = line.afterRez - (a?.requiredBeforeNextTurn ?? 0);
    const window = a ? (a.protected && a.onTime ? a.points + 1 : -a.points) : 0;
    return (
      coverage +
      window +
      Math.min(0, liquidity) +
      0.1 * Math.min(3, Math.max(0, liquidity))
    );
  }
  return { central: value(input.central), score: value(input.score) };
}
