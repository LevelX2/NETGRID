import type {
  AiDecisionInput,
  CorpRunnerWindowRiskProjection,
} from "@netgrid/shared";
import { linearResources } from "./corp-linear-comparison";
import type { RunEconomy, RunLine } from "../corp/defense/agenda-run-economy";
import {
  reviewOuterRez,
  successfulRunIncome,
} from "../corp/defense/run-payment-review";

type Windows = WeakMap<object, CorpRunnerWindowRiskProjection>;
type Option = {
  outlook?: {
    stop: string;
    steps: readonly { type: string }[];
    after: {
      cash: number;
      free: number;
      ice: number;
      defenseBudget?: { eligible: readonly string[] };
      attack: {
        maximum: number;
        terminal: boolean;
        exposure: number;
        rez: number;
      } | null;
    };
  };
};
type Row = { index: number; runEconomy?: RunReview };
type End = NonNullable<Option["outlook"]>["after"];

function compareCapacity(
  current: End,
  base: End,
  line?: RunLine,
  other?: RunLine,
) {
  const x = current.attack!,
    y = base.attack!;
  const trade = {
    corpCashCost: base.cash - current.cash,
    extraReserve: x.rez - y.rez,
    corpFreeCost: base.free - current.free,
  };
  if (!line || !other) return { ...trade, effect: "no_common_breach" as const };
  const credits = other.creditsLeft - line.creditsLeft;
  const clicks = other.clicksLeft - line.clicksLeft;
  const riskChanged =
    x.terminal !== y.terminal ||
    x.maximum !== y.maximum ||
    x.exposure !== y.exposure;
  const a = line.steps[0]!,
    b = other.steps[0]!;
  // The actual loss of an attack is already priced in the agenda bound.
  const effect = riskChanged
    ? "risk_already_priced"
    : a.depth !== b.depth ||
        a.consumed.length ||
        b.consumed.length ||
        a.disabled.length ||
        b.disabled.length ||
        a.pools ||
        b.pools ||
        a.runOnlySpent !== 0 ||
        b.runOnlySpent !== 0 ||
        a.lastRunOnly !== b.lastRunOnly
      ? "different_resources"
      : !credits && !clicks
        ? "same_capacity"
        : credits >= 0 && clicks >= 0
          ? "less_runner_capacity"
          : credits <= 0 && clicks <= 0
            ? "more_runner_capacity"
            : "cash_time_trade";
  return {
    ...trade,
    runnerCreditsLost: credits,
    runnerClicksLost: clicks,
    effect,
  };
}

export type RunReview = {
  mode: "observation";
  rezScenarios?: RunEconomy["rezScenarios"];
  startingCredits: number;
  startingClicks: number;
  twoClickCash?: number;
  successfulRunEndIncome: number | null;
  maximum?: RunLine;
  exposure?: RunLine;
  uncertain: boolean;
  direct: RunLine[];
  repeatedRd?: RunLine;
  repeated?: RunEconomy["repeated"];
  versusCredit?: {
    index: number;
    rd: ReturnType<typeof compareCapacity>;
  };
  outerRez?: ReturnType<typeof reviewOuterRez>;
};

// Compare the cost of the same two breaches against taking credits.
// The point bound already prices denied access. Price only incremental
// cash on unchanged exposure, once for the strongest measured pressure.
export function sustainedPressure(
  base: RunEconomy,
  end: RunEconomy,
  income: number | null,
) {
  if (income === null || base.uncertain || end.uncertain ||
      base.startingCredits !== end.startingCredits ||
      base.startingClicks !== end.startingClicks) return;
  let best;
  for (const pair of end.repeated ?? []) {
    const prior = base.repeated?.find(s => s.target === pair.target);
    if (!prior) continue;
    const net = (p: typeof pair) => Math.max(0, p.first + p.second - 2 * income);
    const spent = net(pair) - net(prior);
    if (spent <= 0 || !pair.second) continue;
    // Cash above the existing liquidity horizon has no additional price.
    const value = linearResources(spent, 0, 0).liquidity;
    if (!best || value > best.value) best = { prior, pair, income, value };
  }
  return best;
}

// Private, conditional on attacking. Do not feed this evidence back into
// the attack estimator, the committed plan, or the Runner's action list.
export function reviewRunEconomy(
  input: AiDecisionInput,
  rows: Row[],
  options: readonly Option[],
  windows: Windows,
  runs: WeakMap<CorpRunnerWindowRiskProjection, RunEconomy>,
) {
  const measured = rows.flatMap((row) => {
    const { index } = row;
    const o = options[index]!.outlook;
    if (o?.stop !== "turn_complete" || !o.after.attack) return [];
    const window = windows.get(o.after);
    if (!window?.complete) return [];
    const report = runs.get(window);
    return report ? [{ row, index, o, window, report }] : [];
  });
  const money = measured.filter(({ o }) =>
    o.steps.every((s) => s.type === "gain_credit"),
  );
  const baseline = money.length === 1 ? money[0] : undefined;
  for (const { row, index, o, window, report } of measured) {
    const { direct, directRd, ...bounds } = report;
    const rig = window.projectedView.opponent.rig;
    const income = successfulRunIncome(rig);
    const outer = window.projectedView.servers
      .find((s) => s.id === "rd")
      ?.ice.at(-1);
    const timing =
      outer &&
      !outer.rezzed &&
      !input.playerView.servers.some((s) =>
        s.ice.some((c) => c.instanceId === outer.instanceId),
      )
        ? reviewOuterRez(
            input,
            window,
            report,
            outer.instanceId,
            o.after.defenseBudget?.eligible,
            income,
          )
        : undefined;
    const other = baseline?.report;
    row.runEconomy = {
      mode: "observation",
      ...bounds,
      successfulRunEndIncome: income,
      direct: [...direct.values()],
      ...(timing ? { outerRez: timing } : {}),
      ...(baseline &&
      other &&
      baseline.index !== index &&
      !report.uncertain &&
      !other.uncertain &&
      report.startingCredits === other.startingCredits &&
      report.startingClicks === other.startingClicks
        ? {
            versusCredit: {
              index: baseline.index,
              rd: compareCapacity(
                o.after,
                baseline.o.after,
                directRd,
                other.directRd,
              ),
            },
          }
        : {}),
    };
  }
}
