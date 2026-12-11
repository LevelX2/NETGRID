import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import {
  validateCorpDrawChoiceQuote,
  currentPrintedDrawBinding,
} from "../../actions/corp-draw-choice-quote";
import type { CorpHandManagementSignal } from "./hand-management-types";
import type { HandState } from "./hand-management-plan-module";

function facts(input: AiDecisionInput, action: LegalAction) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    !choice?.source.startsWith("printed_subroutine.optional_draw:") ||
    choice.side !== "corp" ||
    choice.stateVersion !== input.playerView.stateVersion ||
    exactCurrentChoiceAction(input, choice) !== action ||
    choice.options.length !== 2 ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the current printed draw choice to its exact Hand route.",
    );
  const source = input.playerView.servers
    .flatMap((s) => s.ice)
    .find((c) => c.instanceId === choice.sourceCardInstanceId);
  if (
    !source?.known ||
    !source.rezzed ||
    source.definitionId !== choice.sourceCardDefinitionId
  )
    throw Error("printed_draw_source_unbound");
  const binding = currentPrintedDrawBinding(choice, input.playerView.servers);
  const options = choice.options.map((option) => {
    const quote = validateCorpDrawChoiceQuote(choice, option, binding);
    if (
      !quote ||
      quote.nextMandatoryBaseDrawCount !==
        input.playerView.corpMandatoryBaseDrawQuote?.baseCount
    )
      throw Error("printed_draw_horizon_unbound");
    return { option, quote };
  });
  if (
    !options.some((o) => o.quote.baseDrawCount === 0) ||
    !options.some((o) => o.quote.baseDrawCount > 0)
  )
    throw Error("printed_draw_options_incomplete");
  return {
    choice,
    options,
    fingerprint: JSON.stringify(choice.options),
    source,
  };
}

/** The Hand owner values the reward only after the open die result, using the
 * same replacement-aware draw horizon and capacity as other optional draws. */
export function corpPrintedDrawChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpHandManagementSignal | undefined {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    !choice?.source.startsWith("printed_subroutine.optional_draw:")
  )
    return;
  const action = exactCurrentChoiceAction(input, choice);
  if (
    !action ||
    !candidates.some(
      (c) =>
        c.actionId === action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("printed_draw_route_missing");
  const f = facts(input, action),
    own = input.playerView.own;
  const draw = f.options.find((o) => o.quote.baseDrawCount > 0)!;
  const fits =
    own.stackOrRdCount >= draw.quote.requiredRdCount &&
    own.gripOrHq.length + draw.quote.netRdConsumption <= own.maxHandSize;
  const selected = fits
    ? draw
    : f.options.find((o) => o.quote.baseDrawCount === 0)!;
  return {
    handPlanId: `printed-draw:${choice.choiceId}`,
    phase: "subroutine_draw_window",
    actionIds: [action.actionId],
    exactActionRoute: true,
    agendaCount: own.gripOrHq.filter((c) => c.type === "agenda").length,
    handSize: own.gripOrHq.length,
    maximumHandSize: own.maxHandSize,
    concretePurposeCode:
      "Resolve optional subroutine drawing within current capacity and the complete mandatory draw horizon.",
    priorityClass: "P3",
    routeAllowed: true,
    value: 1000,
    evidenceCode: fits
      ? "corp_optional_draw_fits"
      : "corp_optional_draw_preserve_capacity_or_horizon",
    printedDrawChoiceBinding: {
      actionId: action.actionId,
      choiceId: choice.choiceId,
      stateVersion: choice.stateVersion,
      sourceId: f.source.instanceId,
      fingerprint: f.fingerprint,
      selectedOptionId: selected.option.id,
    },
  };
}

export function selectedCorpPrintedDrawChoice(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input, action);
  const executor = portfolio?.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  );
  const state = executor?.moduleState as HandState | undefined;
  const binding =
    state?.kind === "hand" && state.signal.phase === "subroutine_draw_window"
      ? state.signal.printedDrawChoiceBinding
      : undefined;
  if (
    executor?.moduleId !== "corp.hand_and_agenda_management" ||
    executor.executionState !== "executor" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    !binding ||
    binding.actionId !== action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.sourceId !== f.source.instanceId ||
    binding.stateVersion !== f.choice.stateVersion ||
    binding.fingerprint !== f.fingerprint ||
    !f.options.some((o) => o.option.id === binding.selectedOptionId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Retain the selected Hand executor and exact optional-draw binding.",
    );
  return [binding.selectedOptionId];
}
