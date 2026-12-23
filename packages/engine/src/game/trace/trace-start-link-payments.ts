import { bindChoiceSource } from "@netgrid/shared";
import type {
  GameState,
  LegalAction,
  VisibleTraceStartReactionQuote,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import {
  projectLegalActionTransitionForQuote,
  installationQuotePrivateBoundaryCrossed,
} from "../action-quote-projection";
import { getLegalActions } from "../legal-actions";
import {
  visibleRunnerRunContinuationBoard,
  remainingEncounterIceQuote,
} from "../view/runner-run-continuation-board";

/** Current offered sources only. Each subset pays the real shared cost owner;
 * no future choices, actions or successful Trace receipts are manufactured. */
export function quoteTraceStartLinkPayments(
  state: GameState,
  action: LegalAction,
  sources: Array<{ optionId: string; cardId: string; amount: number }>,
): VisibleTraceStartReactionQuote["linkPayments"] {
  if (sources.length > 6)
    return { complete: false, reason: "projection_budget_exhausted" };
  const options: Extract<
    VisibleTraceStartReactionQuote["linkPayments"],
    { complete: true }
  >["options"] = [];
  for (let mask = 1; mask < 2 ** sources.length; mask++) {
    let paid = cloneGameStateForAction(state);
    const selected = sources.filter((_, n) => mask & (1 << n));
    for (const source of selected) {
      const current =
        paid.stateVersion === state.stateVersion
          ? action
          : getLegalActions(paid, "runner").find(
              (a) => a.type === "resolve_choice",
            );
      const choice = paid.pendingChoice;
      if (
        !current ||
        choice?.source !==
          bindChoiceSource("trace_start_reaction", {
            traceId: state.trace!.traceId,
          }) ||
        !choice.options.some((o) => o.id === source.optionId)
      )
        return { complete: false, reason: "source_response_required" };
      paid = projectLegalActionTransitionForQuote(paid, current, {
        choiceId: choice.choiceId,
        selectedOptionIds: [source.optionId],
      }).state;
      if (
        paid.run?.runId !== state.run?.runId ||
        installationQuotePrivateBoundaryCrossed(state, paid, source.cardId) ||
        (paid.pendingChoice &&
          paid.pendingChoice.source !==
            bindChoiceSource("trace_start_reaction", {
              traceId: state.trace!.traceId,
            }) &&
          paid.trace?.status !== "corp_bid")
      )
        return { complete: false, reason: "source_response_required" };
    }
    const after = visibleRunnerRunContinuationBoard({
      ...paid,
      stateVersion: state.stateVersion,
    });
    after.servers = after.servers.map((server) => ({
      ...server,
      ice: server.ice.map((c) =>
        remainingEncounterIceQuote(state, c, state.trace?.subroutineIndex),
      ),
    }));
    options.push({
      optionIds: selected.map((s) => s.optionId),
      linkBonus: selected.reduce((n, s) => n + s.amount, 0),
      after,
    });
  }
  return { complete: true, options };
}
