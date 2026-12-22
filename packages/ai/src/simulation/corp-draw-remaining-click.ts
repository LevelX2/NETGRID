import type { CorpTurnForecast, CorpTurnStep } from "@netgrid/engine";
import type { AiPlayerView, LegalAction } from "@netgrid/shared";
import { exactCostDimension } from "../runtime/action-cost";
import type { DrawQuote } from "./corp-draw-linear";
import {
  assessDrawWindow,
  remainingAgendaInHq,
  unavailable,
  type DrawProject,
} from "./corp-draw-runner-window";
import type { Redraw } from "./corp-draw-income";

export type CreditOrigin =
  | Extract<CorpTurnStep, { known: true }>
  | {
      view: AiPlayerView;
      forecast: CorpTurnForecast;
      discard?: Redraw["discard"];
    };

// One native basic credit at exactly this point. A branch of the turn forecast
// only exposes continuations, while a newly revealed hand has fresh offers.
export function projectCredit(origin: CreditOrigin) {
  const { view } = origin;
  if (view.own.clicks === 0) return { status: "absent" as const };
  let step: CorpTurnStep;
  let action: LegalAction | undefined;
  if ("forecast" in origin) {
    if (origin.forecast.version !== view.stateVersion)
      throw Error("corp_draw:credit_version");
    const offers = origin.view.legalActions.filter(
      (a) =>
        a.type === "gain_credit" &&
        a.source === "basic_action" &&
        a.side === "corp" &&
        a.timingPoint === "corp_action.main",
    );
    if (!offers.length) return { status: "absent" as const };
    action = offers[0]!;
    const clicks = exactCostDimension(action, "clicks"),
      price = exactCostDimension(action, "credits");
    if (
      offers.length !== 1 ||
      action.expiresAtStateVersion !== view.stateVersion ||
      clicks.status !== "known" ||
      clicks.value !== 1 ||
      price.status !== "known" ||
      price.value !== 0
    )
      return unavailable("credit_offer");
    step = origin.forecast.start(action.actionId);
  } else {
    const offers = origin.continuations.filter(
      (a) => a.type === "gain_credit" && a.source === "basic_action",
    );
    if (!offers.length) return { status: "absent" as const };
    const offer = offers[0]!;
    if (offers.length !== 1 || offer.clicks !== 1 || offer.credits !== 0)
      return unavailable("credit_offer");
    step = offer.project();
  }
  if (!step.known) return unavailable(step.reason);
  const before = view.own,
    after = step.view.own;
  if (
    step.terminal ||
    step.view.stateVersion <= view.stateVersion ||
    after.credits !== before.credits + 1 ||
    after.clicks !== before.clicks - 1 ||
    after.stackOrRdCount !== before.stackOrRdCount ||
    after.gripOrHq.length !== before.gripOrHq.length ||
    after.gripOrHq.some(
      (card, i) => card.instanceId !== before.gripOrHq[i]!.instanceId,
    )
  )
    return unavailable("credit_effect");
  return { status: "known" as const, step, action };
}

// The credit competes with leaving the click available. Re-quote the entire
// runner window, including defenses newly affordable with the extra credit.
export function extraCredit(
  project: DrawProject,
  origin: CreditOrigin,
  at: "hq" | "fort",
  drawn?: Parameters<typeof assessDrawWindow>[3],
): DrawQuote[] {
  const credit = projectCredit(origin);
  if (credit.status === "absent") return [];
  if (credit.status === "open") return [credit];
  const { step, action } = credit;
  const { own } = step.view;
  const windows =
    action && "discard" in origin && own.gripOrHq.length === own.maxHandSize + 1
      ? origin.discard(at === "hq" ? project.agenda : undefined, action)
      : [step.runnerWindow];
  return windows.map((window) => {
    if (at === "hq")
      return remainingAgendaInHq(project, window, own.clicks).linear;
    const result = assessDrawWindow(project, window, own.clicks, drawn);
    return result.status === "open" ? result : result.linear;
  });
}
