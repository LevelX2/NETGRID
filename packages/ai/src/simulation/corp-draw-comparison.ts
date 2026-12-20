import type { CorpTurnForecast, CorpTurnStep } from "@netgrid/engine";
import type { PlayerView } from "@netgrid/shared";
import {
  compareIncome,
  drawnIncome,
  type IncomeCase,
  type Redraw,
} from "./corp-draw-income";
import { agendaOfferBehindIce } from "../plans/corp-agenda-after-ice";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import type { ordinaryDrawSamples } from "./corp-draw-samples";
import { drawOptions, priceProtectionDraw } from "./corp-draw-linear";
import {
  assessDrawWindow,
  remainingAgendaInHq,
  unavailable,
  type DrawProject,
} from "./corp-draw-runner-window";

type Sample = ReturnType<typeof ordinaryDrawSamples>[number];
type Branch = NonNullable<Sample["branch"]>;
type Outcome = ReturnType<typeof assessDrawWindow>;
const absent = () => ({
  status: "unreachable" as const,
  reason: "no_ice_offer" as const,
});
type Path = (
  | Outcome
  | ReturnType<typeof absent>
  | ReturnType<typeof missingAgenda>
) & { hold?: ReturnType<typeof remainingAgendaInHq>["linear"] };

function finish(
  project: DrawProject,
  step: CorpTurnStep,
  drawn?: { id: string; installedAt: string | null },
): Path {
  if (!step.known) return unavailable(step.reason);
  if (step.terminal) return unavailable("terminal");
  return assessDrawWindow(
    project,
    step.runnerWindow,
    step.view.own.clicks,
    drawn,
  );
}

function missingAgenda(
  project: DrawProject,
  clicks: number,
  window: ReturnType<CorpTurnForecast["wait"]>,
) {
  return {
    status: "unreachable" as const,
    reason:
      clicks === 0
        ? ("no_agenda_click" as const)
        : ("no_agenda_offer" as const),
    ...remainingAgendaInHq(project, window, clicks),
  };
}

function money(
  project: DrawProject,
  forecast: CorpTurnForecast,
  inHand: boolean,
): Path {
  const view = project.input.playerView;
  const offers = project.input.legalActions.filter(
    (a) =>
      a.type === "gain_credit" &&
      a.source === "basic_action" &&
      a.side === "corp" &&
      a.timingPoint === "corp_action.main" &&
      a.expiresAtStateVersion === forecast.version,
  );
  if (offers.length !== 1) return unavailable("credit_offer");
  const cash = forecast.start(offers[0]!.actionId);
  if (!cash.known) return unavailable(cash.reason);
  if (
    cash.terminal ||
    cash.view.own.credits !== view.own.credits + 1 ||
    cash.view.own.clicks !== view.own.clicks - 1 ||
    cash.view.own.gripOrHq.length !== view.own.gripOrHq.length ||
    cash.view.own.stackOrRdCount !== view.own.stackOrRdCount
  )
    return unavailable("credit_effect");
  return afterCash(project, cash, inHand);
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
  return moves.length
    ? {
        ...finish(project, moves[0]!.project()),
        hold: remainingAgendaInHq(
          project,
          cash.runnerWindow,
          cash.view.own.clicks,
        ).linear,
      }
    : missingAgenda(project, cash.view.own.clicks, cash.runnerWindow);
}

function installs(view: PlayerView, source: string, site: string) {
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
  view: PlayerView,
  forecast: CorpTurnForecast,
  id: string | undefined,
  inHand: boolean,
): Path {
  const drawn = id ? { id, installedAt: null } : undefined;
  const clicks = view.own.clicks;
  if (!inHand) return assessDrawWindow(project, forecast.wait(), clicks, drawn);
  const offers = installs(view, project.agenda, project.target);
  if (offers.length > 1) return unavailable("ambiguous_agenda");
  return offers.length
    ? {
        ...finish(project, forecast.start(offers[0]!.actionId), drawn),
        hold: remainingAgendaInHq(project, forecast.wait(), clicks).linear,
      }
    : missingAgenda(project, clicks, forecast.wait());
}

// The operation has been played before these cards were observed. If keeping
// the agenda would overflow HQ, price each native discard that retains it.
function afterRedraw(
  project: DrawProject,
  { view, forecast, discard }: Redraw,
  inHand: boolean,
) {
  const { own } = view;
  if (own.gripOrHq.length !== own.maxHandSize + 1) {
    const path = keep(project, view, forecast, undefined, inHand);
    return drawOptions("play_operation", path, path.hold);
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
  if (inHand) {
    const offers = installs(view, project.agenda, project.target);
    if (offers.length > 1)
      return drawOptions("play_operation", unavailable("ambiguous_agenda"));
    if (offers.length)
      options.push(
        ...drawOptions(
          "play_operation",
          finish(project, forecast.start(offers[0]!.actionId)),
        ),
      );
  }
  return options;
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
  return move
    ? {
        ...finish(project, move.project(), drawn),
        hold: remainingAgendaInHq(
          project,
          ice.runnerWindow,
          ice.view.own.clicks,
        ).linear,
      }
    : missingAgenda(project, ice.view.own.clicks, ice.runnerWindow);
}

// Keep the raw access comparison separate. The price and its alternatives
// appear once in the linear section, never in the chooser's funding input.
function facts(path: Path) {
  if (path.status === "open") return unavailable(path.reason);
  if (path.status === "unreachable" && path.reason === "no_ice_offer")
    return absent();
  const { linear: _linear, hold: _hold, ...rest } = path;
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

  const credit = money(project, forecast, inHand);
  let copiesSeen = 0;
  const definitions = new Set<number>();
  const groups: Parameters<typeof priceProtectionDraw>[2][number][] = [];
  const operations: IncomeCase[] = [];
  const play = (path: Path) => drawOptions("play_operation", path, path.hold);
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
      const options = drawOptions("keep", withoutIce, withoutIce.hold);
      groups.push({ definitionId, copies, options });
      if (!isIce) {
        if (branch) {
          const income = drawnIncome(
            branch,
            id,
            (step) => play(afterCash(project, step, inHand)),
            (result) => afterRedraw(project, result, inHand),
          );
          if (income) operations.push({ definitionId, copies, ...income });
        }
        return [];
      }
      const withIce: Path = branch
        ? install(project, branch, id, inHand)
        : unavailable("draw_boundary");
      options.push(...drawOptions("install", withIce, withIce.hold));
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
  const linear = priceProtectionDraw(
    view.own.stackOrRdCount,
    drawOptions("credit", credit, credit.hold),
    groups,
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
    income: compareIncome(linear, operations),
    counts: tally("accessReduction"),
    reservedCounts: tally("reservedAccessReduction"),
    cases,
  };
}
export type DrawComparison = ReturnType<typeof compareDrawWindows>;
