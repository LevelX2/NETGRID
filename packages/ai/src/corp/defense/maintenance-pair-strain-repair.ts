import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { exactCurrentChoiceAction, unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";

const choiceSource = "corp.maintenance_pair_strain_repair";

function facts(input: AiDecisionInput) {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (input.side !== "corp" || choice?.source !== choiceSource) return;
  const action = exactCurrentChoiceAction(input, choice);
  const card = view.own.heapOrArchives.find((c) => c.instanceId === choice.sourceCardInstanceId);
  const effect = card?.definitionId !== undefined
    ? planningCardByDefinitionId(card.definitionId)?.engine.abilities?.find((a) => a.kind === "on_play")?.effects[0]
    : undefined;
  if (!action || !card?.known || !card.faceup ||
      card.definitionId === undefined || card.definitionId !== choice.sourceCardDefinitionId ||
      effect?.kind !== "repair_maintained_cards" || effect.optionalIceRepairAfterTwo !== true ||
      choice.kind !== "select_option" || choice.side !== "corp" ||
      choice.minSelections !== 1 || choice.maxSelections !== 1 || choice.stateVersion !== view.stateVersion)
    throw Error("corp_maintenance_pair_repair_offer_invalid");
  const targets = choice.options.flatMap((option) => {
    if (option.selectable === false) throw Error("corp_maintenance_pair_repair_option_disabled");
    if (option.id === "decline" && option.value === "decline") return [];
    const fort = view.servers.find((s) => s.id === option.metadata?.targetServerId);
    const index = Number(option.metadata?.targetIcePosition);
    const ice = fort?.ice.at(index);
    if (!fort || !Number.isSafeInteger(index) || index < 0 || !ice?.known || ice.owner !== "corp" || ice.controller !== "corp" || ice.definitionId === undefined ||
        (ice.counters?.strain ?? 0) < 1 || option.id !== `repair:${ice.instanceId}` ||
        option.value !== ice.instanceId || option.metadata?.targetCardInstanceId !== ice.instanceId ||
        option.metadata?.amount !== 1)
      throw Error("corp_maintenance_pair_repair_option_unbound");
    return [{ ice, fort, option }];
  });
  if (!targets.length || choice.options.length !== targets.length + 1 ||
      new Set(targets.map((target) => target.ice.instanceId)).size !== targets.length)
    throw Error("corp_maintenance_pair_repair_options_incomplete");
  return { choice, action, card, targets };
}

export function corpMaintenancePairStrainRepairSignal(
  input: AiDecisionInput, candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const f = facts(input);
  if (!f) return;
  if (!candidates.some((c) => c.actionId === f.action.actionId && c.semanticActionType === "choice.resolve"))
    throw Error("corp_maintenance_pair_repair_action_missing");
  // No click or credit cost; prefer restoring currently active defensive strength.
  const target = f.targets.sort((a, b) =>
    Number(Boolean(b.ice.rezzed && !b.ice.maintenance)) - Number(Boolean(a.ice.rezzed && !a.ice.maintenance)) ||
    Number(a.ice.strength ?? 0) - Number(b.ice.strength ?? 0) ||
    String(a.option.id).localeCompare(String(b.option.id)),
  )[0]!;
  return {
    kind: "generic",
    defenseId: `maintenance-pair-repair:${f.choice.choiceId}`,
    serverId: target.fort.id,
    phase: "resolve_maintenance_pair_strain_repair",
    sourceDefinitionIds: [f.card.definitionId!],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode: "corp_binds_free_strain_repair_after_two_overloaded_cards",
    choiceResolution: {
      kind: "maintenance_pair_strain_repair", choiceSource, choiceId: f.choice.choiceId,
      sourceStateVersion: input.playerView.stateVersion, sourceCardId: f.card.instanceId,
      selectedOptionId: String(target.option.id),
    },
  };
}

export function selectedCorpMaintenancePairStrainRepair(
  input: AiDecisionInput, action: LegalAction, portfolio?: ResidentPlanPortfolio,
): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find((instance) =>
    instance.instanceId === portfolio.executorInstanceId &&
    instance.moduleId === "corp.defend_servers" && instance.executionState === "executor",
  );
  const state = executor?.moduleState as { kind?: string; signals?: CorpGenericDefenseSignal[] } | undefined;
  const signal = state?.signals?.find((current) =>
    current.phase === "resolve_maintenance_pair_strain_repair" && current.actionIds?.length === 1 &&
    current.actionIds[0] === action.actionId,
  );
  const receipt = signal?.choiceResolution;
  if (!f || portfolio?.stateVersion !== input.playerView.stateVersion || state?.kind !== "defense" ||
    receipt?.kind !== "maintenance_pair_strain_repair" || f.action.actionId !== action.actionId ||
    receipt.choiceSource !== choiceSource || receipt.choiceId !== f.choice.choiceId ||
    receipt.sourceStateVersion !== input.playerView.stateVersion || receipt.sourceCardId !== f.card.instanceId ||
    !f.targets.some(({ option, fort }) => option.id === receipt.selectedOptionId && fort.id === signal?.serverId))
    throw unresolvedChoiceFailure(input, action, "Preserve the Defense executor's exact current maintenance-pair strain choice.");
  return [receipt.selectedOptionId];
}
