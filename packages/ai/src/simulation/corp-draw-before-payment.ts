import type { CorpTurnStep } from "@netgrid/engine";
import { exactCostDimension } from "../runtime/action-cost";
import type { drawnIncome } from "./corp-draw-income";
import {
  compareFinalClick,
  drawOptions,
  priceProtectionDraw,
  type DrawOptions,
} from "./corp-draw-linear";
import {
  extraCredit,
  projectCredit,
  type CreditOrigin,
} from "./corp-draw-remaining-click";
import { assessDrawWindow, type DrawProject } from "./corp-draw-runner-window";
import type { ordinaryDrawSamples } from "./corp-draw-samples";

type Samples = ReturnType<typeof ordinaryDrawSamples>;
type Branch = NonNullable<Samples[number]["branch"]>;
type Funded = NonNullable<ReturnType<Branch["afterCredit"]>>;
type Step = Extract<CorpTurnStep, { known: true }>;
type Value = ReturnType<typeof priceProtectionDraw>;
type Goal = NonNullable<DrawOptions[number]["before"]>;
type Lane = DrawOptions[number]["lane"];
type Probe = {
  before: Goal;
  status:
    | "already_offered"
    | "no_time"
    | "no_credit"
    | "not_offered"
    | "opened"
    | "open";
  options: DrawOptions;
  reason?: string;
  cost?: number;
  gross?: number;
  cashAfter?: number;
  clicksLeft?: number;
};
const skip = (
  before: Goal,
  status: "already_offered" | "no_time" | "no_credit" | "not_offered",
): Probe => ({ before, status, options: [] });
function unresolved(before: Goal, lane: Lane, reason: string): Probe {
  return {
    before,
    status: "open",
    reason,
    options: [
      { lane, price: { status: "open", reason }, extraCredit: true, before },
    ],
  };
}
function opened(
  before: Goal,
  cost: number,
  options: DrawOptions,
  details: { gross?: number; cashAfter?: number; clicksLeft?: number } = {},
): Probe {
  if (!options.length) throw Error("corp_draw:empty_prepaid_path");
  return {
    before,
    status: "opened",
    cost,
    ...details,
    options: options.map((o) => ({ ...o, extraCredit: true, before })),
  };
}

// The project might still be in hand after the initial credit or draw.
// A second order of two already offered actions earns no additional option.
function agenda(
  project: DrawProject,
  origin: CreditOrigin,
  lane: "keep" | "credit",
  drawn?: string,
): Probe {
  const prior =
    "forecast" in origin
      ? origin.view.legalActions.some(
          (a) =>
            a.type === "install_card" &&
            a.source === project.agenda &&
            a.payload?.serverId === project.target &&
            a.expiresAtStateVersion === origin.view.stateVersion,
        )
      : origin.continuations.some(
          (a) =>
            a.type === "install_card" &&
            a.source === project.agenda &&
            a.server === project.target,
        );
  if (prior) return skip("agenda", "already_offered");
  if (origin.view.own.clicks < 2) return skip("agenda", "no_time");
  const cash = projectCredit(origin);
  if (cash.status === "absent") return skip("agenda", "no_credit");
  if (cash.status === "open") return unresolved("agenda", lane, cash.reason);
  const offers = cash.step.continuations.filter(
    (a) =>
      a.type === "install_card" &&
      a.source === project.agenda &&
      a.server === project.target,
  );
  if (!offers.length) return skip("agenda", "not_offered");
  if (offers.length !== 1)
    return unresolved("agenda", lane, "ambiguous_agenda");
  const move = offers[0]!;
  const step = move.project();
  if (!step.known) return unresolved("agenda", lane, step.reason);
  if (step.terminal) return unresolved("agenda", lane, "terminal");
  const path = assessDrawWindow(
    project,
    step.runnerWindow,
    step.view.own.clicks,
    drawn ? { id: drawn, installedAt: null } : undefined,
  );
  return opened("agenda", move.credits, drawOptions(lane, path), {
    cashAfter: step.view.own.credits,
    clicksLeft: step.view.own.clicks,
  });
}

type Evaluate = {
  operations: ReadonlySet<number>;
  install: (branch: Funded, id: string) => DrawOptions;
  income: (branch: Funded, id: string) => ReturnType<typeof drawnIncome>;
};

function drawnCard(
  project: DrawProject,
  branch: Branch,
  id: string,
  before: "ice" | "operation",
  evaluate: Evaluate,
): Probe {
  const lane = before === "ice" ? "install" : "play_operation";
  const { input, forecast } = branch;
  const { own } = input.playerView;
  if (own.clicks < 2) return skip(before, "no_time");
  const cash = projectCredit({ view: input.playerView, forecast });
  if (cash.status === "absent") return skip(before, "no_credit");
  if (cash.status === "open") return unresolved(before, lane, cash.reason);
  if (!cash.action) throw Error("corp_draw:missing_credit_action");
  const paid = branch.afterCredit(cash.action);
  if (!paid || paid.forecast.version !== cash.step.view.stateVersion)
    return unresolved(before, lane, "early_credit_effect");
  const offers = paid.input.legalActions.filter(
    (a) =>
      a.source === id &&
      (before === "ice"
        ? a.type === "install_card" &&
          a.payload?.placement === "ice" &&
          a.payload.serverId === project.target
        : a.type === "play_operation"),
  );
  if (!offers.length) return skip(before, "not_offered");
  const action = offers[0]!;
  if (
    offers.length !== 1 ||
    cash.step.continuations.filter((o) => o.matches(action)).length !== 1
  )
    return unresolved(before, lane, "early_offer_binding");
  const price = exactCostDimension(action, "credits"),
    clicks = exactCostDimension(action, "clicks");
  if (
    price.status !== "known" ||
    clicks.status !== "known" ||
    clicks.value < 1 ||
    price.value > paid.input.playerView.own.credits ||
    clicks.value > paid.input.playerView.own.clicks
  )
    return unresolved(before, lane, "early_offer_cost");
  if (before === "ice") {
    return opened(before, price.value, evaluate.install(paid, id), {
      cashAfter: paid.input.playerView.own.credits - price.value,
      clicksLeft: paid.input.playerView.own.clicks - clicks.value,
    });
  }
  const op = evaluate.income(paid, id);
  if (!op || op.status !== "known")
    return unresolved(before, lane, op?.reason ?? "missing_operation");
  // The single free credit has been spent. In particular, never take the
  // withCredit variant again after a redraw or an installation.
  return opened(before, price.value, op.options, {
    gross: op.gross,
    cashAfter: op.cashAfter,
    clicksLeft: op.clicksLeft,
  });
}

function summarize(
  probes: Probe[],
  old: Value["credit"],
  now: Value["credit"],
) {
  const gain =
    old.status === "known" && now.status === "known"
      ? now.total - old.total
      : null;
  return { probes, choice: now, gain };
}

// A normal three-click start has one further cash-only route per entry:
// gain/gain/gain or draw/gain/gain. All shorter prefixes already compete.
// Include both, also in the control without the newly payable actions.
function cashControl(
  project: DrawProject,
  inHand: boolean,
  first: Step | undefined,
  samples: readonly Samples[number][],
  prior: Value,
  extended: Value,
) {
  if (project.input.playerView.own.clicks !== 3 || !first) return null;
  function two(
    origin: CreditOrigin,
    lane: "credit" | "keep",
    id?: string,
  ): DrawOptions {
    const one = projectCredit(origin);
    if (one.status === "absent") return [];
    const quotes =
      one.status === "open"
        ? [one]
        : extraCredit(
            project,
            one.step,
            inHand ? "hq" : "fort",
            id ? { id, installedAt: null } : undefined,
          );
    return compareFinalClick(lane, [], quotes).withCredit.map((o) => ({
      ...o,
      secondCredit: true,
    }));
  }
  const credit = two(first, "credit");
  const drawn = samples.map(({ branch, id }) =>
    branch
      ? two(
          { view: branch.input.playerView, forecast: branch.forecast },
          "keep",
          id,
        )
      : [],
  );
  function compare(value: Value) {
    const row = priceProtectionDraw(
      value.remaining,
      [...value.creditOptions, ...credit],
      value.cases.map(({ definitionId, copies, options }, i) => ({
        definitionId,
        copies,
        options: [...options, ...drawn[i]!],
      })),
    );
    const { cases: _cases, creditOptions: _offers, ...summary } = row;
    return summary;
  }
  const without = compare(prior);
  const withPayment = compare(extended);
  return {
    withoutPayment: without,
    withPayment,
    change:
      without.status === "known" && withPayment.status === "known"
        ? withPayment.margin - without.margin
        : null,
  };
}

// Only append actions missing before the credit. Re-optimize each visible
// outcome first, and weight the original draw population exactly once.
export function compareBeforePayment(
  project: DrawProject,
  inHand: boolean,
  first: Step | undefined,
  samples: readonly Samples[number][],
  previous: Value,
  evaluate: Evaluate,
) {
  const cash = inHand && first ? [agenda(project, first, "credit")] : [];
  const byCard = previous.cases.map(({ definitionId, options }, i) => {
    const sample = samples[i]!;
    if (sample.definitionId !== definitionId)
      throw Error("corp_draw:early_population");
    const { branch, id, isIce } = sample;
    const probes: Probe[] = [];
    if (!branch) return probes;
    if (inHand)
      probes.push(
        agenda(
          project,
          { view: branch.input.playerView, forecast: branch.forecast },
          "keep",
          id,
        ),
      );
    const goal = isIce ? "ice" : "operation";
    if (isIce || evaluate.operations.has(definitionId)) {
      const offered = options.some(
        (o) => o.lane === (isIce ? "install" : "play_operation"),
      );
      probes.push(
        offered
          ? skip(goal, "already_offered")
          : drawnCard(project, branch, id, goal, evaluate),
      );
    }
    return probes;
  });
  const result = priceProtectionDraw(
    previous.remaining,
    [...previous.creditOptions, ...cash.flatMap((p) => p.options)],
    previous.cases.map(({ definitionId, copies, options }, i) => ({
      definitionId,
      copies,
      options: [...options, ...byCard[i]!.flatMap((p) => p.options)],
    })),
  );
  const { creditOptions: _offers, cases, credit, ...score } = result;
  const known = previous.status === "known" && result.status === "known";
  const beforePayment = {
    ...score,
    credit: summarize(cash, previous.credit, credit),
    cashControl: cashControl(project, inHand, first, samples, previous, result),
    cases: cases.map(({ definitionId, copies, choice }, i) => ({
      definitionId,
      copies,
      ...summarize(byCard[i]!, previous.cases[i]!.choice, choice),
    })),
    drawGain: known ? result.draw - previous.draw : null,
    change: known ? result.margin - previous.margin : null,
  };
  return { beforePayment, portfolio: result };
}
