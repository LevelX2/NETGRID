import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";

function boundReward(input: AiDecisionInput) {
  const view = input.playerView,
    choice = view.pendingChoice;
  if (input.side !== "corp" || choice?.source !== "maintenance.corp_completion")
    return;
  const action = exactCurrentChoiceAction(input, choice),
    id = choice.sourceCardInstanceId;
  const server = view.servers.find((s) =>
    [...visibleInstalledRoot(s), ...s.ice].some((c) => c.instanceId === id),
  );
  const source =
    server && [...visibleInstalledRoot(server), ...server.ice].find((c) => c.instanceId === id);
  const rule =
    source?.known && source.definitionId !== undefined
      ? planningCardByDefinitionId(source.definitionId)?.engine.corpMaintenance
      : undefined;
  if (
    !action ||
    !id ||
    !server ||
    !source?.known ||
    source.definitionId === undefined ||
    !rule ||
    choice.sourceCardDefinitionId !== source.definitionId ||
    !choice.options.some((o) => o.id === "decline")
  )
    throw Error("corp_maintenance_choice_invalid");
  const targets = choice.options.filter((o) => o.id !== "decline");
  const draw = rule.kind === "spend_advancement_for_normal_maintenance";
  if (
    !targets.length ||
    targets.some((o) =>
      draw ? o.id !== "draw" : !server.ice.some((c) => c.instanceId === o.id),
    )
  )
    throw Error("corp_maintenance_target_invalid");
  const selectedOptionId =
    draw && view.own.stackOrRdCount <= rule.draw ? "decline" : targets[0]!.id;
  return {
    action,
    server,
    sourceDefinitionId: source.definitionId,
    resolution: {
      kind: "corp_maintenance" as const,
      choiceId: choice.choiceId,
      sourceCardId: id,
      sourceStateVersion: view.stateVersion,
      selectedOptionId,
    },
  };
}
export function corpMaintenanceChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const f = boundReward(input);
  if (!f) return;
  if (
    !candidates.some(
      (c) =>
        c.actionId === f.action.actionId &&
        c.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_maintenance_choice_candidate_missing");
  return {
    kind: "generic",
    defenseId: "maintenance:" + f.resolution.choiceId,
    serverId: f.server.id,
    phase: "resolve_corp_maintenance",
    sourceDefinitionIds: [f.sourceDefinitionId],
    actionIds: [f.action.actionId],
    urgent: true,
    value: 1000,
    evidenceCode: "corp_normal_maintenance_optional_completion",
    choiceResolution: f.resolution,
  };
}
export function selectCorpMaintenance(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
) {
  const f = boundReward(input);
  const executor = portfolio?.instances.find(
    (i) =>
      i.instanceId === portfolio.executorInstanceId &&
      i.moduleId === "corp.defend_servers" &&
      i.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const r = state?.signals?.find(
    (s) =>
      s.phase === "resolve_corp_maintenance" &&
      s.actionIds?.includes(action.actionId),
  )?.choiceResolution;
  if (
    !f ||
    f.action.actionId !== action.actionId ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    state?.kind !== "defense" ||
    r?.kind !== "corp_maintenance" ||
    r.choiceId !== f.resolution.choiceId ||
    r.sourceCardId !== f.resolution.sourceCardId ||
    r.sourceStateVersion !== f.resolution.sourceStateVersion ||
    r.selectedOptionId !== f.resolution.selectedOptionId
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Current maintenance reward needs a bound Defense decision.",
    );
  return [r.selectedOptionId];
}
