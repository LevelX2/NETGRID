import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpGenericDefenseSignal } from "../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { printedSubroutineChoiceFacts } from "../actions/printed-subroutine-choice-facts";
import {
  unresolvedChoiceFailure,
  type PendingChoice,
  type PendingChoiceOptions,
} from "./plan-bound-choice-contract";

/** Payload transfer only; the selected Defense executor already chose the mode. */
export function selectedCorpSubroutineModeOptionIds(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  _options: PendingChoiceOptions,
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
  const signals = state?.signals?.filter(
    (signal) =>
      signal.kind === "generic" &&
      signal.phase === "resolve_subroutine_mode" &&
      signal.actionIds?.length === 1 &&
      signal.actionIds[0] === action.actionId,
  );
  const signal = signals?.length === 1 ? signals[0] : undefined;
  const resolution = signal?.choiceResolution;
  const facts = printedSubroutineChoiceFacts(input, action, choice);
  const selectedQuote =
    resolution?.kind === "subroutine_mode"
      ? facts.options.find(
          ({ option }) => option.id === resolution.selectedOptionId,
        )?.quote
      : undefined;
  const trace = selectedQuote?.outcomeQuote?.trace;
  const frontier = trace?.publicResponseFrontier;
  if (
    state?.kind !== "defense" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    resolution?.kind !== "subroutine_mode" ||
    resolution.sourceStateVersion !== input.playerView.stateVersion ||
    resolution.choiceId !== choice.choiceId ||
    resolution.choiceSource !== choice.source ||
    resolution.runId !== facts.runId ||
    resolution.sourceIceInstanceId !== facts.sourceCardInstanceId ||
    resolution.sourceDefinitionId !== facts.sourceDefinitionId ||
    resolution.subroutineIndex !== facts.subroutineIndex ||
    (selectedQuote?.subroutine.type === "initiate_trace") !==
      (resolution.traceBidCredits !== undefined) ||
    (resolution.traceBidCredits !== undefined &&
      (selectedQuote?.subroutine.type !== "initiate_trace" ||
        selectedQuote.costs.length !== 1 ||
        !Number.isSafeInteger(resolution.traceBidCredits) ||
        resolution.traceBidCredits < 0 ||
        !frontier?.complete ||
        !frontier.bids.some(
          (entry) => entry.bid === resolution.traceBidCredits,
        ) ||
        trace?.profile !== resolution.traceRulesProfile)) ||
    signal?.serverId !== facts.serverId ||
    signal.sourceDefinitionIds.length !== 1 ||
    signal.sourceDefinitionIds[0] !== facts.sourceDefinitionId ||
    !facts.options.some(
      ({ option }) =>
        option.id === resolution.selectedOptionId &&
        option.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Preserve the selected corp.defend_servers executor and its exact subroutine mode, source, run, action and current state.",
    );
  return [resolution.selectedOptionId];
}
