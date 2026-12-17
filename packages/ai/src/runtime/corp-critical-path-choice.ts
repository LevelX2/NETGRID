import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpGenericDefenseSignal } from "../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import {
  CRITICAL_PATH_SEARCH,
  criticalPathCurrentChoice,
} from "../corp/defense/critical-path-signal";
import { unresolvedChoiceFailure } from "./plan-bound-choice-contract";

export function selectedCorpCriticalPathOptions(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const { source, choice } = criticalPathCurrentChoice(input, action);
  const owner = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const defense = owner?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const current = defense?.signals?.filter(
    (s) =>
      s.phase === "resolve_critical_path" &&
      s.actionIds?.length === 1 &&
      s.actionIds[0] === action.actionId,
  );
  const binding =
    current?.length === 1 ? current[0]?.choiceResolution : undefined;
  if (
    defense?.kind !== "defense" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.kind !== "corp_paid_rd_maintenance" ||
    binding.choiceId !== choice.choiceId ||
    binding.choiceSource !== CRITICAL_PATH_SEARCH ||
    binding.sourceStateVersion !== choice.stateVersion ||
    binding.sourceDefinitionId !== source.definitionId ||
    binding.sourceCardInstanceId !== source.instanceId ||
    !choice.options.some(
      (o) => o.selectable !== false && o.id === binding.selectedOptionId,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Use only the current Defense-owned private R&D choice.",
    );
  return [binding.selectedOptionId];
}
