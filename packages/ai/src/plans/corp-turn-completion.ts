import type {
  AiDecisionInput,
  CorpRunnerWindowRiskProjection,
  LegalAction,
} from "@netgrid/shared";
import { currentLegalActionsById } from "../actions/current-legal-action";
import {
  isRestrictedInstallWindowPass,
  readCorpRestrictedInstallStop,
} from "../actions/restricted-install-window";
import { actionClickCost } from "../runtime/action-cost";
import type { PlanActionDisposition } from "./plan-early-end-turn";

// Neither a card paid at turn end nor relinquishing installation priority
// is an ordinary pass. None of the three may use Maestro's direct executor.
export function corpWindowExit(action: LegalAction) {
  if (action.type === "end_turn")
    return action.source === "game_rule" ? "standard" : "card";
  if (isRestrictedInstallWindowPass(action)) return "priority";
  if (readCorpRestrictedInstallStop(action)) return "grant";
}

export function expresslyDeclined(
  id: string,
  dispositions: readonly PlanActionDisposition[],
) {
  let declined = false;
  for (const entry of dispositions) {
    if (entry.actionId !== id) continue;
    if (entry.disposition !== "explicitly_nonproductive") return false;
    declined = true;
  }
  return declined;
}

// Current and projected inputs both contain the full native menu. The
// search's narrower list of continuations cannot prove exhaustion. No
// hypothetical command, card identity or authorization leaves this read.
export function corpCompletionWindow(input: AiDecisionInput) {
  const { playerView: view, legalActions } = input;
  if (
    input.side !== "corp" ||
    view.activeSide !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.pendingChoice ||
    view.run
  )
    return;
  const actions = currentLegalActionsById(input);
  if (actions.size !== legalActions.length) return;
  let end: LegalAction | undefined;
  const free = { scores: 0, rez: 0, cardExits: 0, other: 0 };
  for (const a of actions.values()) {
    if (a.type === "end_turn" && a.source === "game_rule") {
      if (end) return;
      end = a;
    } else if (actionClickCost(a) === 0) {
      if (a.type === "score_agenda") free.scores++;
      else if (a.type === "rez_card") free.rez++;
      else if (a.type === "end_turn") free.cardExits++;
      else free.other++;
    }
  }
  if (!end) return;
  const quote = end.corpTurnCompletionQuote;
  if (
    quote &&
    (quote.stateVersion !== view.stateVersion ||
      quote.actionId !== end.actionId)
  )
    return;
  const { own } = view;
  return {
    unusedClicks: own.clicks,
    excessCards: Math.max(0, own.gripOrHq.length - own.maxHandSize),
    creditsDue: own.corpEndTurnCreditObligation?.creditsDue ?? 0,
    installRezOnly: own.installRezOnlyCredits ?? 0,
    free,
    ...(quote
      ? {
          transition: quote.transition,
          ...(quote.transition === "engine_continuation"
            ? {}
            : { creditsPaid: quote.creditsPaid }),
        }
      : {}),
  };
}

// A hold with an optional rez measures the unrezzed board. The actual
// activation is priced separately. Any other remaining action needs its
// owner to decline it or its own observed step before assuming a hold.
export function projectedCompletion(
  input: AiDecisionInput,
  dispositions: () => readonly PlanActionDisposition[],
) {
  const window = corpCompletionWindow(input);
  if (!window) return;
  const { scores, cardExits, other } = window.free;
  if (!scores && !cardExits && !other) return { ...window, outstanding: 0 };
  const decisions = dispositions();
  const outstanding = input.legalActions.filter(
    (a) =>
      corpWindowExit(a) !== "standard" &&
      a.type !== "rez_card" &&
      !expresslyDeclined(a.actionId, decisions),
  ).length;
  return { ...window, outstanding };
}

// Only the private comparison uses this result. The live certificate is
// issued later, for the selected command in the observed state.
export function projectedExitBoundary(
  completion: ReturnType<typeof projectedCompletion>,
  risk: CorpRunnerWindowRiskProjection,
) {
  if (!completion?.transition) return "unconfirmed_completion";
  if (completion.outstanding) return "open_free_action";
  if (
    completion.transition === "engine_continuation" ||
    completion.transition === "obligation_debt_unpaid"
  )
    return completion.transition;
  if (
    completion.transition === "corp_discard" &&
    !(risk.complete && risk.additionalActions === 2)
  )
    return "pending_resolution";
  return "turn_complete";
}
