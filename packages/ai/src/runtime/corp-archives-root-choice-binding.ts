import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpGenericDefenseSignal } from "../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
  type PendingChoiceOptions,
} from "./plan-bound-choice-contract";

/** Payload completion only: the selected Defense executor already owns the decision. */
export function selectedCorpArchivesRootRezOptionIds(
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
    | { kind?: unknown; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signals =
    state?.signals?.filter(
      (signal) =>
        signal.phase === "resolve_archives_root_rez" &&
        signal.actionIds?.length === 1 &&
        signal.actionIds[0] === action.actionId,
    ) ?? [];
  const resolution = signals[0]?.choiceResolution;
  const continuation = choice.continuation;
  if (
    portfolio?.side !== "corp" ||
    input.side !== "corp" ||
    state?.kind !== "defense" ||
    signals.length !== 1 ||
    resolution?.kind !== "archives_root_rez" ||
    continuation?.family !== "corp_archives_root_install_rez" ||
    resolution.targetCardInstanceId !== continuation.targetCardInstanceId ||
    resolution.choiceId !== choice.choiceId ||
    resolution.choiceSource !== choice.source ||
    resolution.sourceStateVersion !== input.playerView.stateVersion ||
    exactCurrentChoiceAction(input, choice)?.actionId !== action.actionId ||
    !options.some(
      (option) =>
        option.id === resolution.selectedOptionId &&
        option.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the exact selected Defense executor, step, action and Archives rez option.",
    );
  return [resolution.selectedOptionId];
}
