import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type {
  DevelopmentState,
  RunnerDevelopmentSignal,
} from "./development-types";

const rewardFamilies = {
  "maintenance.normal_completion_draw": "normalMaintenanceReward",
  "damage.first_suffered_draw": "firstDamageReward",
} as const;

function facts(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "runner" ||
    !choice ||
    !Object.hasOwn(rewardFamilies, choice.source)
  )
    return;
  const source = choice.source as keyof typeof rewardFamilies;
  const action = exactCurrentChoiceAction(input, choice);
  const card = input.playerView.own.rig?.find(
    (c) => c.instanceId === choice.sourceCardInstanceId,
  );
  const reward =
    card?.definitionId === undefined
      ? undefined
      : planningCardByDefinitionId(card.definitionId)?.engine[
          rewardFamilies[source]
        ];
  const option = choice.options.find((o) => o.id === "draw");
  const projection = option?.runnerDrawProjection;
  if (
    !action ||
    !card?.known ||
    !reward ||
    card.definitionId !== choice.sourceCardDefinitionId ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    choice.options.length !== 2 ||
    option?.metadata?.amount !== reward.effect.amount ||
    !projection ||
    ["draw", "decline"].some(
      (id) =>
        !choice.options.some(
          (o) => o.id === id && o.value === id && o.selectable !== false,
        ),
    )
  )
    throw Error("runner_normal_maintenance_draw_engine_binding_invalid");
  return { choice, action, card, projection, source };
}

/** Current hand development only: take real hand growth when visible draw taxes
 * are affordable; decline an empty/no-growth draw or unfunded visible taxes. */
export function normalMaintenanceDrawDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerDevelopmentSignal[] {
  const f = facts(input);
  if (!f) return [];
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("runner_normal_maintenance_draw_semantics_missing");
  const draw =
    f.projection.projectedNetHandDelta > 0 &&
    f.projection.projectedGrossDrawCount *
      f.projection.visibleDrawTaxSourceCount <=
      input.playerView.own.credits;
  return [
    {
      developmentId: `optional-reward-draw:${f.choice.choiceId}`,
      targetKind: "capability",
      definitionId: f.card.definitionId!,
      phase: "execute",
      purposeCode: "resolve_current_optional_reward_draw",
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      semanticActionTypes: ["choice.resolve"],
      actionIds: [f.action.actionId],
      priorityClass: "P3",
      value: 1000,
      evidenceCode: draw
        ? "maintenance_draw_current_hand_growth"
        : "maintenance_draw_no_funded_hand_growth",
      normalMaintenanceDrawChoice: {
        choiceId: f.choice.choiceId,
        choiceSource: f.source,
        actionId: f.action.actionId,
        stateVersion: input.playerView.stateVersion,
        sourceCardId: f.card.instanceId,
        selectedOptionId: draw ? "draw" : "decline",
      },
    },
  ];
}

export function selectedNormalMaintenanceDraw(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "runner.develop_board_and_hand" &&
      i.executionState === "executor",
  );
  const current = executor?.moduleState as DevelopmentState | undefined;
  const binding = current?.signal?.normalMaintenanceDrawChoice;
  if (
    !f ||
    !executor ||
    current?.kind !== "development" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding?.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    action.actionId !== f.action.actionId ||
    binding.choiceId !== f.choice.choiceId ||
    binding.choiceSource !== f.source ||
    binding.sourceCardId !== f.card.instanceId ||
    !current.signal.actionIds.includes(action.actionId) ||
    !f.choice.options.some(
      (o) => o.id === binding.selectedOptionId && o.selectable !== false,
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the current maintenance draw to the selected Development plan, step, source and exact Engine choice.",
    );
  return [binding.selectedOptionId];
}
