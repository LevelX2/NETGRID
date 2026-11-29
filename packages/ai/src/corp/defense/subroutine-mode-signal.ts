import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { printedSubroutineChoiceFacts } from "../../actions/printed-subroutine-choice-facts";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

/** Corp Defense owns the exclusive printed mode, including its source shutdown. */
export function corpSubroutineModeDefenseSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== "printed_subroutine.mode")
    return [];
  const action = exactCurrentChoiceAction(input, choice);
  if (!action) return [];
  const facts = printedSubroutineChoiceFacts(input, action, choice);
  if (
    !candidates.some(
      (candidate) =>
        candidate.actionId === action.actionId &&
        candidate.semanticActionType === "choice.resolve",
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Materialize the current printed mode as a corp.defend_servers route.",
    );
  const normal = facts.options.filter(({ quote }) => quote.costs.length === 0);
  const shutdown = facts.options.filter(
    ({ quote }) => quote.costs.length === 1,
  );
  if (normal.length !== 1 || shutdown.length !== 1)
    throw unresolvedChoiceFailure(
      input,
      action,
      "Expose one ordinary and one source-maintenance mode for the current Defense policy.",
    );
  const basic = normal[0]!,
    peak = shutdown[0]!;
  let chosen = basic;
  let evidence = "corp_subroutine_mode_preserves_operational_source";
  if (
    basic.quote.subroutine.type === "end_the_run_unless_runner_pays" &&
    peak.quote.subroutine.type === "end_the_run_unless_runner_pays"
  ) {
    // Spend the source only when the larger exact fee changes immediate access.
    if (
      basic.quote.runnerCanPay === true &&
      peak.quote.runnerCanPay === false
    ) {
      chosen = peak;
      evidence = "corp_subroutine_mode_source_shutdown_stops_funded_base_mode";
    }
  } else if (
    basic.quote.subroutine.type === "runner_lose_credits" &&
    peak.quote.subroutine.type === "initiate_trace"
  ) {
    // Narrow public guarantee. Uncertain bids and future tag exploitation are
    // deliberately not valued as zero or certified as an automatic payoff.
    if (
      peak.quote.fixedTagsOnAutomaticSuccess !== undefined &&
      peak.quote.fixedTagsOnAutomaticSuccess >= 2 &&
      peak.quote.runnerHasTraceStartFailureResponse === false
    ) {
      chosen = peak;
      evidence = "corp_subroutine_mode_public_automatic_tag_pressure";
    }
  } else
    throw unresolvedChoiceFailure(
      input,
      action,
      "Add a Defense policy for this explicit printed mode family.",
    );
  return [
    {
      kind: "generic",
      defenseId: `subroutine-mode:${choice.choiceId}`,
      serverId: facts.serverId,
      phase: "resolve_subroutine_mode",
      sourceDefinitionIds: [facts.sourceDefinitionId],
      actionIds: [action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode: evidence,
      choiceResolution: {
        kind: "subroutine_mode",
        choiceId: choice.choiceId,
        choiceSource: choice.source,
        sourceStateVersion: input.playerView.stateVersion,
        runId: facts.runId,
        sourceIceInstanceId: facts.sourceCardInstanceId,
        sourceDefinitionId: facts.sourceDefinitionId,
        subroutineIndex: facts.subroutineIndex,
        selectedOptionId: chosen.option.id,
      },
    },
  ];
}
