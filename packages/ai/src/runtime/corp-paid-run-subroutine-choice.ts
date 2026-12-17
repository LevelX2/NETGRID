import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpGenericDefenseSignal } from "../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import { corpPaidRunChoiceFacts } from "../actions/corp-paid-run-choice-facts";
import { unresolvedChoiceFailure } from "./plan-bound-choice-contract";

/** Transfer only: the Defense owner chose the route, not this binder. */
export function selectedCorpPaidRunSubroutineOptions(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const facts = corpPaidRunChoiceFacts(input, action);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.defend_servers" &&
      instance.executionState === "executor",
  );
  const defense = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const matches = defense?.signals?.filter(
    (signal) =>
      signal.phase === "resolve_subroutine_mode" &&
      signal.actionIds?.length === 1 &&
      signal.actionIds[0] === action.actionId,
  );
  const binding =
    matches?.length === 1 ? matches[0]?.choiceResolution : undefined;
  if (
    defense?.kind !== "defense" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.kind !== "corp_paid_run_subroutine" ||
    binding.choiceSource !== facts.choice.source ||
    binding.choiceId !== facts.choice.choiceId ||
    binding.sourceStateVersion !== facts.choice.stateVersion ||
    binding.runId !== facts.run.runId ||
    binding.sourceIceInstanceId !== facts.sourceIceInstanceId ||
    binding.sourceDefinitionId !== facts.sourceDefinitionId ||
    binding.subroutineIndex !== facts.index ||
    !facts.choice.options.some(
      (option) =>
        option.id === binding.selectedOptionId && option.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the exact paid-subroutine Defense owner, source, run and selected option.",
    );
  return [binding.selectedOptionId];
}
