import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { printedSubroutineChoiceFacts } from "../../actions/printed-subroutine-choice-facts";
import { assessCorpPrintedSubroutineModes } from "./subroutine-mode-assessment";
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
  if (
    !(
      (basic.quote.subroutine.type === "end_the_run_unless_runner_pays" &&
        peak.quote.subroutine.type === "end_the_run_unless_runner_pays") ||
      (basic.quote.subroutine.type === "runner_lose_credits" &&
        (peak.quote.subroutine.type === "initiate_trace" ||
          peak.quote.subroutine.type === "end_the_run")) ||
      (basic.quote.subroutine.type === "runner_lose_actions" &&
        peak.quote.subroutine.type === "end_the_run")
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Add a Defense policy for this explicit printed mode family.",
    );
  const assessment = assessCorpPrintedSubroutineModes(
    input,
    basic.quote,
    peak.quote,
  );
  const chosen = assessment.useOverload ? peak : basic;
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
      evidenceCode: assessment.evidence,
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
        ...(assessment.traceBidCredits !== undefined
          ? {
              traceBidCredits: assessment.traceBidCredits,
              traceRulesProfile: peak.quote.outcomeQuote!.trace!.profile,
            }
          : {}),
      },
    },
  ];
}
