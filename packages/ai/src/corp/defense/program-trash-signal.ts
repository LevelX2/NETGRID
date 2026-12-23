import { isChoiceSourceOf } from "@netgrid/shared";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import {
  corpProgramTrashChoiceContext,
  rankCorpProgramTrashChoiceOptionIds,
} from "./program-trash-targets";
import { unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";

export function corpProgramTrashDefenseSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal[] {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    choice?.side !== "corp" ||
    !isChoiceSourceOf(
      choice.source,
      "card_implementation.trash_installed_program",
    )
  )
    return [];
  const action = input.legalActions.find(
    (a) =>
      a.type === "resolve_choice" &&
      a.choiceRequirements?.[0]?.choiceId === choice.choiceId,
  );
  if (!action) {
    throw new PlanResolutionFailure("missing_action_semantics", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((entry) => entry.type),
      owner: "rules_contract",
      removalCondition:
        "Expose a current LegalAction bound to the pending Corp Defense program-trash choice.",
    });
  }
  const options = choice.options.filter((o) => o.selectable !== false);
  const ranking = rankCorpProgramTrashChoiceOptionIds(
    input,
    action,
    choice,
    options,
    (id) => (id ? (AI_HINTS_BY_CARD.get(id)?.roles ?? []) : []),
  );
  const option = options.find((o) => o.id === ranking?.optionIds[0]);
  const context = corpProgramTrashChoiceContext(input, choice);
  if (
    !option ||
    typeof option.value !== "string" ||
    !context ||
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Produce an exact Defense program-trash target from the public encounter or Trace continuation and current legal choice.",
    );
  }
  const additionalTargets = (ranking?.optionIds ?? []).slice(1).map((id) => {
    const target = options.find((entry) => entry.id === id);
    if (!target || typeof target.value !== "string")
      throw unresolvedChoiceFailure(
        input,
        action,
        "Bind every additional program-trash target to the offered public rig.",
      );
    return { optionId: target.id, cardInstanceId: target.value };
  });
  if (1 + additionalTargets.length !== context.requiredSelections)
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the complete mandatory program-trash group.",
    );
  return [
    {
      kind: "generic",
      defenseId: `program-trash:${choice.choiceId}`,
      serverId: context.serverId,
      phase: "resolve_program_trash",
      sourceDefinitionIds: [context.sourceDefinitionId],
      actionIds: [action.actionId],
      urgent: true,
      value: 1000,
      evidenceCode:
        ranking?.coverageStatus === "complete"
          ? "corp_program_trash_ranked_by_visible_coverage_loss"
          : "corp_program_trash_public_target_value_with_unknown_coverage",
      choiceResolution: {
        kind: "program_trash",
        choiceId: choice.choiceId,
        choiceSource: choice.source,
        sourceStateVersion: input.playerView.stateVersion,
        origin: context.origin,
        sourceIceInstanceId: context.sourceIceId,
        selectedOptionId: option.id,
        targetCardInstanceId: option.value,
        ...(additionalTargets.length ? { additionalTargets } : {}),
      },
    },
  ];
}
