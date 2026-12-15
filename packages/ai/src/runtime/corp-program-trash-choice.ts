import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpGenericDefenseSignal } from "../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { corpProgramTrashChoiceContext } from "../corp/defense/program-trash-targets";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
  type PendingChoiceOptions,
} from "./plan-bound-choice-contract";

export function selectedCorpProgramTrashChoiceOptionIds(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  options: PendingChoiceOptions,
  portfolio: ResidentPlanPortfolio | undefined = residentPlanPortfolioSnapshot(
    input,
  ),
): string[] {
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.defend_servers" &&
      instance.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signals =
    state?.signals?.filter(
      (s) =>
        s.phase === "resolve_program_trash" &&
        s.actionIds?.length === 1 &&
        s.actionIds[0] === action.actionId,
    ) ?? [];
  const [signal] = signals;
  const resolution = signal?.choiceResolution;
  const context = corpProgramTrashChoiceContext(input, choice);
  const sameOrigin =
    resolution?.kind === "program_trash" &&
    context &&
    (resolution.origin.kind === "encounter"
      ? context.origin.kind === "encounter" &&
        resolution.origin.runId === context.origin.runId
      : context.origin.kind === "trace_success" &&
        resolution.origin.traceId === context.origin.traceId);
  const selected =
    resolution?.kind === "program_trash"
      ? [
          {
            optionId: resolution.selectedOptionId,
            cardInstanceId: resolution.targetCardInstanceId,
          },
          ...(resolution.additionalTargets ?? []),
        ]
      : [];
  if (
    input.side !== "corp" ||
    portfolio?.side !== "corp" ||
    signals.length !== 1 ||
    state?.kind !== "defense" ||
    choice.side !== "corp" ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "public" ||
    choice.minSelections !== context?.requiredSelections ||
    choice.maxSelections !== context?.requiredSelections ||
    selected.length !== context?.requiredSelections ||
    new Set(selected.map((target) => target.cardInstanceId)).size !==
      selected.length ||
    resolution?.kind !== "program_trash" ||
    resolution.sourceStateVersion !== input.playerView.stateVersion ||
    choice.stateVersion !== input.playerView.stateVersion ||
    resolution.choiceId !== choice.choiceId ||
    resolution.choiceSource !== choice.source ||
    !sameOrigin ||
    resolution.sourceIceInstanceId !== context?.sourceIceId ||
    exactCurrentChoiceAction(input, choice) !== action ||
    !selected.every((target) =>
      [options, choice.options].every((source) =>
        source.some(
          (option) =>
            option.id === target.optionId &&
            option.value === target.cardInstanceId &&
            option.selectable !== false,
        ),
      ),
    )
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind program trash to the current corp.defend_servers executor, exact encounter or Trace continuation, choice, target and state version.",
    );
  }
  return selected.map((target) => target.optionId);
}
