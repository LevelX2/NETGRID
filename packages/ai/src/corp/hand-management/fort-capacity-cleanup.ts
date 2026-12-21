import type { AiDecisionInput, LegalAction } from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { HandState } from "./hand-management-plan-module";
import type {
  CorpHandCardChoiceBinding,
  CorpHandManagementSignal,
} from "./hand-management-types";

export const fortCapacityCleanupSource =
  "card_implementation.fort_capacity_cleanup";

function currentFortCapacityCleanup(input: AiDecisionInput) {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (input.side !== "corp" || choice?.source !== fortCapacityCleanupSource)
    return undefined;
  const continuation = choice.continuation;
  const action = exactCurrentChoiceAction(input, choice);
  const event = input.eventTail.at(-1);
  if (
    !action ||
    choice.side !== "corp" ||
    choice.kind !== "select_cards" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    continuation?.family !== "corp_fort_capacity_cleanup" ||
    continuation.createdAtStateVersion !== view.stateVersion ||
    continuation.sourceCardDefinitionId !== choice.sourceCardDefinitionId ||
    !event ||
    event.stateVersionBefore !== view.stateVersion - 1 ||
    event.stateVersionAfter !== view.stateVersion ||
    event.turnSerial !== view.turnSerial ||
    event.publicPayload?.serverId !== continuation.serverId
  )
    return undefined;
  const root = view.servers.find((s) => s.id === continuation.serverId)?.root;
  const paid = continuation.paidActivatedAbility;
  const payload = event.publicPayload;
  if (paid) {
    if (
      view.timingPoint !== "corp_action.main" ||
      event.type !== "activated_card_ability" ||
      payload.actor !== "corp" ||
      payload.sourceCardInstanceId !== paid.sourceCardId ||
      payload.sourceDefinitionId !== paid.sourceDefinitionId ||
      !root?.some(
        (card) =>
          card.known &&
          card.rezzed &&
          card.instanceId === paid.sourceCardId &&
          card.definitionId === paid.sourceDefinitionId,
      ) ||
      !payload.resolvedEffects?.some(
        (effect) =>
          effect.kind === "trash_card" &&
          effect.cardDefinitionId === continuation.sourceCardDefinitionId &&
          effect.serverId === continuation.serverId &&
          effect.sourceDefinitionId === paid.sourceDefinitionId,
      )
    )
      return undefined;
  } else if (
    view.timingPoint !== "access.resolve_card" ||
    event.type !== "trash_accessed_card" ||
    payload.actor !== "runner" ||
    payload.cardDefinitionId !== continuation.sourceCardDefinitionId
  )
    return undefined;
  const options = choice.options.flatMap((option) => {
    const card = root?.find((entry) => entry.instanceId === option.value);
    return option.selectable !== false &&
      card?.known &&
      option.card?.instanceId === card.instanceId &&
      option.card.definitionId === card.definitionId
      ? [{ option, card }]
      : [];
  });
  const expected = continuation.candidateCardInstanceIds;
  if (
    expected.length < 2 ||
    options.length !== choice.options.length ||
    !options.length ||
    new Set(options.map(({ option }) => option.id)).size !== options.length ||
    new Set(options.map(({ card }) => card.instanceId)).size !==
      options.length ||
    (paid
      ? options.some(({ card }) => !expected.includes(card.instanceId))
      : options.length !== expected.length ||
        options.some(({ card }, i) => card.instanceId !== expected[i]))
  )
    return undefined;

  return { choice, action, options };
}

export function corpFortCapacityCleanupSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): CorpHandManagementSignal | undefined {
  const facts = currentFortCapacityCleanup(input);
  if (!facts) return;
  if (
    !candidates.some(
      (entry) =>
        entry.actionId === facts.action.actionId &&
        entry.semanticActionType === "choice.resolve",
    )
  )
    throw unresolvedChoiceFailure(
      input,
      facts.action,
      "Bind the current mandatory fort capacity cleanup to its Hand plan.",
    );
  const ranked = facts.options
    .slice()
    .sort(
      (a, b) =>
        Number(a.card.type === "agenda") - Number(b.card.type === "agenda") ||
        (a.card.advancementCounters ?? 0) - (b.card.advancementCounters ?? 0) ||
        Number(a.card.rezzed) - Number(b.card.rezzed) ||
        (a.card.counters?.bit ?? 0) - (b.card.counters?.bit ?? 0) ||
        (a.card.rezCost ?? 0) - (b.card.rezCost ?? 0) ||
        a.option.id.localeCompare(b.option.id),
    );
  return {
    handPlanId: `fort_capacity:${facts.choice.choiceId}`,
    phase: "fort_capacity_cleanup",
    actionIds: [facts.action.actionId],
    exactActionRoute: true,
    agendaCount: 0,
    handSize: input.playerView.own.gripOrHq.length,
    maximumHandSize: input.playerView.own.maxHandSize,
    concretePurposeCode:
      "Resolve mandatory fort cleanup while preserving agendas and invested assets.",
    priorityClass: "P3",
    routeAllowed: true,
    value: 1000,
    evidenceCode: "corp_fort_capacity_preserve_agenda_and_invested_cards",
    fortCapacityCleanupChoice: {
      actionId: facts.action.actionId,
      choiceId: facts.choice.choiceId,
      stateVersion: facts.choice.stateVersion,
      source: facts.choice.source,
      selectedOptionIds: [ranked[0]!.option.id],
    } satisfies CorpHandCardChoiceBinding,
  };
}

export function selectedCorpFortCapacityCleanup(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio?: ResidentPlanPortfolio,
): string[] {
  const facts = currentFortCapacityCleanup(input);
  const executor = portfolio?.instances.find(
    (entry) =>
      entry.instanceId === portfolio.executorInstanceId &&
      entry.moduleId === "corp.hand_and_agenda_management" &&
      entry.executionState === "executor",
  );
  const state = executor?.moduleState as HandState | undefined;
  const binding =
    state?.kind === "hand" && state.signal?.phase === "fort_capacity_cleanup"
      ? state.signal.fortCapacityCleanupChoice
      : undefined;
  if (
    !facts ||
    facts.action !== action ||
    !binding ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    binding.actionId !== action.actionId ||
    binding.choiceId !== facts.choice.choiceId ||
    binding.source !== facts.choice.source ||
    binding.stateVersion !== facts.choice.stateVersion ||
    binding.selectedOptionIds.length !== 1 ||
    !facts.options.some(
      ({ option }) => option.id === binding.selectedOptionIds[0],
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Execute fort cleanup only from the current Hand plan and exact Engine choice.",
    );
  return binding.selectedOptionIds;
}
