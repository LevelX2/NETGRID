import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
  type PendingChoiceOptions,
} from "../../runtime/plan-bound-choice-contract";

const choiceSource = "runner_end.rez_temporarily_derezzed_ice";

function currentChoice(input: AiDecisionInput, action?: LegalAction) {
  const choice = input.playerView.pendingChoice;
  if (
    input.side !== "corp" ||
    choice?.source !== choiceSource ||
    choice.side !== "corp" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    !action ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    return;
  const target = choice.options[0]?.metadata;
  const server = input.playerView.servers.find(
    ({ id }) => id === target?.targetServerId,
  );
  const position = target?.targetIcePosition;
  const ice = typeof position === "number" && server?.ice[position];
  if (
    !server ||
    !ice ||
    !ice.known ||
    ice.rezzed !== false ||
    !ice.temporaryTurnRezLocked ||
    ice.definitionId === undefined ||
    ice.instanceId !== target?.targetCardInstanceId ||
    ice.definitionId !== choice.options[0]?.card?.definitionId ||
    !choice.options.some((option) => option.id === "decline") ||
    !choice.options.some((option) => option.id.startsWith("rez:")) ||
    choice.options.some(
      ({ metadata, card, id, value, selectable }) =>
        selectable === false ||
        metadata?.targetCardInstanceId !== ice.instanceId ||
        metadata.targetServerId !== server.id ||
        metadata.targetIcePosition !== position ||
        card?.definitionId !== ice.definitionId ||
        (id !== "decline" &&
          (typeof value !== "string" || id !== `rez:${value}`)),
    )
  )
    return;
  return { choice, ice, server, action };
}

export function temporaryNamedIceRezSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpGenericDefenseSignal | undefined {
  const choice = input.playerView.pendingChoice;
  const record = currentChoice(input, exactCurrentChoiceAction(input, choice));
  if (
    !record ||
    !candidates.some(({ actionId }) => actionId === record.action.actionId)
  )
    return;
  const { ice, server, action } = record;
  const onRez = planningCardByDefinitionId(ice.definitionId!)?.engine.lifecycle
    ?.on_rez;
  // A conventional free rez protects the fort without debiting its budget.
  // Decline a publicly printed bad-publicity consequence rather than treating
  // a zero-credit rez as free of all strategic cost.
  const riskyRez =
    onRez?.some((effect) => effect.kind === "add_bad_publicity") ?? false;
  const selected = record.choice.options.find(({ id }) =>
    riskyRez ? id === "decline" : id.startsWith("rez:"),
  );
  if (!selected) return;
  return {
    kind: "generic",
    defenseId: `temporary-named-ice-rez:${record.choice.choiceId}`,
    serverId: server.id,
    phase: "resolve_temporary_named_ice_rez",
    sourceDefinitionIds: [ice.definitionId!],
    actionIds: [action.actionId],
    targetIceInstanceId: ice.instanceId,
    urgent: true,
    value: 1_000,
    evidenceCode: riskyRez
      ? "temporary_free_rez_avoids_publicity"
      : "temporary_free_rez_restores_defense",
    choiceResolution: {
      kind: "temporary_named_ice_rez",
      choiceId: record.choice.choiceId,
      choiceSource,
      sourceStateVersion: record.choice.stateVersion,
      targetIceInstanceId: ice.instanceId,
      selectedOptionId: selected.id,
    },
  };
}

export function selectedTemporaryNamedIceRez(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  options: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string[] {
  const record = currentChoice(input, action);
  const portfolio = currentPortfolio ?? residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.defend_servers" &&
      instance.executionState === "executor",
  );
  const state = executor?.moduleState as
    | { kind?: string; signals?: CorpGenericDefenseSignal[] }
    | undefined;
  const signal = state?.signals?.find(
    (candidate) =>
      candidate.phase === "resolve_temporary_named_ice_rez" &&
      candidate.actionIds?.length === 1 &&
      candidate.actionIds[0] === action.actionId,
  );
  const bound = signal?.choiceResolution;
  if (
    !record ||
    record.choice.choiceId !== choice.choiceId ||
    state?.kind !== "defense" ||
    portfolio?.side !== "corp" ||
    portfolio.stateVersion !== input.playerView.stateVersion ||
    bound?.kind !== "temporary_named_ice_rez" ||
    bound.choiceId !== choice.choiceId ||
    bound.choiceSource !== choice.source ||
    bound.sourceStateVersion !== choice.stateVersion ||
    bound.targetIceInstanceId !== record.ice.instanceId ||
    signal?.serverId !== record.server.id ||
    !options.some(({ id }) => id === bound.selectedOptionId)
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind this free rez or decline to the exact Corp defense executor and public ICE slot.",
    );
  return [bound.selectedOptionId];
}
