import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { corpRootSupportFacts } from "../actions/corp-root-support-facts";
import type { CorpGenericDefenseSignal } from "../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import { unresolvedChoiceFailure } from "./plan-bound-choice-contract";

export function selectedCorpSysopRootSupportOptions(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
): string[] {
  const facts = corpRootSupportFacts(input, action);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.defend_servers" &&
      instance.executionState === "executor",
  );
  const owner = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const matches = owner?.signals?.filter(
    (s) =>
      s.phase === "resolve_sysop_root_support" &&
      s.actionIds?.length === 1 &&
      s.actionIds[0] === action.actionId,
  );
  const binding =
    matches?.length === 1 ? matches[0]?.choiceResolution : undefined;
  if (
    owner?.kind !== "defense" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.kind !== "corp_sysop_root_support" ||
    binding.choiceSource !== facts.choiceSource ||
    binding.choiceId !== facts.choice.choiceId ||
    binding.sourceStateVersion !== facts.choice.stateVersion ||
    binding.sourceCardInstanceId !== facts.source.instanceId ||
    binding.sourceDefinitionId !== facts.source.definitionId ||
    (binding.selectedOptionId !== "decline" &&
      !facts.routes.some((r) => r.option.id === binding.selectedOptionId))
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the exact Defense owner's current Sysop route.",
    );
  return [binding.selectedOptionId];
}
