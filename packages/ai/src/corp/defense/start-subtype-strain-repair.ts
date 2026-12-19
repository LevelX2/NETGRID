import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { exactCurrentChoiceAction, unresolvedChoiceFailure } from "../../runtime/plan-bound-choice-contract";

const choiceSource = "corp_start.subtype_strain_repair";

function facts(input: AiDecisionInput) {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (input.side !== "corp" || choice?.source !== choiceSource) return;
  const action = exactCurrentChoiceAction(input, choice);
  const fort = view.servers.find((s) => s.root.some((c) => c.instanceId === choice.sourceCardInstanceId));
  const card = visibleInstalledRoot(fort).find((c) => c.instanceId === choice.sourceCardInstanceId);
  const rule = card?.definitionId !== undefined
    ? planningCardByDefinitionId(card.definitionId)?.engine.lifecycle?.on_corp_start_optional_strain_repair
    : undefined;
  if (!action || !fort || !card?.known || !card.rezzed || card.definitionId === undefined ||
      card.definitionId !== choice.sourceCardDefinitionId || !rule ||
      choice.kind !== "select_option" || choice.side !== "corp" || choice.minSelections !== 1 ||
      choice.maxSelections !== 1 || choice.stateVersion !== view.stateVersion)
    throw Error("corp_start_subtype_strain_repair_offer_invalid");
  const targets = choice.options.flatMap((option) => {
    if (option.selectable === false) throw Error("corp_start_subtype_strain_repair_option_disabled");
    if (option.id === "decline") return [];
    const ice = fort.ice.find((c) => option.id === `repair:${c.instanceId}`);
    if (!ice?.known || ice.definitionId === undefined)
      throw Error("corp_start_subtype_strain_repair_option_unbound");
    return [{ ice, option }];
  });
  if (!targets.length || choice.options.length !== targets.length + 1)
    throw Error("corp_start_subtype_strain_repair_options_incomplete");
  return { choice, action, fort, card, targets };
}

export function corpStartSubtypeStrainRepairSignal(input: AiDecisionInput, candidates: readonly ActionSemanticCandidate[]): CorpGenericDefenseSignal | undefined {
  const f = facts(input);
  if (!f) return;
  if (!candidates.some((c) => c.actionId === f.action.actionId && c.semanticActionType === "choice.resolve"))
    throw Error("corp_start_subtype_strain_repair_action_missing");
  // No click or credit cost. Prefer restoring active defensive strength first.
  f.targets.sort((a,b) => Number(Boolean(b.ice.rezzed)) - Number(Boolean(a.ice.rezzed)) ||
    Number(a.ice.strength ?? 0) - Number(b.ice.strength ?? 0) ||
    String(a.option.id).localeCompare(String(b.option.id)));
  return {
    kind: "generic",
    defenseId: `start-subtype-strain-repair:${f.choice.choiceId}`,
    serverId: f.fort.id,
    phase: "resolve_start_subtype_strain_repair",
    sourceDefinitionIds: [f.card.definitionId!],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode: "corp_binds_start_subtype_strain_repair",
    choiceResolution: {
      kind: "start_subtype_strain_repair", choiceSource, choiceId: f.choice.choiceId,
      sourceStateVersion: input.playerView.stateVersion, sourceCardId: f.card.instanceId,
      selectedOptionId: String(f.targets[0]!.option.id),
    },
  };
}

export function selectedCorpStartSubtypeStrainRepair(input: AiDecisionInput, action: LegalAction, portfolio?: ResidentPlanPortfolio): string[] {
  const f = facts(input);
  const executor = portfolio?.instances.find((instance) =>
    instance.instanceId === portfolio.executorInstanceId &&
    instance.moduleId === "corp.defend_servers" && instance.executionState === "executor",
  );
  const state = executor?.moduleState as { kind?: string; signals?: CorpGenericDefenseSignal[] } | undefined;
  const signal = state?.signals?.find((current) =>
    current.phase === "resolve_start_subtype_strain_repair" && current.actionIds?.length === 1 &&
    current.actionIds[0] === action.actionId,
  );
  const receipt = signal?.choiceResolution;
  if (!f || portfolio?.stateVersion !== input.playerView.stateVersion || state?.kind !== "defense" ||
    signal?.serverId !== f.fort.id || receipt?.kind !== "start_subtype_strain_repair" ||
    f.action.actionId !== action.actionId || receipt.choiceSource !== choiceSource ||
    receipt.choiceId !== f.choice.choiceId || receipt.sourceStateVersion !== input.playerView.stateVersion ||
    receipt.sourceCardId !== f.card.instanceId ||
    !f.targets.some(({ option }) => option.id === receipt.selectedOptionId))
    throw unresolvedChoiceFailure(input, action, "Preserve the Defense executor's current bound start repair choice.");
  return [receipt.selectedOptionId];
}
