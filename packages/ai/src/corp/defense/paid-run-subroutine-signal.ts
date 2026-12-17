import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  corpPaidRunChoiceFacts,
  CORP_PAID_RUN_CHOICE,
} from "../../actions/corp-paid-run-choice-facts";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { corpRedirectServerExposure } from "./server-exposure";

export function corpPaidRunSubroutineDefenseSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const choice = input.playerView.pendingChoice;
  if (input.side !== "corp" || choice?.source !== CORP_PAID_RUN_CHOICE)
    return [];
  const action = exactCurrentChoiceAction(input, choice);
  if (
    !action ||
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    return [];
  const facts = corpPaidRunChoiceFacts(input, action);
  const { attackedServerId: serverId } = facts.run;
  const currentExposure = corpRedirectServerExposure(
    input,
    serverId,
    undefined,
  );
  const others = input.playerView.servers.filter((s) => s.id !== serverId);
  const redirectedExposure = others.length
    ? others.reduce(
        (sum, s) =>
          sum + Math.max(0, corpRedirectServerExposure(input, s.id, undefined)),
        0,
      ) / others.length
    : Number.POSITIVE_INFINITY;
  const protect =
    facts.alternative === "no_certified_stop" &&
    (facts.effect === "corp_pay_to_end_run"
      ? currentExposure > 0
      : redirectedExposure < currentExposure);
  return [
    {
      kind: "generic",
      defenseId: `paid-run-routine:${choice.choiceId}`,
      serverId,
      phase: "resolve_subroutine_mode",
      sourceDefinitionIds: [facts.sourceDefinitionId],
      actionIds: [action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode: protect
        ? "corp_paid_subroutine_protects_more_valuable_current_fort"
        : "corp_paid_subroutine_preserves_credits",
      choiceResolution: {
        kind: "corp_paid_run_subroutine",
        choiceId: choice.choiceId,
        choiceSource: CORP_PAID_RUN_CHOICE,
        sourceStateVersion: choice.stateVersion,
        runId: facts.run.runId,
        sourceIceInstanceId: facts.sourceIceInstanceId,
        sourceDefinitionId: facts.sourceDefinitionId,
        subroutineIndex: facts.index,
        selectedOptionId: protect ? "pay" : "decline",
      },
    },
  ];
}
