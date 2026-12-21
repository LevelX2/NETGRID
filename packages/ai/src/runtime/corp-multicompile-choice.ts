import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import type { CorpGenericDefenseSignal } from "../plans/corp-defense-contracts";
import {
  currentMulticompileFacts,
  MULTICOMPILE_SOURCE,
} from "../corp/defense/multicompile-signal";
import { unresolvedChoiceFailure } from "./plan-bound-choice-contract";

export function selectedCorpMulticompileOptions(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const { archive, choice } = currentMulticompileFacts(input, action);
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
      s.phase === "resolve_multicompile" &&
      s.actionIds?.length === 1 &&
      s.actionIds[0] === action.actionId,
  );
  const binding =
    current?.length === 1 ? current[0]?.choiceResolution : undefined;
  if (
    defense?.kind !== "defense" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.kind !== "corp_paid_multicompile" ||
    binding.choiceId !== choice.choiceId ||
    binding.choiceSource !== MULTICOMPILE_SOURCE ||
    binding.sourceStateVersion !== choice.stateVersion ||
    binding.sourceDefinitionId !== archive.definitionId ||
    binding.sourceCardInstanceId !== archive.instanceId ||
    !choice.options.some(
      (o) => o.selectable !== false && o.id === binding.selectedOptionId,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Use only the current Defense-owned Multicompile plan choice.",
    );
  return [binding.selectedOptionId];
}
