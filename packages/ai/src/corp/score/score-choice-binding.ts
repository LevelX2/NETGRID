import { selectedPaidAdvancementOption } from "./score-paid-advancement-choice";
import {
  type AiDecisionInput,
  type LegalAction,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import type { HandState } from "../hand-management/hand-management-plan-module";
import { decisionEventHistory } from "../../decision-event-history";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import {
  corpScoredAgendaFreeRezProfile,
  corpScoredAgendaHqShuffleProfile,
  corpScoredAgendaIceMarkProfile,
} from "../../runtime/corp-canonical-card-facts";
import {
  exactCurrentChoiceAction,
  type PendingChoice,
  type PendingChoiceOptions,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
export function selectedCorpScoredAgendaStartDrawChoiceOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string {
  const sourceBinding = readCompleteChoiceBindings(
    choice.source,
    "scored_agenda.start_draw_choice",
  );
  const sourceCardId = sourceBinding?.sourceCardId;
  const sourceStateVersion = sourceBinding?.stateVersion;
  const sourceCard = sourceCardId
    ? input.playerView.own.scoreArea.find(
        (card) =>
          card.instanceId === sourceCardId &&
          card.known &&
          card.type === "agenda",
      )
    : undefined;
  const draw = selectableOptions.find(
    (option) => option.id === "draw" && option.value === "draw",
  );
  const skip = selectableOptions.find(
    (option) => option.id === "skip" && option.value === "skip",
  );
  const exactOptions =
    selectableOptions.length === 2 && draw !== undefined && skip !== undefined;
  const exactActionBinding = exactCurrentChoiceAction(input, choice) === action;
  const rdCount = input.playerView.own.stackOrRdCount;
  if (
    input.playerView.timingPoint !== "corp_draw.mandatory_draw" ||
    choice.side !== "corp" ||
    choice.stateVersion !== input.playerView.stateVersion ||
    choice.visibility !== "public" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    sourceStateVersion !== input.playerView.stateVersion ||
    !sourceCard ||
    !exactOptions ||
    !exactActionBinding ||
    !Number.isSafeInteger(rdCount) ||
    rdCount < 0
  ) {
    throw unresolvedChoiceFailure(
      input,
      action,
      "Bind the optional scored-agenda start draw to its exact public source agenda, current Engine choice/action contract, and visible R&D count.",
    );
  }
  const portfolio = currentPortfolio ?? residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (instance) => instance.instanceId === portfolio.executorInstanceId,
  );
  const hand = executor?.moduleState as HandState | undefined;
  const binding =
    hand?.signal.phase === "optional_start_draw_window"
      ? hand.signal.optionalStartDrawChoiceBinding
      : undefined;
  if (
    executor?.moduleId !== "corp.hand_and_agenda_management" ||
    executor.executionState !== "executor" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    hand?.kind !== "hand" ||
    hand.signal.phase !== "optional_start_draw_window" ||
    binding?.actionId !== action.actionId ||
    binding.choiceId !== choice.choiceId ||
    binding.stateVersion !== input.playerView.stateVersion ||
    (binding.selectedOptionId !== "draw" && binding.selectedOptionId !== "skip")
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "The Hand owner must bind the exact optional start-draw decision before resolving its choice.",
    );
  return binding.selectedOptionId;
}

export function selectedCorpScoreAdvancementOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  portfolio = residentPlanPortfolioSnapshot(input),
): string {
  const paidOption = selectedPaidAdvancementOption(input, action, portfolio);
  if (paidOption !== undefined) return paidOption;
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.score_agenda" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: { agendaInstanceId?: unknown };
        choiceContinuation?: {
          family?: unknown;
          selectedActionId?: unknown;
          selectedAtStateVersion?: unknown;
          originSourceCardId?: unknown;
          targetCardId?: unknown;
          sourceCardId?: unknown;
          amount?: unknown;
          placements?: unknown;
        };
      }
    | undefined;
  const continuation = moduleState?.choiceContinuation;
  const choiceContinuation = choice.continuation;
  const targetCardId =
    typeof continuation?.targetCardId === "string"
      ? continuation.targetCardId
      : undefined;
  const isMoveChoice =
    choiceContinuation?.family === "corp_advancement_counter" &&
    choiceContinuation.mode === "move";
  const isPlacementChoice =
    choiceContinuation?.family === "corp_advancement_counter" &&
    choiceContinuation.mode === "place";
  const sourceCardId = continuation?.sourceCardId;
  const amount = continuation?.amount;
  const moveValue =
    isMoveChoice &&
    typeof sourceCardId === "string" &&
    sourceCardId.length > 0 &&
    !sourceCardId.includes("|") &&
    targetCardId !== undefined &&
    targetCardId.length > 0 &&
    !targetCardId.includes("|") &&
    sourceCardId !== targetCardId &&
    typeof amount === "number" &&
    Number.isSafeInteger(amount) &&
    amount > 0
      ? `${sourceCardId}|${targetCardId}|${amount}`
      : undefined;
  const placementSignature = isPlacementChoice
    ? advancementPlacementSignature(continuation?.placements)
    : undefined;
  const matches = selectableOptions.filter(({ value }) =>
    moveValue !== undefined
      ? value === moveValue
      : placementSignature !== undefined &&
        typeof value === "string" &&
        value.split("|").sort().join("|") === placementSignature,
  );
  const optionId = matches.length === 1 ? matches[0]!.id : undefined;
  const requirement = action.choiceRequirements?.[0];
  const exactContinuation =
    input.side === "corp" &&
    portfolio?.side === "corp" &&
    executor !== undefined &&
    moduleState?.kind === "score" &&
    typeof moduleState.signal?.agendaInstanceId === "string" &&
    moduleState.signal.agendaInstanceId === targetCardId &&
    continuation?.family === "corp_advancement_counter" &&
    typeof continuation.selectedActionId === "string" &&
    continuation.selectedActionId.length > 0 &&
    choiceContinuation?.family === "corp_advancement_counter" &&
    choiceContinuation.originActionId === continuation.selectedActionId &&
    typeof continuation.originSourceCardId === "string" &&
    choice.sourceCardInstanceId === continuation.originSourceCardId &&
    choiceContinuation.createdAtStateVersion ===
      input.playerView.stateVersion &&
    continuation.selectedAtStateVersion === portfolio.stateVersion &&
    portfolio.stateVersion + 1 === input.playerView.stateVersion &&
    choice.side === "corp" &&
    choice.kind === "select_option" &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    action.side === "corp" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.timingPoint === input.playerView.timingPoint &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    Array.isArray(requirement.optionIds);
  if (
    !exactContinuation ||
    typeof optionId !== "string" ||
    optionId.length === 0 ||
    !requirement.optionIds.includes(optionId)
  ) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [action.actionId],
      owner: "continuation",
      removalCondition:
        "Bind the advancement choice to the preceding Corp score executor, current LegalAction and one exact selectable move or placement.",
      ...(executor ? { planInstanceId: executor.instanceId } : {}),
    });
  }
  return optionId;
}

export function selectedCorpScoredAgendaSubtypeRevealOptionIds(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string[] {
  const sourceBinding = readCompleteChoiceBindings(
    choice.source,
    "scored_agenda.subtype_reveal",
  );
  const sourceAgendaId = sourceBinding?.sourceCardId;
  const creditPer = sourceBinding?.creditPerCountedIce;
  const sourceStateVersion = sourceBinding?.stateVersion;
  const portfolio = currentPortfolio ?? residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.score_agenda" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: { agendaInstanceId?: unknown; serverId?: unknown };
        choiceContinuation?: {
          family?: unknown;
          selectedActionId?: unknown;
          selectedAtStateVersion?: unknown;
          targetCardId?: unknown;
        };
      }
    | undefined;
  const continuation = moduleState?.choiceContinuation;
  const sourceAgenda = sourceAgendaId
    ? input.playerView.own.scoreArea.find(
        (card) =>
          card.known &&
          card.type === "agenda" &&
          card.instanceId === sourceAgendaId,
      )
    : undefined;
  const installedIceById = new Map(
    input.playerView.servers.flatMap((server) =>
      server.ice
        .filter((ice) => ice.known && ice.type === "ice" && !ice.rezzed)
        .map((ice) => [ice.instanceId, ice] as const),
    ),
  );
  const exactOptions = selectableOptions.every(
    (option) =>
      typeof option.value === "string" &&
      option.id === `card_${option.value}` &&
      installedIceById.has(option.value),
  );
  const selectedOptionIds = selectableOptions.map((option) => option.id);
  const [requirement] = action.choiceRequirements ?? [];
  const exactContinuation =
    input.side === "corp" &&
    sourceAgenda !== undefined &&
    creditPer !== undefined &&
    creditPer > 0 &&
    sourceStateVersion === input.playerView.stateVersion &&
    portfolio !== undefined &&
    portfolio.side === "corp" &&
    (portfolio.stateVersion === input.playerView.stateVersion - 1 ||
      confirmedRunnerPassOpenedScoredAgendaChoice(
        input,
        portfolio.stateVersion,
        sourceAgenda.definitionId,
        moduleState?.signal?.serverId,
        "subtype_reveal",
      )) &&
    executor !== undefined &&
    moduleState?.kind === "score" &&
    moduleState.signal?.agendaInstanceId === sourceAgendaId &&
    continuation?.family === "corp_scored_agenda_on_score" &&
    continuation.targetCardId === sourceAgendaId &&
    continuation.selectedAtStateVersion === portfolio.stateVersion &&
    typeof continuation.selectedActionId === "string" &&
    continuation.selectedActionId.length > 0 &&
    choice.side === "corp" &&
    choice.kind === "select_cards" &&
    choice.sourceCardInstanceId === sourceAgendaId &&
    choice.sourceCardDefinitionId === sourceAgenda.definitionId &&
    choice.visibility === "hidden_info_barrier" &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.minSelections === 0 &&
    choice.maxSelections === selectableOptions.length &&
    selectableOptions.length > 0 &&
    exactOptions &&
    exactCurrentChoiceAction(input, choice) === action &&
    action.side === "corp" &&
    action.type === "resolve_choice" &&
    action.source === "game_rule" &&
    action.timingPoint === input.playerView.timingPoint &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 0 &&
    requirement.maxSelections === selectableOptions.length &&
    requirement.optionIds.length === selectedOptionIds.length &&
    selectedOptionIds.every((optionId) =>
      requirement.optionIds.includes(optionId),
    );
  if (!exactContinuation || !executor) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map(
        (legalAction) => legalAction.type,
      ),
      unresolvedActionIds: [action.actionId],
      owner: "continuation",
      removalCondition:
        "Bind scored-agenda subtype reveals to the immediately preceding resident Corp score executor, exact scored agenda and complete current Engine option set.",
      ...(executor ? { planInstanceId: executor.instanceId } : {}),
    });
  }
  return selectedOptionIds;
}

export function selectedCorpScoredAgendaIceMarkOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string[] {
  const sourceBinding = readCompleteChoiceBindings(
    choice.source,
    "card_implementation_primitive.select_rezzed_ice_mark_modifier",
  );
  const sourceAgendaId = sourceBinding?.sourceCardId;
  const sourceStateVersion = sourceBinding?.stateVersion;
  const portfolio = currentPortfolio ?? residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.score_agenda" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: { agendaInstanceId?: unknown; serverId?: unknown };
        choiceContinuation?: {
          family?: unknown;
          selectedActionId?: unknown;
          selectedAtStateVersion?: unknown;
          targetCardId?: unknown;
          iceMarkChoiceBinding?: {
            sourceCapabilityId?: unknown;
            targetPurpose?: unknown;
            targetCardId?: unknown;
            targetDefinitionId?: unknown;
          };
        };
      }
    | undefined;
  const continuation = moduleState?.choiceContinuation;
  const binding = continuation?.iceMarkChoiceBinding;
  const sourceAgenda = sourceAgendaId
    ? input.playerView.own.scoreArea.find(
        (card) => card.instanceId === sourceAgendaId,
      )
    : undefined;
  const sourceProfile = corpScoredAgendaIceMarkProfile(
    sourceAgenda?.definitionId,
  );
  const targetCard = input.playerView.servers
    .flatMap((server) => server.ice)
    .find((ice) => ice.instanceId === binding?.targetCardId);
  const matchingTargetOptions = selectableOptions.filter(
    (option) => option.value === binding?.targetCardId,
  );
  const [requirement] = action.choiceRequirements ?? [];
  const exactContinuation =
    input.side === "corp" &&
    choice.side === "corp" &&
    choice.kind === "select_cards" &&
    choice.visibility === "public" &&
    choice.stateVersion === input.playerView.stateVersion &&
    sourceStateVersion === input.playerView.stateVersion &&
    choice.sourceCardInstanceId === sourceAgendaId &&
    choice.sourceCardDefinitionId === sourceAgenda?.definitionId &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    portfolio !== undefined &&
    portfolio.side === "corp" &&
    (portfolio.stateVersion === input.playerView.stateVersion - 1 ||
      confirmedRunnerPassOpenedScoredAgendaChoice(
        input,
        portfolio.stateVersion,
        sourceAgenda?.definitionId,
        moduleState?.signal?.serverId,
        "ice_mark",
      )) &&
    executor !== undefined &&
    moduleState?.kind === "score" &&
    moduleState.signal?.agendaInstanceId === sourceAgendaId &&
    continuation?.family === "corp_scored_agenda_on_score" &&
    continuation.targetCardId === sourceAgendaId &&
    continuation.selectedAtStateVersion === portfolio.stateVersion &&
    typeof continuation.selectedActionId === "string" &&
    continuation.selectedActionId.length > 0 &&
    sourceAgenda?.known === true &&
    sourceAgenda.type === "agenda" &&
    sourceProfile !== undefined &&
    binding?.sourceCapabilityId === sourceProfile.sourceCapabilityId &&
    binding.targetPurpose === sourceProfile.targetPurpose &&
    targetCard?.known === true &&
    targetCard.type === "ice" &&
    targetCard.rezzed === true &&
    targetCard.definitionId === binding.targetDefinitionId &&
    matchingTargetOptions.length === 1 &&
    exactCurrentChoiceAction(input, choice) === action &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    requirement.optionIds.length === selectableOptions.length &&
    selectableOptions.every((option) =>
      requirement.optionIds.includes(option.id),
    );
  if (!exactContinuation) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map(
        (legalAction) => legalAction.type,
      ),
      unresolvedActionIds: [action.actionId],
      owner: "continuation",
      removalCondition:
        "Bind the scored-agenda ICE-mark target to the immediately preceding resident Corp score executor, canonical source capability, Defense-selected visible rezzed ICE and current Engine choice contract.",
      ...(executor ? { planInstanceId: executor.instanceId } : {}),
    });
  }
  return [matchingTargetOptions[0]!.id];
}

export function selectedCorpScoredAgendaFreeRezOptionId(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  currentPortfolio?: ResidentPlanPortfolio,
): string[] {
  const sourceBinding = readCompleteChoiceBindings(
    choice.source,
    "card_implementation.scored_agenda_free_rez",
  );
  const sourceAgendaId = sourceBinding?.sourceCardId;
  const sourceStateVersion = sourceBinding?.stateVersion;
  const portfolio = currentPortfolio ?? residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.score_agenda" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: { agendaInstanceId?: unknown; serverId?: unknown };
        choiceContinuation?: {
          family?: unknown;
          selectedActionId?: unknown;
          selectedAtStateVersion?: unknown;
          targetCardId?: unknown;
          freeRezChoiceBinding?: {
            sourceCapabilityId?: unknown;
            targetPurpose?: unknown;
            targetCardId?: unknown;
            targetDefinitionId?: unknown;
            selectedVariantId?: unknown;
            selectedOptionId?: unknown;
          };
        };
      }
    | undefined;
  const continuation = moduleState?.choiceContinuation;
  const binding = continuation?.freeRezChoiceBinding;
  const sourceAgenda = sourceAgendaId
    ? input.playerView.own.scoreArea.find(
        (card) => card.instanceId === sourceAgendaId,
      )
    : undefined;
  const sourceProfile = corpScoredAgendaFreeRezProfile(
    sourceAgenda?.definitionId,
  );
  const targetCard = input.playerView.servers
    .flatMap((server) => server.ice)
    .find((ice) => ice.instanceId === binding?.targetCardId);
  const matchingTargetOptions = selectableOptions.filter(
    (option) =>
      option.id === binding?.selectedOptionId &&
      option.value === `${binding?.targetCardId}|${binding?.selectedVariantId}`,
  );
  const [requirement] = action.choiceRequirements ?? [];
  const exactContinuation =
    input.side === "corp" &&
    choice.side === "corp" &&
    choice.kind === "select_option" &&
    choice.visibility === "hidden_info_barrier" &&
    choice.stateVersion === input.playerView.stateVersion &&
    sourceStateVersion === input.playerView.stateVersion &&
    choice.choiceId ===
      `v162_scored_agenda_free_rez_${input.playerView.stateVersion}` &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    portfolio !== undefined &&
    portfolio.side === "corp" &&
    (portfolio.stateVersion === input.playerView.stateVersion - 1 ||
      confirmedRunnerPassOpenedScoredAgendaChoice(
        input,
        portfolio.stateVersion,
        sourceAgenda?.definitionId,
        moduleState?.signal?.serverId,
        "free_rez",
      )) &&
    executor !== undefined &&
    moduleState?.kind === "score" &&
    moduleState.signal?.agendaInstanceId === sourceAgendaId &&
    continuation?.family === "corp_scored_agenda_on_score" &&
    continuation.targetCardId === sourceAgendaId &&
    continuation.selectedAtStateVersion === portfolio.stateVersion &&
    typeof continuation.selectedActionId === "string" &&
    continuation.selectedActionId.length > 0 &&
    sourceAgenda?.known === true &&
    sourceAgenda.type === "agenda" &&
    sourceProfile !== undefined &&
    binding?.sourceCapabilityId === sourceProfile.sourceCapabilityId &&
    binding.targetPurpose === sourceProfile.targetPurpose &&
    targetCard?.known === true &&
    targetCard.type === "ice" &&
    targetCard.rezzed === false &&
    targetCard.definitionId === binding.targetDefinitionId &&
    binding.selectedOptionId ===
      `rez_${binding.targetCardId}_${binding.selectedVariantId}` &&
    matchingTargetOptions.length === 1 &&
    exactCurrentChoiceAction(input, choice) === action &&
    action.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    requirement.optionIds.length === selectableOptions.length &&
    selectableOptions.every((option) =>
      requirement.optionIds.includes(option.id),
    );
  if (!exactContinuation) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map(
        (legalAction) => legalAction.type,
      ),
      unresolvedActionIds: [action.actionId],
      owner: "continuation",
      removalCondition:
        "Bind the scored-agenda free-rez target and exact rez variant to the immediately preceding resident Corp score executor, canonical source capability, exact visible ICE and current Engine choice contract.",
      ...(executor ? { planInstanceId: executor.instanceId } : {}),
    });
  }
  return [matchingTargetOptions[0]!.id];
}

/** A Runner response is the only supported extra step: the public Engine
 * journal must prove it actually opened this agenda's particular continuation.
 * A two-version distance alone does not establish an origin. */
function confirmedRunnerPassOpenedScoredAgendaChoice(
  input: AiDecisionInput,
  scoreVersion: number,
  agendaDefinitionId: number | undefined,
  fort: unknown,
  family: "free_rez" | "hq_shuffle" | "ice_mark" | "subtype_reveal",
): boolean {
  const view = input.playerView;
  if (
    scoreVersion + 2 !== view.stateVersion ||
    !agendaDefinitionId ||
    typeof fort !== "string"
  )
    return false;
  const [scored, passed, extra] = decisionEventHistory(input).filter(
    (event) => event.stateVersionBefore >= scoreVersion,
  );
  return (
    !!scored &&
    !!passed &&
    !extra &&
    scored.stateVersionBefore === scoreVersion &&
    scored.stateVersionAfter === scoreVersion + 1 &&
    passed.stateVersionBefore === scored.stateVersionAfter &&
    passed.stateVersionAfter === view.stateVersion &&
    scored.turnSerial === view.turnSerial &&
    passed.turnSerial === scored.turnSerial &&
    scored.type === "score_agenda" &&
    scored.publicPayload.actionType === "score_agenda" &&
    scored.publicPayload.actor === "corp" &&
    scored.publicPayload.cardDefinitionId === agendaDefinitionId &&
    scored.publicPayload.serverId === fort &&
    passed.type === "resolve_choice" &&
    passed.publicPayload.actionType === "resolve_choice" &&
    passed.publicPayload.actor === "runner" &&
    passed.publicPayload.targets?.scoredFromServerId === fort &&
    (family === "free_rez"
      ? passed.publicPayload.scoredAgendaFreeRezChoiceOpened === true
      : family === "ice_mark"
        ? passed.publicPayload.sourceDefinitionId === agendaDefinitionId &&
          passed.publicPayload.abilityId ===
            "scored_rezzed_ice_mark_modifier_choice"
        : family === "subtype_reveal"
          ? passed.publicPayload.abilityId === "scored_subtype_reveal"
          : passed.publicPayload.hiddenZoneBarrier === true &&
            passed.publicPayload.hiddenZoneAction ===
              "scored_agenda_hq_agenda_shuffle_credits_choice")
  );
}

export function residentCorpScoredAgendaHqShuffleBinding(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  selectableOptions: PendingChoiceOptions,
  portfolio = residentPlanPortfolioSnapshot(input),
): { planInstanceId: string; selectedOptionIds: string[] } {
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === portfolio.executorInstanceId &&
      instance.moduleId === "corp.score_agenda" &&
      instance.executionState === "executor",
  );
  const moduleState = executor?.moduleState as
    | {
        kind?: unknown;
        signal?: { agendaInstanceId?: unknown; serverId?: unknown };
        choiceContinuation?: {
          family?: unknown;
          selectedActionId?: unknown;
          selectedAtStateVersion?: unknown;
          targetCardId?: unknown;
          hqAgendaShuffleChoiceBinding?: {
            sourceCapabilityId?: unknown;
            creditPerAgendaPoint?: unknown;
            selectedCardInstanceIds?: unknown;
          };
        };
      }
    | undefined;
  const continuation = moduleState?.choiceContinuation;
  const choiceContinuation = choice.continuation;
  const sourceAgenda =
    choiceContinuation?.family === "corp_scored_agenda_hq_shuffle"
      ? input.playerView.own.scoreArea.find(
          (card) => card.instanceId === choiceContinuation.agendaInstanceId,
        )
      : undefined;
  const knownHqAgendaIds = input.playerView.own.gripOrHq
    .filter((card) => card.known && card.type === "agenda")
    .map((card) => card.instanceId)
    .sort();
  const boundSelection = continuation?.hqAgendaShuffleChoiceBinding;
  const boundCardInstanceIds = Array.isArray(
    boundSelection?.selectedCardInstanceIds,
  )
    ? boundSelection.selectedCardInstanceIds.filter(
        (cardId): cardId is string => typeof cardId === "string",
      )
    : [];
  const selectedOptionIds = boundCardInstanceIds.flatMap((cardId) => {
    const option = selectableOptions.find(
      (candidate) => candidate.value === cardId,
    );
    return option ? [option.id] : [];
  });
  const allOptionIds = selectableOptions.map((option) => option.id);
  const [choiceRequirement] = action.choiceRequirements ?? [];
  const optionAgendaIds = selectableOptions
    .map((option) =>
      typeof option.value === "string" ? option.value : undefined,
    )
    .filter((cardId): cardId is string => cardId !== undefined)
    .sort();
  const exactContinuation =
    choiceContinuation?.family === "corp_scored_agenda_hq_shuffle" &&
    choiceContinuation.createdAtStateVersion ===
      input.playerView.stateVersion &&
    exactCurrentChoiceAction(input, choice) === action &&
    action.choiceRequirements?.length === 1 &&
    choiceRequirement?.choiceId === choice.choiceId &&
    choiceRequirement.minSelections === choice.minSelections &&
    choiceRequirement.maxSelections === choice.maxSelections &&
    choiceRequirement.optionIds.length === allOptionIds.length &&
    choiceRequirement.optionIds.every(
      (optionId, index) => optionId === allOptionIds[index],
    ) &&
    portfolio !== undefined &&
    executor !== undefined &&
    moduleState?.kind === "score" &&
    moduleState.signal?.agendaInstanceId ===
      choiceContinuation.agendaInstanceId &&
    continuation?.family === "corp_scored_agenda_on_score" &&
    typeof continuation.selectedActionId === "string" &&
    continuation.selectedActionId.length > 0 &&
    choiceContinuation.originActionId === continuation.selectedActionId &&
    continuation.selectedAtStateVersion === portfolio.stateVersion &&
    continuation.targetCardId === choiceContinuation.agendaInstanceId &&
    (portfolio.stateVersion + 1 === input.playerView.stateVersion ||
      confirmedRunnerPassOpenedScoredAgendaChoice(
        input,
        portfolio.stateVersion,
        sourceAgenda?.definitionId,
        moduleState?.signal?.serverId,
        "hq_shuffle",
      )) &&
    choice.kind === "select_cards" &&
    choice.visibility === "hidden_info_barrier" &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.minSelections === 0 &&
    choice.maxSelections === selectableOptions.length &&
    optionAgendaIds.length === selectableOptions.length &&
    optionAgendaIds.length === knownHqAgendaIds.length &&
    optionAgendaIds.every(
      (cardId, index) => cardId === knownHqAgendaIds[index],
    ) &&
    sourceAgenda?.known === true &&
    sourceAgenda.type === "agenda" &&
    (() => {
      const profile = corpScoredAgendaHqShuffleProfile(
        sourceAgenda.definitionId,
      );
      return (
        profile !== undefined &&
        boundSelection?.sourceCapabilityId === profile.sourceCapabilityId &&
        boundSelection.creditPerAgendaPoint === profile.creditPerAgendaPoint &&
        Array.isArray(boundSelection.selectedCardInstanceIds) &&
        boundCardInstanceIds.length ===
          boundSelection.selectedCardInstanceIds.length &&
        new Set(boundCardInstanceIds).size === boundCardInstanceIds.length &&
        boundCardInstanceIds.every((cardId) =>
          knownHqAgendaIds.includes(cardId),
        ) &&
        selectedOptionIds.length === boundCardInstanceIds.length
      );
    })();
  if (!exactContinuation || !executor) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "continuation",
      removalCondition:
        "Bind the scored-agenda HQ shuffle to the immediately preceding resident Corp score executor, exact scored agenda, state version and complete visible HQ-agenda option set.",
      ...(executor ? { planInstanceId: executor.instanceId } : {}),
    });
  }
  return { planInstanceId: executor.instanceId, selectedOptionIds };
}

function advancementPlacementSignature(
  placements: unknown,
): string | undefined {
  if (!Array.isArray(placements) || placements.length === 0) return undefined;
  const targets = new Set<string>();
  const parts: string[] = [];
  for (const placement of placements) {
    const targetId = placement?.targetCardId;
    const amount = placement?.amount;
    if (
      typeof targetId !== "string" ||
      targetId.length === 0 ||
      /[|:]/.test(targetId) ||
      targets.has(targetId) ||
      typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      return undefined;
    }
    targets.add(targetId);
    parts.push(`${targetId}:${amount}`);
  }
  return parts.sort().join("|");
}
