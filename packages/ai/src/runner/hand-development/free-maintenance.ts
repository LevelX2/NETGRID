import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { exactCurrentChoiceAction, unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";
import type { DevelopmentState, RunnerDevelopmentSignal } from "./development-types";

const SOURCE = "runner.on_play_free_maintenance";

function facts(input: AiDecisionInput) {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (input.side !== "runner" || choice?.source !== SOURCE) return;
  const action = exactCurrentChoiceAction(input, choice);
  const card = view.own.heapOrArchives.find((candidate) => candidate.instanceId === choice.sourceCardInstanceId);
  const effect = card?.definitionId === undefined ? undefined
    : planningCardByDefinitionId(card.definitionId)?.engine.abilities?.some((ability) =>
        ability.kind === "on_play" && ability.effects.at(-1)?.kind === "optional_free_maintenance",
      );
  const decline = choice.options.find((option) => option.id === "decline");
  const targets = choice.options.filter((option) => option.id !== "decline");
  if (
    !action || !card?.known || !effect || card.definitionId !== choice.sourceCardDefinitionId ||
    choice.kind !== "select_cards" || choice.visibility !== "hidden_info_barrier" ||
    choice.minSelections !== 1 || choice.maxSelections !== 1 ||
    decline?.value !== "decline" || decline.selectable === false || !targets.length ||
    targets.some((option) =>
      option.selectable === false || option.value !== option.id ||
      !option.card?.known || option.card.instanceId !== option.id ||
      !view.own.rig?.some((installed) => installed.instanceId === option.id && installed.maintenance === true),
    )
  )
    throw Error("runner_free_maintenance_engine_binding_invalid");
  return { choice, action, card, targets };
}

/** A free repair restores a known current rig source: prefer a breaker that
 * currently has no active substitute, then the larger printed price saved. */
export function freeMaintenanceDevelopments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): RunnerDevelopmentSignal[] {
  const f = facts(input);
  if (!f) return [];
  if (!candidates.some((candidate) => candidate.actionId === f.action.actionId && candidate.semanticActionType === "choice.resolve"))
    throw Error("runner_free_maintenance_semantics_missing");
  const score = (option: (typeof f.targets)[number]) => {
    const card = option.card!;
    const role = card.subtypes?.find((subtype) => ["fracter", "decoder", "killer"].includes(subtype));
    const missingRole = role && !input.playerView.own.rig?.some(
      (other) => !other.maintenance && other.subtypes?.includes(role),
    );
    const repairPrice = card.definitionId === undefined ? 0
      : planningCardByDefinitionId(card.definitionId)?.engine.maintenance?.repair.credits ?? 0;
    return (missingRole ? 100 : 0) + repairPrice;
  };
  const top = [...f.targets].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))[0]!;
  return [{
    developmentId: `free-maintenance:${f.choice.choiceId}`,
    targetKind: "capability",
    definitionId: f.card.definitionId!,
    phase: "execute",
    purposeCode: "resolve_current_free_maintenance",
    assignedDomainPlanIds: [],
    duplicateAlreadyInstalled: false,
    affordableOrSupportable: true,
    semanticActionTypes: ["choice.resolve"],
    actionIds: [f.action.actionId],
    priorityClass: "P3",
    value: 1000,
    evidenceCode: "free_maintenance_restores_current_rig",
    freeMaintenanceChoice: {
      choiceId: f.choice.choiceId,
      actionId: f.action.actionId,
      stateVersion: input.playerView.stateVersion,
      sourceCardId: f.card.instanceId,
      selectedOptionId: top.id,
    },
  }];
}

export function selectedFreeMaintenance(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find((instance) =>
    instance.instanceId === portfolio.executorInstanceId &&
    instance.moduleId === "runner.develop_board_and_hand" &&
    instance.executionState === "executor",
  );
  const current = executor?.moduleState as DevelopmentState | undefined;
  const binding = current?.signal?.freeMaintenanceChoice;
  if (!f || current?.kind !== "development" ||
      portfolio?.stateVersion !== input.playerView.stateVersion ||
      binding?.stateVersion !== input.playerView.stateVersion ||
      binding.actionId !== action.actionId || action.actionId !== f.action.actionId ||
      binding.choiceId !== f.choice.choiceId || binding.sourceCardId !== f.card.instanceId ||
      !f.targets.some((option) => option.id === binding.selectedOptionId))
    throw unresolvedChoiceFailure(input, action,
      "Bind the exact free-maintenance offer to the selected Development plan and source.");
  return [binding.selectedOptionId];
}
