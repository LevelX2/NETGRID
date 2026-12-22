import type { CorpTurnForecast, CorpTurnStep } from "@netgrid/engine";
import type { AiPlayerView } from "@netgrid/shared";
import { compareBeforePayment } from "./corp-draw-before-payment";
import { compareFundingRoutes } from "./corp-funding-comparison";
import {
  compareIncome,
  drawnIncome,
  type IncomeCase,
  type Redraw,
} from "./corp-draw-income";
import { agendaOfferBehindIce } from "../plans/corp-agenda-after-ice";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import type { ordinaryDrawSamples } from "./corp-draw-samples";
import {
  drawOptions,
  priceProtectionDraw,
  compareFinalClick,
  type DrawQuote,
  type ClickComparison,
} from "./corp-draw-linear";
import {
  extraCredit,
  projectCredit,
  type CreditOrigin,
} from "./corp-draw-remaining-click";
import {
  assessDrawWindow,
  remainingAgendaInHq,
  unavailable,
  type DrawProject,
} from "./corp-draw-runner-window";

type Sample = ReturnType<typeof ordinaryDrawSamples>[number];
type Branch = Pick<
  NonNullable<Sample["branch"]>,
  "input" | "forecast" | "redraw"
>;
type Outcome = ReturnType<typeof assessDrawWindow>;
const absent = () => ({
  status: "unreachable" as const,
  reason: "no_ice_offer" as const,
});
type Path = (
  | Outcome
  | ReturnType<typeof absent>
  | ReturnType<typeof missingAgenda>
) & { hold?: DrawQuote; extra?: DrawQuote[] };

function alternatives(
  lane: Parameters<typeof drawOptions>[0],
  path: Path,
): ClickComparison {
  return compareFinalClick(
    lane,
    drawOptions(lane, path, path.hold),
    path.extra ?? [],
  );
}

function finish(
  project: DrawProject,
  step: CorpTurnStep,
  drawn?: { id: string; installedAt: string | null },
): Path {
  if (!step.known) return unavailable(step.reason);
  if (step.terminal) return unavailable("terminal");
  return {
    ...assessDrawWindow(
      project,
      step.runnerWindow,
      step.view.own.clicks,
      drawn,
    ),
    extra: extraCredit(project, step, "fort", drawn),
  };
}

function missingAgenda(project: DrawProject, origin: CreditOrigin) {
  const clicks = origin.view.own.clicks;
  const window =
    "forecast" in origin ? origin.forecast.wait() : origin.runnerWindow;
  return {
    status: "unreachable" as const,
    reason:
      clicks === 0
        ? ("no_agenda_click" as const)
        : ("no_agenda_offer" as const),
    ...remainingAgendaInHq(project, window, clicks),
    extra: extraCredit(project, origin, "hq"),
  };
}

// A legal placement adds a route. Keeping the same agenda in HQ remains an
// alternative, with its own opportunity to spend a click before turn end.
function placement(
  project: DrawProject,
  origin: CreditOrigin,
  placed?: Path,
): Path {
  const hand = missingAgenda(project, origin);
  if (!placed) return hand;
  return {
    ...placed,
    hold: hand.linear,
    extra: [...(placed.extra ?? []), ...hand.extra],
  };
}

function afterCash(
  project: DrawProject,
  cash: Extract<CorpTurnStep, { known: true }>,
  inHand: boolean,
): Path {
  if (!inHand) return finish(project, cash);
  const moves = cash.continuations.filter(
    (a) =>
      a.type === "install_card" &&
      a.source === project.agenda &&
      a.server === project.target,
  );
  if (moves.length > 1) return unavailable("ambiguous_agenda");
  return placement(
    project,
    cash,
    moves.length ? finish(project, moves[0]!.project()) : undefined,
  );
}

function installs(view: AiPlayerView, source: string, site: string) {
  return view.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === site &&
      a.expiresAtStateVersion === view.stateVersion,
  );
}

function keep(
  project: DrawProject,
  view: AiPlayerView,
  forecast: CorpTurnForecast,
  id: string | undefined,
  inHand: boolean,
): Path {
  const drawn = id ? { id, installedAt: null } : undefined;
  const clicks = view.own.clicks;
  const origin = { view, forecast };
  if (!inHand)
    return {
      ...assessDrawWindow(project, forecast.wait(), clicks, drawn),
      extra: extraCredit(project, origin, "fort", drawn),
    };
  const offers = installs(view, project.agenda, project.target);
  if (offers.length > 1) return unavailable("ambiguous_agenda");
  return placement(
    project,
    origin,
    offers.length
      ? finish(project, forecast.start(offers[0]!.actionId), drawn)
      : undefined,
  );
}

// The operation has been played before these cards were observed. If keeping
// the agenda would overflow HQ, price each native discard that retains it.
function afterRedraw(project: DrawProject, result: Redraw, inHand: boolean) {
  const { view, forecast, discard } = result;
  const { own } = view;
  if (own.gripOrHq.length !== own.maxHandSize + 1) {
    const path = keep(project, view, forecast, undefined, inHand);
    return alternatives("play_operation", path);
  }
  const options = discard(inHand ? project.agenda : undefined).flatMap(
    (window) => {
      if (!inHand)
        return drawOptions(
          "play_operation",
          assessDrawWindow(project, window, own.clicks),
        );
      const { linear } = remainingAgendaInHq(project, window, own.clicks);
      return drawOptions("play_operation", { status: "reached", linear });
    },
  );
  const extra = extraCredit(project, result, inHand ? "hq" : "fort");
  if (inHand) {
    const offers = installs(view, project.agenda, project.target);
    if (offers.length > 1)
      return alternatives("play_operation", unavailable("ambiguous_agenda"));
    if (offers.length) {
      const placed = finish(project, forecast.start(offers[0]!.actionId));
      options.push(...drawOptions("play_operation", placed));
      if (placed.extra) extra.push(...placed.extra);
    }
  }
  return compareFinalClick("play_operation", options, extra);
}

function install(
  project: DrawProject,
  branch: Branch,
  id: string,
  inHand: boolean,
): Path {
  const offers = installs(branch.input.playerView, id, project.target).filter(
    (a) => a.payload?.placement === "ice",
  );
  if (!offers.length) return absent();
  if (offers.length !== 1) return unavailable("ambiguous_ice");
  const action = offers[0]!;
  const ice = branch.forecast.start(action.actionId);
  if (!ice.known) return unavailable(ice.reason);
  if (ice.terminal) return unavailable("terminal");
  const { fort, move } = agendaOfferBehindIce(
    branch.input,
    action,
    ice.view,
    ice.continuations,
    project.agenda,
  );
  const drawn = { id, installedAt: fort };
  if (!inHand) return finish(project, ice, drawn);
  return placement(
    project,
    ice,
    move ? finish(project, move.project(), drawn) : undefined,
  );
}

// Keep the raw access comparison separate. The price and its alternatives
// appear once in the linear section, never in the chooser's funding input.
function facts(path: Path) {
  if (path.status === "open") return unavailable(path.reason);
  if (path.status === "unreachable" && path.reason === "no_ice_offer")
    return absent();
  const { linear: _linear, hold: _hold, extra: _extra, ...rest } = path;
  return rest;
}

// Each difference is conditional on one attack at the given destination.
// Positive accessReduction favors installation. A positive HQ delta is a cost.
// An absent agenda never gets the access probability of an empty fort.
function compare(withIce: Path, other: Path) {
  if (withIce.status !== "reached" || other.status !== "reached") return null;
  return {
    accessReduction:
      withIce.defense.status === "known" && other.defense.status === "known"
        ? other.defense.access - withIce.defense.access
        : null,
    reservedAccessReduction:
      withIce.scoring.status === "known" && other.scoring.status === "known"
        ? other.scoring.access - withIce.scoring.access
        : null,
    hqExpectedIncrease:
      withIce.hq.status === "known" && other.hq.status === "known"
        ? withIce.hq.expectedPoints - other.hq.expectedPoints
        : null,
    extraClicks: other.clicksLeft - withIce.clicksLeft,
    extraCreditsBeforeRez: other.credits - withIce.credits,
  };
}

// Read-only evidence. The same drawn copy belongs to both paths, even if the
// cheaper prefilter called it short or unhelpful. The +1 starts before drawing.
export function compareDrawWindows(
  project: DrawProject,
  forecast: CorpTurnForecast,
  samples: readonly Sample[],
) {
  const { input, agenda, target } = project;
  const view = input.playerView;
  const inHand = view.own.gripOrHq.some(
    (c) => c.instanceId === agenda && c.type === "agenda",
  );
  const installed = view.servers.some(
    (s) =>
      s.id === target &&
      visibleInstalledRoot(s).some(
        (c) => c.instanceId === agenda && c.type === "agenda",
      ),
  );
  if (
    inHand === installed ||
    forecast.version !== view.stateVersion ||
    input.side !== "corp"
  )
    throw Error("corp_draw:comparison_binding");

  const cash = projectCredit({
    view: { ...view, legalActions: input.legalActions },
    forecast,
  });
  const credit: Path =
    cash.status === "known"
      ? afterCash(project, cash.step, inHand)
      : cash.status === "open"
        ? cash
        : unavailable("credit_offer");
  function incomeFor(branch: Branch, id: string) {
    return drawnIncome(
      branch,
      id,
      (step) =>
        alternatives("play_operation", afterCash(project, step, inHand)),
      (result) => afterRedraw(project, result, inHand),
    );
  }
  let copiesSeen = 0;
  const definitions = new Set<number>();
  const groups: Parameters<typeof priceProtectionDraw>[2][number][] = [];
  const operations: IncomeCase[] = [];
  const extended: typeof groups = [];
  const cases = samples.flatMap(
    ({ branch, id, definitionId, copies, isIce }) => {
      if (
        !Number.isSafeInteger(copies) ||
        copies < 1 ||
        (copiesSeen += copies) > view.own.stackOrRdCount ||
        definitions.has(definitionId) ||
        (branch &&
          (branch.input.matchId !== input.matchId ||
            branch.forecast.version !== view.stateVersion + 1 ||
            branch.input.playerView.stateVersion !== branch.forecast.version ||
            !branch.input.playerView.own.gripOrHq.some(
              (c) =>
                c.known &&
                c.instanceId === id &&
                c.definitionId === definitionId &&
                (c.type === "ice") === isIce,
            )))
      )
        throw Error("corp_draw:sample_binding");
      definitions.add(definitionId);
      const withoutIce: Path = branch
        ? keep(project, branch.input.playerView, branch.forecast, id, inHand)
        : unavailable("draw_boundary");
      const { options, withCredit } = alternatives("keep", withoutIce);
      groups.push({ definitionId, copies, options });
      extended.push({ definitionId, copies, options: withCredit });
      if (!isIce) {
        if (branch) {
          const income = incomeFor(branch, id);
          if (income) {
            const { withCredit: afterPlay, ...details } = income;
            operations.push({ definitionId, copies, ...details });
            withCredit.push(...afterPlay);
          }
        }
        return [];
      }
      const withIce: Path = branch
        ? install(project, branch, id, inHand)
        : unavailable("draw_boundary");
      const installed = alternatives("install", withIce);
      options.push(...installed.options);
      withCredit.push(...installed.withCredit);
      const vsKeep = compare(withIce, withoutIce);
      return [
        {
          definitionId,
          copies,
          withIce: facts(withIce),
          withoutIce: facts(withoutIce),
          vsKeep,
          vsCredit: compare(withIce, credit),
        },
      ];
    },
  );
  function tally(metric: "accessReduction" | "reservedAccessReduction") {
    const counts = {
      improved: 0,
      unchanged: 0,
      worse: 0,
      unreachable: 0,
      open: 0,
    };
    for (const { withIce, withoutIce, vsKeep, copies } of cases) {
      const delta = vsKeep?.[metric];
      if (
        withIce.status === "unreachable" ||
        withoutIce.status === "unreachable"
      )
        counts.unreachable += copies;
      else if (delta == null) counts.open += copies;
      else if (delta > 0) counts.improved += copies;
      else if (delta < 0) counts.worse += copies;
      else counts.unchanged += copies;
    }
    return counts;
  }
  const moneyPaths = alternatives("credit", credit);
  const remaining = view.own.stackOrRdCount;
  const linear = priceProtectionDraw(remaining, moneyPaths.options, groups);
  const income = compareIncome(linear, operations);
  const additional = priceProtectionDraw(
    remaining,
    moneyPaths.withCredit,
    extended,
  );
  const measured = income.status === "known" && additional.status === "known";
  const prior = compareBeforePayment(
    project,
    inHand,
    cash.status === "known" ? cash.step : undefined,
    samples,
    additional,
    {
      operations: new Set(operations.map((o) => o.definitionId)),
      install: (branch, id) =>
        alternatives("install", install(project, branch, id, inHand)).options,
      income: incomeFor,
    },
  );
  return {
    index: input.actionNumber,
    version: view.stateVersion,
    target,
    installed,
    remaining: view.own.stackOrRdCount,
    credit: facts(credit),
    otherCards:
      view.own.stackOrRdCount - cases.reduce((n, c) => n + c.copies, 0),
    linear,
    income,
    remainingClicks: {
      ...additional,
      creditGain:
        additional.credit.status === "known" && linear.credit.status === "known"
          ? additional.credit.total - linear.credit.total
          : null,
      drawGain: measured ? additional.draw - income.draw : null,
      change: measured ? additional.margin - income.margin : null,
    },
    beforePayment: prior.beforePayment,
    financing: compareFundingRoutes(project, forecast, samples, prior),
    counts: tally("accessReduction"),
    reservedCounts: tally("reservedAccessReduction"),
    cases,
  };
}
export type DrawComparison = ReturnType<typeof compareDrawWindows>;
