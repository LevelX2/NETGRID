import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import type { RunnerHandDevelopmentEvaluation } from "./hand-development-evaluation";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";
import { type DiscardChoiceKeepScore } from "../../runtime/discard-choice-selection";
import {
  compareDiscardKeepScores,
  selectDiscardCardKeys,
} from "../../runtime/discard-choice-selection";
import { runnerCandidateSourceDefinitionId } from "../../runtime/runner-action-source-facts";
import { runnerProgramSearchSourceCardInstanceId } from "../../runtime/runner-program-search-facts";
import { runtimeCardDefinitionForAi } from "../../runtime/card-definition-lookup";
import type { RunnerDevelopmentInstallServices } from "./development-services";
import { type RunnerDevelopmentSignal } from "./development-types";

export function runnerEventInstallChoiceCommitment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[],
  assessProgramInstallTarget: RunnerDevelopmentInstallServices["assessCard"],
): RunnerDevelopmentSignal["eventInstallChoiceCommitment"] | undefined {
  if (candidate.actionType !== "play_event") return undefined;
  const legalAction = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  );
  const quote = legalAction?.payload;
  if (!quote?.runnerEventInstallChoiceQuoteSchemaVersion) return undefined;
  const targets = exactCommaSeparatedTokens(
    quote.runnerEventInstallChoiceQuoteSelectableTargetIds,
  );
  const allowedTypes = exactCommaSeparatedTokens(
    quote.runnerEventInstallChoiceQuoteAllowedTypes,
  );
  const exactQuote =
    quote.runnerEventInstallChoiceQuoteSchemaVersion ===
      "runner-event-install-choice-quote-v1" &&
    quote.runnerEventInstallChoiceQuoteComplete === true &&
    typeof quote.runnerEventInstallChoiceQuoteSourceCapabilityKey ===
      "string" &&
    quote.runnerEventInstallChoiceQuoteSourceCapabilityKey.length > 0 &&
    Number.isSafeInteger(quote.runnerEventInstallChoiceQuoteTemporaryCredits) &&
    Number(quote.runnerEventInstallChoiceQuoteTemporaryCredits) > 0 &&
    allowedTypes !== undefined &&
    allowedTypes.length > 0 &&
    allowedTypes.every((type) => type === "program" || type === "hardware") &&
    new Set(allowedTypes).size === allowedTypes.length &&
    targets !== undefined &&
    targets.length > 0 &&
    legalAction?.side === "runner" &&
    legalAction.type === "play_event" &&
    legalAction.expiresAtStateVersion === input.playerView.stateVersion &&
    candidate.sourceCardInstanceId === legalAction.payload?.cardId &&
    typeof candidate.sourceCardInstanceId === "string" &&
    typeof candidate.sourceDefinitionId === "number";
  if (!exactQuote) {
    throw new PlanResolutionFailure("invalid_plan_identity", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [candidate.actionId],
      owner: "plan_registry",
      removalCondition:
        "Admit an event-install development only from the Engine's exact current private target quote and canonical capability.",
    });
  }
  const quotedTargets = new Set(targets);
  const selectedTarget = handDevelopment.flatMap((evaluation) => {
    const visibleCard = input.playerView.own.gripOrHq.find(
      (card) => card.instanceId === evaluation.cardInstanceId,
    );
    if (
      !quotedTargets.has(evaluation.cardInstanceId) ||
      visibleCard === undefined ||
      visibleCard.known === false ||
      visibleCard.definitionId !== evaluation.definitionId ||
      !new Set<string>(allowedTypes).has(visibleCard.type ?? "")
    ) {
      return [];
    }
    const assessment = assessProgramInstallTarget(input, visibleCard);
    const selectedCards = assessment.selectedCandidates.flatMap((entry) =>
      entry.acceptable &&
      entry.card?.type === "program" &&
      typeof entry.card.instanceId === "string" &&
      Number.isInteger(entry.memoryCost) &&
      entry.memoryCost > 0
        ? [
            {
              cardInstanceId: entry.card.instanceId,
              memoryCost: entry.memoryCost,
            },
          ]
        : [],
    );
    const memoryFreed = selectedCards.reduce(
      (total, entry) => total + entry.memoryCost,
      0,
    );
    if (
      assessment.memoryRequired &&
      (visibleCard.type !== "program" ||
        !Number.isInteger(visibleCard.memoryCost) ||
        Number(visibleCard.memoryCost) <= 0 ||
        !assessment.canFreeRequiredMemory ||
        selectedCards.length === 0 ||
        memoryFreed < assessment.requiredMemoryToFree ||
        memoryFreed !== assessment.memoryFreedBySelectedCandidates)
    ) {
      return [];
    }
    return [{ evaluation, visibleCard, assessment, selectedCards }];
  })[0];
  if (!selectedTarget?.evaluation.definitionId) {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [candidate.actionId],
      owner: "plan_registry",
      removalCondition:
        "The development plan must bind one exact visible target from the Engine-quoted event-install candidates before selecting the event.",
    });
  }
  return {
    sourceActionId: candidate.actionId,
    sourceCardInstanceId: candidate.sourceCardInstanceId!,
    sourceDefinitionId: candidate.sourceDefinitionId!,
    sourceCapabilityKey:
      quote.runnerEventInstallChoiceQuoteSourceCapabilityKey as string,
    targetCardInstanceId: selectedTarget.evaluation.cardInstanceId,
    targetDefinitionId: selectedTarget.evaluation.definitionId,
    ...(selectedTarget.assessment.memoryRequired
      ? {
          installMemorySacrificeBinding: {
            targetCardInstanceId: selectedTarget.evaluation.cardInstanceId,
            targetMemoryCost: selectedTarget.visibleCard.memoryCost!,
            requiredMemoryToFree:
              selectedTarget.assessment.requiredMemoryToFree,
            selectedCards: selectedTarget.selectedCards,
          },
        }
      : {}),
  };
}

function exactCommaSeparatedTokens(value: unknown): string[] | undefined {
  if (typeof value !== "string" || value.length === 0) return undefined;
  const tokens = value.split(",");
  return tokens.every(
    (token) =>
      token.length > 0 && token.trim() === token && !token.includes("|"),
  ) && new Set(tokens).size === tokens.length
    ? tokens
    : undefined;
}

export function runnerCandidateExecutesHeapRecovery(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  const action = input.legalActions.find(
    (entry) => entry.actionId === candidate.actionId,
  );
  return (
    (candidate.actionType === "play_event" ||
      candidate.actionType === "activated_card_ability" ||
      candidate.actionType === "trigger_ability") &&
    (action?.payload?.cardImplementationEffectKind ===
      "install_faceup_heap_program" ||
      action?.payload?.cardImplementationEffectKind ===
        "search_trash_to_grip") &&
    runnerRecoveryActionContract(input, candidate) !== undefined
  );
}

export function runnerCandidateExecutesTopHeapRecovery(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): boolean {
  const action = input.legalActions.find(
    (entry) => entry.actionId === candidate.actionId,
  );
  return (
    (candidate.actionType === "activated_card_ability" ||
      candidate.actionType === "trigger_ability") &&
    action?.payload?.cardImplementationEffectKind ===
      "move_top_trash_to_grip" &&
    runnerRecoveryActionContract(input, candidate) !== undefined
  );
}

type RunnerRecoveryActionContract = {
  searchFilter: "program" | "faceup_program" | "any_card";
  exactTargetCardId?: string;
  hostedTarget?: VisibleCard;
  exactTargetCardIds?: string[];
};

export function runnerRecoveryActionContract(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): RunnerRecoveryActionContract | undefined {
  const action = input.legalActions.find(
    (entry) => entry.actionId === candidate.actionId,
  );
  if (
    action?.payload?.cardImplementationEffectKind ===
    "move_top_hosted_program_to_grip"
  ) {
    const { targetCardId, targetDefinitionId } = action.payload;
    const definition =
      typeof targetDefinitionId === "number"
        ? runtimeCardDefinitionForAi(targetDefinitionId)
        : undefined;
    const source = input.playerView.own.rig?.find(
      (card) =>
        card.known &&
        card.type === "hardware" &&
        card.instanceId === action.source,
    );
    if (
      input.side !== "runner" ||
      action.side !== "runner" ||
      action.type !== "activated_card_ability" ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      !source ||
      action.payload.cardId !== source.instanceId ||
      typeof targetCardId !== "string" ||
      !targetCardId ||
      typeof targetDefinitionId !== "number" ||
      definition?.type !== "program" ||
      definition.engineCardId !== targetDefinitionId
    )
      return;
    return {
      searchFilter: "program",
      exactTargetCardId: targetCardId,
      hostedTarget: {
        known: true,
        instanceId: targetCardId,
        definitionId: targetDefinitionId,
        type: "program",
        title: definition.title,
        subtypes: [...definition.subtypes],
        rulesText: definition.text,
        ...(definition.numeric.installCost === null
          ? {}
          : { installCost: definition.numeric.installCost }),
        ...(definition.numeric.memoryCost === null
          ? {}
          : { memoryCost: definition.numeric.memoryCost }),
        hostedOn: source.instanceId,
      },
    };
  }
  if (
    action?.payload?.cardImplementationEffectKind ===
    "install_faceup_heap_program"
  ) {
    const id = action.payload.targetCardId;
    if (
      typeof id !== "string" ||
      !input.playerView.own.heapOrArchives.some(
        (t) =>
          t.known &&
          t.instanceId === id &&
          t.definitionId === action.payload?.targetDefinitionId &&
          t.type === "program",
      )
    )
      return;
    return { searchFilter: "faceup_program", exactTargetCardId: id };
  }
  if (
    action?.payload?.cardImplementationEffectKind === "search_trash_to_grip"
  ) {
    const searchFilter = action.payload.cardImplementationSearchFilter;
    if (searchFilter === "faceup_program") {
      const ids = exactCommaSeparatedTokens(
        action.payload.cardImplementationSearchTargetIds,
      );
      return ids ? { searchFilter, exactTargetCardIds: ids } : undefined;
    }
    return searchFilter === "program" || searchFilter === "any_card"
      ? { searchFilter }
      : undefined;
  }
  if (
    action?.payload?.cardImplementationEffectKind !== "move_top_trash_to_grip"
  )
    return undefined;
  const exactTargetCardId =
    typeof action.payload.cardImplementationTopTrashTargetId === "string"
      ? action.payload.cardImplementationTopTrashTargetId
      : typeof action.payload.targetCardId === "string"
        ? action.payload.targetCardId
        : undefined;
  return exactTargetCardId
    ? { searchFilter: "any_card", exactTargetCardId }
    : undefined;
}

export function runnerRecoveryActionTargets(
  input: AiDecisionInput,
  contract: RunnerRecoveryActionContract,
): VisibleCard[] {
  const candidates = contract.hostedTarget
    ? [contract.hostedTarget]
    : input.playerView.own.heapOrArchives;
  return candidates.filter(
    (card) =>
      card.known &&
      typeof card.definitionId === "number" &&
      (contract.searchFilter === "any_card" || card.type === "program") &&
      (contract.exactTargetCardIds === undefined ||
        contract.exactTargetCardIds.includes(card.instanceId)) &&
      (contract.exactTargetCardId === undefined ||
        card.instanceId === contract.exactTargetCardId),
  );
}

export function runnerRecoverySearchCommitment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  discardKeepScore: DiscardKeepScorer,
):
  | NonNullable<RunnerDevelopmentSignal["recoverySearchCommitment"]>
  | undefined {
  const action = input.legalActions.find(
    (entry) => entry.actionId === candidate.actionId,
  );
  const recoveryContract = runnerRecoveryActionContract(input, candidate);
  const searchFilter = recoveryContract?.searchFilter;
  const sourceCardInstanceId = runnerProgramSearchSourceCardInstanceId(
    input,
    candidate,
  );
  const sourceDefinitionId = runnerCandidateSourceDefinitionId(
    input,
    candidate,
  );
  if (
    !recoveryContract ||
    (searchFilter !== "program" &&
      searchFilter !== "faceup_program" &&
      searchFilter !== "any_card") ||
    !sourceCardInstanceId ||
    !sourceDefinitionId
  ) {
    return undefined;
  }
  const target = runnerRecoveryActionTargets(input, recoveryContract)
    .map((card) => {
      const scoringInput = runnerRecoveryScoringInput(input, card, candidate);
      return {
        card,
        scoringInput,
        score: discardKeepScore(scoringInput, card),
      };
    })
    .filter(
      (entry) =>
        Number.isFinite(entry.score.total) &&
        (entry.score.total > 0 ||
          recoveryContract.exactTargetCardId !== undefined),
    )
    .filter((entry) => {
      if (
        input.legalActions.some(
          (a) =>
            a.actionId === candidate.actionId &&
            a.payload?.cardImplementationEffectKind ===
              "install_faceup_heap_program",
        )
      )
        return true;
      const own = entry.scoringInput.playerView.own;
      if (own.gripOrHq.length <= own.maxHandSize) return true;
      if (own.maxHandSize <= 0) return false;
      // Cleanup offers no main-action execution bonus. Use its sequential
      // retention owner so removing a duplicate can change the next discard.
      const cleanupInput = {
        ...entry.scoringInput,
        legalActions: [],
        playerView: {
          ...entry.scoringInput.playerView,
          legalActions: [],
          own: { ...own, clicks: 0 },
        },
      };
      const discarded = selectDiscardCardKeys(
        cleanupInput,
        own.gripOrHq.map((card) => ({
          key: card.instanceId,
          label: card.title ?? "",
          card,
        })),
        own.gripOrHq.length - own.maxHandSize,
        discardKeepScore,
      );
      if (discarded.includes(entry.card.instanceId)) return false;
      const retainedThreshold = own.gripOrHq
        .filter((card) => card.instanceId !== entry.card.instanceId)
        .map((card) => ({
          card,
          score: discardKeepScore(entry.scoringInput, card),
        }))
        .sort(compareRunnerRecoverySearchTargets)[own.maxHandSize - 1];
      if (!retainedThreshold) return false;
      // A generic recovery must improve the retained hand, not pay to recover
      // a card that the same retention owner will discard again at cleanup.
      return compareDiscardKeepScores(entry.score, retainedThreshold.score) > 0;
    })
    .sort(compareRunnerRecoverySearchTargets)[0]?.card;
  if (!target?.definitionId) return undefined;
  return {
    sourceCardInstanceId,
    sourceDefinitionId,
    searchFilter,
    targetCardInstanceId: target.instanceId,
    targetDefinitionId: target.definitionId,
    targetPurpose: recoveryContract.hostedTarget
      ? "generic_hosted_program_recovery"
      : "generic_heap_recovery",
    plannedAtStateVersion: input.playerView.stateVersion,
  };
}

function runnerRecoveryScoringInput(
  input: AiDecisionInput,
  target: VisibleCard,
  candidate: ActionSemanticCandidate,
): AiDecisionInput {
  return {
    ...input,
    playerView: {
      ...input.playerView,
      own: {
        ...input.playerView.own,
        gripOrHq: [
          ...input.playerView.own.gripOrHq.filter(
            (card) =>
              candidate.actionType !== "play_event" ||
              card.instanceId !== candidate.sourceCardInstanceId,
          ),
          target,
        ],
        heapOrArchives: input.playerView.own.heapOrArchives.filter(
          (card) => card.instanceId !== target.instanceId,
        ),
      },
    },
  };
}

function compareRunnerRecoverySearchTargets(
  left: { card: VisibleCard; score: DiscardChoiceKeepScore },
  right: { card: VisibleCard; score: DiscardChoiceKeepScore },
): number {
  return (
    compareDiscardKeepScores(right.score, left.score) ||
    (left.card.title ?? "").localeCompare(right.card.title ?? "", "de") ||
    left.card.instanceId.localeCompare(right.card.instanceId)
  );
}
