import { isChoiceSourceOf, readChoiceBindings } from "@netgrid/shared";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { minimumCreditFloorForPersistentInstall } from "./runner-persistent-install-evaluation";
import { runnerStrategicProgramSearchTargets } from "./strategic-program-search-targets";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  compareDiscardKeepScores,
  type DiscardKeepScorer,
} from "../../runtime/discard-choice-selection";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { selectableChoiceOptions } from "../../runtime/choice-option";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type {
  DevelopmentState,
  RunnerDevelopmentSignal,
} from "./development-types";

export function isStackInspectionChoice(source: string): boolean {
  return (
    readChoiceBindings(source, "p3_37.search_stack_to_grip")?.filter ===
      "hardware" ||
    readChoiceBindings(source, "p3_37.look_top_stack_take_matching")
      ?.remainder === "bottom" ||
    isChoiceSourceOf(source, "p3_37.look_top_stack_order_remainder")
  );
}

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    !choice ||
    !isStackInspectionChoice(choice.source)
  )
    return;
  const action = exactCurrentChoiceAction(input, choice);
  const ordering = choice.deckTopOrderPresentation?.placement === "bottom";
  if (
    !action ||
    choice.kind !== "select_cards" ||
    choice.visibility !== "hidden_info_barrier" ||
    !choice.sourceCardInstanceId ||
    choice.sourceCardDefinitionId === undefined ||
    choice.options.some((o) => !o.card?.known) ||
    (!ordering && !choice.cardSearchPresentation)
  )
    throw Error("runner_stack_inspection_binding_invalid");
  const costPerTaken =
    ordering || isChoiceSourceOf(choice.source, "p3_37.search_stack_to_grip")
      ? 0
      : choice.cardSearchPresentation?.costPerTaken;
  if (
    costPerTaken === undefined ||
    !Number.isSafeInteger(costPerTaken) ||
    costPerTaken < 0 ||
    (!ordering &&
      !isChoiceSourceOf(choice.source, "p3_37.search_stack_to_grip") &&
      readChoiceBindings(choice.source, "p3_37.look_top_stack_take_matching")
        ?.costPerTaken !== costPerTaken)
  )
    throw Error("runner_stack_inspection_price_invalid");
  return { choice, action, ordering, costPerTaken };
}

/** Development uses its existing hand-retention valuation for observed cards.
 * Common choice helpers expose options; only this owner commits the ranking. */
export function stackInspectionDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  keepScore: DiscardKeepScorer | undefined,
): RunnerDevelopmentSignal[] {
  const f = facts(input);
  if (!f) return [];
  if (!keepScore)
    throw unresolvedChoiceFailure(
      input,
      f.action,
      "Bind stack inspection to the Development owner's hand valuation service.",
    );
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("runner_stack_inspection_semantics_missing");
  const strategy = (input as AiDecisionInputWithDeckCapabilities)
    .ownRunnerStrategicIntent;
  const hardwareTargets =
    f.choice.cardSearchPresentation?.selectableFilter === "hardware" && strategy
      ? runnerStrategicProgramSearchTargets(
          input,
          strategy,
          "hardware",
          0,
          f.choice.cardSearchPresentation.distinctTitleLimit === undefined
            ? undefined
            : {
                distinctTitleLimit:
                  f.choice.cardSearchPresentation.distinctTitleLimit,
                reserve: minimumCreditFloorForPersistentInstall(input),
              },
        )
      : undefined;
  const strategicRank = (definitionId: number | undefined) =>
    definitionId !== undefined &&
    hardwareTargets?.[0]?.secondDefinitionId === definitionId
      ? hardwareTargets[0].rank - 1
      : (hardwareTargets?.find((target) => target.definitionId === definitionId)
          ?.rank ?? 0);
  const ranked = selectableChoiceOptions(f.choice.options)
    .map((option) => ({ option, score: keepScore(input, option.card!) }))
    .sort(
      (a, b) =>
        strategicRank(b.option.card?.definitionId) -
          strategicRank(a.option.card?.definitionId) ||
        compareDiscardKeepScores(b.score, a.score) ||
        a.option.id.localeCompare(b.option.id),
    );
  if (ranked.some((entry) => !Number.isFinite(entry.score.total)))
    throw Error("runner_stack_inspection_assessment_missing");
  // Hand-retention scores use a 100-point base card value. Compare the
  // observed card's marginal value with each credit spent; a legal paid
  // acquisition is optional even when the Runner can afford it.
  const limit = f.choice.cardSearchPresentation?.distinctTitleLimit;
  if (
    limit !== undefined &&
    (!Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit < f.choice.maxSelections)
  )
    throw Error("stack_inspection_title_limit_invalid");
  const titles = new Set<string>();
  const selected = ranked
    .filter(
      (entry, index) =>
        f.ordering ||
        index < f.choice.minSelections ||
        entry.score.total > f.costPerTaken * 100,
    )
    .filter(({ option }) => {
      if (limit === undefined) return true;
      const title = option.card?.title;
      if (!title) throw Error("stack_inspection_title_missing");
      if (titles.has(title)) return false;
      titles.add(title);
      return true;
    })
    .slice(0, f.choice.maxSelections)
    .map((entry) => entry.option.id);
  if (selected.length * f.costPerTaken > input.playerView.own.credits)
    throw Error("runner_stack_inspection_payment_not_funded");
  return [
    {
      developmentId: `stack-inspection:${f.choice.choiceId}`,
      targetKind: "capability",
      definitionId: f.choice.sourceCardDefinitionId!,
      phase: "execute",
      purposeCode: f.ordering
        ? "order_inspected_stack_remainder"
        : "acquire_inspected_cards",
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      semanticActionTypes: ["choice.resolve"],
      actionIds: [f.action.actionId],
      priorityClass: "P3",
      value: 1000,
      evidenceCode:
        !f.ordering && selected.length === 0 && ranked.length > 0
          ? "stack_inspection_acquisition_not_worth_price"
          : "stack_inspection_current_private_cards",
      stackInspectionChoice: {
        choiceId: f.choice.choiceId,
        choiceSource: f.choice.source,
        actionId: f.action.actionId,
        stateVersion: input.playerView.stateVersion,
        sourceCardId: f.choice.sourceCardInstanceId!,
        optionIds: f.choice.options.map((o) => o.id),
        selectedOptionIds: selected,
        paidCredits: selected.length * f.costPerTaken,
      },
    },
  ];
}

function boundStackInspection(
  input: AiDecisionInput,
  action: LegalAction,
  moduleState: unknown,
) {
  const state = moduleState as DevelopmentState | undefined;
  const binding =
    state?.kind === "development"
      ? state.signal?.stackInspectionChoice
      : undefined;
  if (!binding) return;
  const f = facts(input);
  if (
    !f ||
    binding.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.choiceSource !== f.choice.source ||
    binding.sourceCardId !== f.choice.sourceCardInstanceId ||
    binding.optionIds.length !== f.choice.options.length ||
    binding.optionIds.some((id, i) => f.choice.options[i]?.id !== id) ||
    !state!.signal.actionIds.includes(action.actionId) ||
    binding.selectedOptionIds.length < f.choice.minSelections ||
    binding.selectedOptionIds.length > f.choice.maxSelections ||
    new Set(binding.selectedOptionIds).size !==
      binding.selectedOptionIds.length ||
    binding.selectedOptionIds.some(
      (id) =>
        !f.choice.options.some((o) => o.id === id && o.selectable !== false),
    ) ||
    binding.paidCredits !== binding.selectedOptionIds.length * f.costPerTaken ||
    binding.paidCredits > input.playerView.own.credits
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind stack inspection to the current Development assessment and exact Engine options.",
    );
  return binding;
}

export function boundStackInspectionProjection(
  input: AiDecisionInput,
  moduleState: unknown,
) {
  const state = moduleState as DevelopmentState | undefined;
  const binding =
    state?.kind === "development"
      ? state.signal?.stackInspectionChoice
      : undefined;
  if (!binding) return;
  const action = input.legalActions.find(
    (a) => a.actionId === binding.actionId,
  );
  if (!action || !boundStackInspection(input, action, moduleState))
    throw Error("runner_stack_inspection_step_unbound");
  return {
    liquidCreditCost: binding.paidCredits,
    boundaryKind: "engine_continuation" as const,
    immediateOutcomeCodes: ["bound_stack_inspection_selection"],
  };
}

export function selectedStackInspection(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.develop_board_and_hand" &&
      i.executionState === "executor",
  );
  const binding = boundStackInspection(input, action, executor?.moduleState);
  if (!binding || portfolio?.stateVersion !== input.playerView.stateVersion)
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind stack inspection to the current Development executor.",
    );
  return [...binding.selectedOptionIds];
}
