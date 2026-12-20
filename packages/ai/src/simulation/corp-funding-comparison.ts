import type { CorpTurnForecast } from "@netgrid/engine";
import {
  agendaLastClick,
  protectedInTime,
  type FundingRoute as Route,
} from "./corp-agenda-last-click";
import type { compareBeforePayment } from "./corp-draw-before-payment";
import {
  bestDrawOption,
  drawOptions,
  priceProtectionDraw,
  type DrawOptions,
} from "./corp-draw-linear";
import type { DrawProject } from "./corp-draw-runner-window";
import type { ordinaryDrawSamples } from "./corp-draw-samples";
import {
  fixedIncome,
  fundingPaths,
  type FundingPath,
} from "./corp-funding-paths";

type Sample = ReturnType<typeof ordinaryDrawSamples>[number];
type Value = ReturnType<typeof priceProtectionDraw>;
type Previous = ReturnType<typeof compareBeforePayment>;

function routes(
  paths: FundingPath[],
  previous: DrawOptions,
  mixed = false,
): Route[] {
  const options = paths.flatMap(({ quote, ...path }) =>
    drawOptions("funding", { status: "reached", linear: quote }).map((o) => ({
      ...o,
      ...path,
    })),
  );
  // A mixed operation commits to its whole distribution before the next
  // reveal. Its private redraw policy and any unresolved controls survive.
  const conditional = previous
    .filter(
      (o) =>
        o.price.status !== "known" || (mixed && o.lane === "play_operation"),
    )
    .map((o) => ({ ...o, steps: null }));
  return [...options, ...conditional];
}

function summary(choice: Value["credit"], options: Route[]) {
  if (choice.status === "open")
    return { ...choice, count: options.length, leaders: [] };
  const { leaders, ...score } = choice;
  return {
    ...score,
    count: options.length,
    leaders: leaders.map(({ index }) => options[index]!),
  };
}

// All descendants share the exact first receipt. Retain the winning
// continuations by index so even physical copies with equal prices stay distinct.
function entryPoints(
  direct: Route[],
  best: Value["credit"],
  maximum: DrawProject["maximum"],
) {
  const starts = new Map<FundingPath["steps"][number], number[]>();
  direct.forEach(({ steps }, index) => {
    const step = steps?.[0];
    if (!step) return;
    const group = starts.get(step);
    if (group) group.push(index);
    else starts.set(step, [index]);
  });
  return [...starts].map(([first, indices]) => {
    const options = indices.map((i) => direct[i]!);
    const choice = bestDrawOption(options);
    if (choice.status === "open") return { first, ...choice };
    const timely = options.filter(
      ({ price }) =>
        price.status === "known" &&
        price.at === "fort" &&
        price.kind !== "none",
    );
    const protection = timely.map((o) => protectedInTime(o, maximum));
    return {
      first,
      status: choice.status,
      total: choice.total,
      affordable: timely.length > 0,
      protectedInTime: protection.includes(true)
        ? true
        : protection.includes(null)
          ? null
          : false,
      behind: best.status === "known" ? best.total - choice.total : null,
      leaders: choice.leaders.map(({ index }) => indices[index]!),
    };
  });
}

// Choose among executable known starts, or draw once and choose anew in
// each resulting position. Paths and defense sets are choices, never weights.
export function compareFundingRoutes(
  project: DrawProject,
  forecast: CorpTurnForecast,
  samples: readonly Sample[],
  previous: Previous,
) {
  const { portfolio, beforePayment } = previous;
  const direct = routes(
    fundingPaths(project, project.input, forecast),
    portfolio.creditOptions,
  );
  const groups = samples.map(({ definitionId, copies, branch, id }, i) => {
    const prior = portfolio.cases[i];
    if (
      !prior ||
      prior.definitionId !== definitionId ||
      prior.copies !== copies
    )
      throw Error("corp_funding:population");
    const paths = branch
      ? fundingPaths(project, branch.input, branch.forecast, id)
      : [];
    const revealed = branch?.input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === id,
    );
    const mixed = revealed?.type === "operation" && !fixedIncome(revealed);
    return {
      definitionId,
      copies,
      options: routes(paths, prior.options, mixed),
    };
  });
  const result = priceProtectionDraw(portfolio.remaining, direct, groups);
  const baseline = beforePayment.cashControl?.withPayment ?? portfolio;
  const measured = baseline.status === "known" && result.status === "known";
  const label = (p: Value["preference"]) =>
    p === "gain_credit" ? ("direct" as const) : p;
  return {
    remaining: result.remaining,
    covered: result.covered,
    quoted: result.quoted,
    direct: {
      ...summary(result.credit, direct),
      starts: entryPoints(direct, result.credit, project.maximum),
      lastClick: agendaLastClick(direct, project.maximum),
      options: direct,
    },
    cases: result.cases.map(({ definitionId, copies, choice }, i) => ({
      definitionId,
      copies,
      ...summary(choice, groups[i]!.options),
    })),
    draw: result.draw,
    margin: result.margin,
    preference: label(result.preference),
    directGain:
      result.credit.status === "known" && baseline.credit.status === "known"
        ? result.credit.total - baseline.credit.total
        : null,
    drawGain: measured ? result.draw - baseline.draw : null,
    change: measured ? result.margin - baseline.margin : null,
    ...(result.status === "known"
      ? {
          status: result.status,
          contributions: result.contributions,
          withoutThreat: {
            margin: result.withoutThreat.margin,
            preference: label(result.withoutThreat.preference),
          },
        }
      : { status: result.status, reason: result.reason }),
  };
}
