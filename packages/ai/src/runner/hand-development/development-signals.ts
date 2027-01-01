import { actionCreditCost } from "../../runtime/action-cost";
import { runnerSearchToGripProfiles } from "../../runner-canonical-hint-semantics";
import { runnerLastClickInstallPreservesHandBuffer } from "./last-click-install-admission";
import { runnerMissingSupplyDrawTargets } from "./stack-supply";
import { runnerHasUnresolvedIceRoute } from "../../runtime/runner-breaker-supply";
import { runnerStrategicProgramSearchTargets } from "./strategic-program-search-targets";
import { isSingleUseProgramSearchSource } from "../../actions/single-use-program-search-profile";
import { validateRunnerProgramSearchPreparationQuote } from "../../actions/runner-program-search-preparation-facts";
import { minimumCreditFloorForPersistentInstall } from "./runner-persistent-install-evaluation";
import { runnerDrawHandCapacityGap } from "../../actions/runner-activated-draw-facts";
import { type RunnerCorePlanDomain } from "../../plans/runner-core-plan-contracts";

import { type AiDecisionInput } from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";

import { runnerImmediateAgendaPointGain } from "../../actions/runner-agenda-point-effect";

import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

import { type ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";

import { type RunnerPlanDomain } from "../../plans/runner-tactical-plan-contracts";

import type { RunnerHandDevelopmentEvaluation } from "./hand-development-evaluation";

import type { RunnerRunTargetEvaluation } from "../../runner-run-target-evaluation";
import type { RunnerEconomyPosture } from "../../runner-run-target-evaluation";

import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";

import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

import {
  mergedPublicHistory,
  previousRunnerLiquidityTurn,
} from "../../public-event-history";

import {
  runnerCentralPayoffServer,
  runnerCentralPayoffServerForDefinition,
} from "../../runtime/runner-access-payoff-facts";

import {
  runnerCandidateSourceDefinitionId,
  runnerInstallSourceInstanceId,
} from "../../runtime/runner-action-source-facts";

import { type RunnerHandRotationAssessment } from "../../runtime/runner-hand-rotation-assessment";

import {
  runnerCandidateExecutesProgramSearch,
  runnerCandidateSourceSupportsProgramSearch,
  runnerProgramSearchSourceCardInstanceId,
} from "../../runtime/runner-program-search-facts";

import { type RunnerDevelopmentSignal } from "./development-types";
import { runnerPartialProgramSearchIsPayable } from "../../runtime/runner-partial-program-search-facts";
import { runnerDevelopmentSearchTargetIsExecutable } from "./development-search-feasibility";

export function runnerStackSearchResolvedThisTurn(
  input: AiDecisionInput,
): boolean {
  return mergedPublicHistory(input).some(
    (event) =>
      event.type === "resolve_choice" &&
      event.turnSerial === input.playerView.turnSerial &&
      event.publicPayload?.actor === "runner" &&
      event.publicPayload?.hiddenZoneAction === "p3_37_search_stack_to_grip",
  );
}

export function runnerHandDevelopmentExplicitlyRejected(
  evaluation: RunnerHandDevelopmentEvaluation,
): boolean {
  return (
    evaluation.deferReason === "duplicate" ||
    evaluation.deferReason === "no_current_need" ||
    evaluation.deferReason === "missing_mu" ||
    evaluation.deferReason === "timing" ||
    evaluation.deferReason === "preserve_credit_floor" ||
    evaluation.deferReason === "stronger_override" ||
    evaluation.availability === "not_relevant_now" ||
    evaluation.persistentInstallEvaluation?.duplicateRole ===
      "redundant_duplicate"
  );
}

export function runnerHandDevelopmentRejectionForCandidate(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  evaluations: readonly RunnerHandDevelopmentEvaluation[],
): RunnerHandDevelopmentEvaluation | undefined {
  const action = input.legalActions.find(
    (entry) => entry.actionId === candidate.actionId,
  );
  const sourceCardInstanceId = runnerInstallSourceInstanceId(candidate, action);
  const sourceDefinitionId = runnerCandidateSourceDefinitionId(
    input,
    candidate,
  );
  return evaluations.find(
    (evaluation) =>
      runnerHandDevelopmentExplicitlyRejected(evaluation) &&
      (evaluation.legalActionId === candidate.actionId ||
        (evaluation.cardInstanceId === sourceCardInstanceId &&
          evaluation.definitionId === sourceDefinitionId)),
  );
}

export type RunnerLiquiditySaturationOptionDevelopment = Readonly<{
  admissible: boolean;
  evidenceCodes: readonly string[];
}>;

export function runnerLiquiditySaturationOptionDevelopment(
  input: AiDecisionInput,
  reserveTargetCredits: number,
): RunnerLiquiditySaturationOptionDevelopment {
  const currentTurnSerial = input.playerView.turnSerial;
  if (
    !Number.isSafeInteger(currentTurnSerial) ||
    (currentTurnSerial ?? -1) < 2 ||
    input.playerView.own.credits < reserveTargetCredits ||
    input.playerView.own.stackOrRdCount <= 0
  ) {
    return { admissible: false, evidenceCodes: [] };
  }
  const history = mergedPublicHistory(input);
  const currentTurnDrawObserved = history.some((event) => {
    if (
      event.turnSerial !== currentTurnSerial ||
      event.publicPayload.actor !== "runner"
    ) {
      return false;
    }
    const actionType =
      typeof event.publicPayload.actionType === "string"
        ? event.publicPayload.actionType
        : event.type;
    return actionType === "draw_card";
  });
  if (currentTurnDrawObserved) {
    return { admissible: false, evidenceCodes: [] };
  }
  const previous = previousRunnerLiquidityTurn(input);
  if (!previous) return { admissible: false, evidenceCodes: [] };
  const {
    previousRunnerTurnSerial,
    liquidityConversionCount,
    previousTurnWasPureLiquidity,
  } = previous;
  return {
    admissible: true,
    evidenceCodes: [
      previousTurnWasPureLiquidity
        ? "runner_previous_turn_exhausted_into_basic_liquidity"
        : "runner_previous_turn_advanced_only_by_bounded_option_draw",
      `runner_previous_liquidity_turn:${previousRunnerTurnSerial}`,
      `runner_previous_liquidity_conversions:${liquidityConversionCount}`,
      `runner_liquidity_reserve_saturated:${reserveTargetCredits}`,
      `runner_option_development_cadence_available:${currentTurnSerial}`,
    ],
  };
}

export function runnerEventInstallChoiceDevelopmentSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  previous: ResidentPlanPortfolio | undefined,
): RunnerPlanDomain["developments"] {
  const choice = input.playerView.pendingChoice;
  const continuation = choice?.continuation;
  if (
    input.side !== "runner" ||
    !choice ||
    continuation?.family !== "runner_grip_install_with_temporary_credits"
  )
    return [];
  const previousInstance = previous?.instances.find((instance) => {
    const moduleState = instance.moduleState as
      | { kind?: unknown; signal?: RunnerDevelopmentSignal }
      | undefined;
    return (
      instance.instanceId === previous.executorInstanceId &&
      instance.moduleId === "runner.develop_board_and_hand" &&
      instance.executionState === "executor" &&
      moduleState?.kind === "development" &&
      moduleState.signal?.eventInstallChoiceCommitment !== undefined
    );
  });
  const previousSignal = (
    previousInstance?.moduleState as
      | { kind?: unknown; signal?: RunnerDevelopmentSignal }
      | undefined
  )?.signal;
  const commitment = previousSignal?.eventInstallChoiceCommitment;
  const commitmentReachedChoiceDirectly =
    commitment?.selectedAtStateVersion === previous?.stateVersion &&
    commitment?.engineContinuationAtStateVersion === undefined;
  const commitmentReachedChoiceThroughEngineContinuation =
    commitment?.selectedAtStateVersion !== undefined &&
    commitment?.selectedAtStateVersion < (previous?.stateVersion ?? 0) &&
    commitment?.engineContinuationAtStateVersion === previous?.stateVersion;
  const choiceCandidates = candidates.filter(
    (candidate) =>
      candidate.actionType === "resolve_choice" &&
      candidate.semanticActionType === "choice.resolve",
  );
  const legalAction =
    choiceCandidates.length === 1
      ? input.legalActions.find(
          (action) => action.actionId === choiceCandidates[0]!.actionId,
        )
      : undefined;
  const requirement = legalAction?.choiceRequirements?.[0];
  const selectableOptions = choice.options.filter(
    (option) => option.selectable !== false && typeof option.value === "string",
  );
  const selectableOptionIds = selectableOptions.map((option) => option.id);
  const exactChoiceContract =
    choice.side === "runner" &&
    choice.kind === "select_cards" &&
    choice.visibility === "hidden_info_barrier" &&
    choice.stateVersion === input.playerView.stateVersion &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    continuation.createdAtStateVersion === input.playerView.stateVersion &&
    previous?.stateVersion === input.playerView.stateVersion - 1 &&
    previousInstance !== undefined &&
    previousSignal !== undefined &&
    commitment !== undefined &&
    (commitmentReachedChoiceDirectly ||
      commitmentReachedChoiceThroughEngineContinuation) &&
    commitment.sourceActionId === continuation.originActionId &&
    commitment.sourceCardInstanceId === continuation.sourceCardInstanceId &&
    commitment.sourceDefinitionId === continuation.sourceCardDefinitionId &&
    commitment.sourceCapabilityKey === continuation.sourceCapabilityKey &&
    continuation.originActionId.length > 0 &&
    continuation.sourceCardInstanceId.length > 0 &&
    continuation.sourceCardDefinitionId > 0 &&
    continuation.sourceCapabilityKey.length > 0 &&
    Number.isSafeInteger(continuation.temporaryCredits) &&
    continuation.temporaryCredits > 0 &&
    continuation.allowedTypes.length > 0 &&
    new Set(continuation.allowedTypes).size ===
      continuation.allowedTypes.length &&
    legalAction?.side === "runner" &&
    legalAction.type === "resolve_choice" &&
    legalAction.source === "game_rule" &&
    legalAction.expiresAtStateVersion === input.playerView.stateVersion &&
    legalAction.choiceRequirements?.length === 1 &&
    requirement?.choiceId === choice.choiceId &&
    requirement.minSelections === 1 &&
    requirement.maxSelections === 1 &&
    requirement.optionIds.length === choice.options.length &&
    choice.options.every((option) => requirement.optionIds.includes(option.id));
  if (!exactChoiceContract || !legalAction || choiceCandidates.length !== 1)
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: choiceCandidates.map(
        (candidate) => candidate.actionId,
      ),
      owner: "continuation",
      removalCondition:
        "The Engine-opened event install choice must preserve its exact canonical capability, source action, selectable options and current resolve-choice LegalAction contract.",
    });
  const selectedOption = selectableOptions.find(
    (option) => option.value === commitment?.targetCardInstanceId,
  );
  const selectedCard = commitment
    ? input.playerView.own.gripOrHq.find(
        (card) => card.instanceId === commitment.targetCardInstanceId,
      )
    : undefined;
  if (
    !commitment ||
    !selectedOption ||
    !selectedCard?.definitionId ||
    selectedCard.known === false ||
    selectedCard.definitionId !== commitment.targetDefinitionId ||
    (selectedCard.type !== "program" && selectedCard.type !== "hardware") ||
    !continuation.allowedTypes.includes(selectedCard.type) ||
    !selectableOptionIds.includes(selectedOption.id)
  )
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [legalAction.actionId],
      owner: "continuation",
      removalCondition:
        "The resident runner development plan must bind one selectable visible program or hardware target before resolving the event-install choice.",
    });
  const originSelectedAtStateVersion = commitment.selectedAtStateVersion;
  if (originSelectedAtStateVersion === undefined)
    throw new PlanResolutionFailure("window_origin_missing", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [legalAction.actionId],
      owner: "continuation",
      removalCondition:
        "The event-install choice must preserve the state version selected by its original development executor.",
    });
  return [
    {
      ...previousSignal,
      targetKind: "capability",
      phase: "resolve_event_install_choice",
      semanticActionTypes: [choiceCandidates[0]!.semanticActionType],
      actionIds: [legalAction.actionId],
      evidenceCode:
        "runner_event_install_choice_target_bound_by_development_plan",
      eventInstallChoiceBinding: {
        choiceId: choice.choiceId,
        actionId: legalAction.actionId,
        sourceCardInstanceId: continuation.sourceCardInstanceId,
        sourceDefinitionId: continuation.sourceCardDefinitionId,
        sourceCapabilityKey: continuation.sourceCapabilityKey,
        sourceStateVersion: input.playerView.stateVersion,
        originSelectedAtStateVersion,
        choiceSource: choice.source,
        selectedOptionId: selectedOption.id,
        targetCardInstanceId: commitment.targetCardInstanceId,
        targetDefinitionId: selectedCard.definitionId,
      },
    },
  ];
}

export function runnerProgramSearchStrategyDevelopmentSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  strategicIntent: RunnerStrategicIntentProfile,
  coverageGaps: RunnerCorePlanDomain["coverageGaps"],
  handDevelopment: readonly RunnerHandDevelopmentEvaluation[],
  minimumHandBuffer: number,
  previous?: ResidentPlanPortfolio,
): RunnerPlanDomain["developments"] {
  if (
    runnerStackSearchResolvedThisTurn(input) &&
    input.playerView.own.gripOrHq.some(
      (card) => card.known && card.type === "program",
    )
  ) {
    return [];
  }
  const strategicState = (input as AiDecisionInputWithDeckCapabilities)
    .ownStrategicIntentState;
  if (
    !(strategicIntent.setupEngine ?? []).some(
      (setup) =>
        setup === "runner.search_breaker_setup" ||
        setup === "runner.draw_or_search_setup",
    ) &&
    strategicState?.primaryStrategy.strategyId !== "runner.search.breaker" &&
    !strategicIntent.engineLineIds?.includes(
      "runner.engine.compatible_recurring_economy",
    )
  ) {
    return [];
  }
  const strategicTargets = runnerStrategicProgramSearchTargets(
    input,
    strategicIntent,
  );
  if (!strategicTargets?.length) return [];
  const coverageOwnedActionIds = new Set(
    coverageGaps.flatMap((gap) =>
      gap.answerInHand ? [] : gap.directSearchActionIds,
    ),
  );
  const bySource = new Map<
    string,
    {
      sourceCardInstanceId: string;
      sourceDefinitionId: number;
      candidates: ActionSemanticCandidate[];
    }
  >();
  for (const candidate of candidates) {
    if (
      !(
        runnerCandidateExecutesProgramSearch(input, candidate) ||
        (candidate.actionType === "install_card" &&
          runnerCandidateSourceSupportsProgramSearch(input, candidate))
      ) ||
      !runnerPartialProgramSearchIsPayable(input, candidate) ||
      // These targets build a persistent engine. A current-turn temporary
      // install must be owned by a concrete coverage/run consumer instead.
      candidate.functionalEffects?.some(
        (effect) =>
          effect.kind === "delayed_penalty" &&
          effect.timing === "runner_turn" &&
          effect.target === "end_of_turn_bounce",
      ) ||
      coverageOwnedActionIds.has(candidate.actionId) ||
      (!isSingleUseProgramSearchSource(
        runnerCandidateSourceDefinitionId(input, candidate),
      ) &&
        runnerHandDevelopmentRejectionForCandidate(
          input,
          candidate,
          handDevelopment,
        ) !== undefined)
    ) {
      continue;
    }
    const sourceDefinitionId = runnerCandidateSourceDefinitionId(
      input,
      candidate,
    );
    const sourceCardInstanceId = runnerProgramSearchSourceCardInstanceId(
      input,
      candidate,
    );
    if (!sourceDefinitionId || !sourceCardInstanceId) continue;
    const sourceKey = sourceCardInstanceId;
    const group = bySource.get(sourceKey);
    if (group) {
      group.candidates.push(candidate);
    } else {
      bySource.set(sourceKey, {
        sourceCardInstanceId,
        sourceDefinitionId,
        candidates: [candidate],
      });
    }
  }
  return [...bySource.entries()].flatMap(
    ([
      sourceKey,
      {
        sourceCardInstanceId,
        sourceDefinitionId,
        candidates: sourceCandidates,
      },
    ]) => {
      const preparingSource = sourceCandidates.every(
        (candidate) => candidate.actionType === "install_card",
      );
      const consumable = isSingleUseProgramSearchSource(sourceDefinitionId);
      const fits = (
        candidate: ActionSemanticCandidate,
        targetDefinitionId: number,
      ) => {
        if (!consumable)
          return (
            input.playerView.own.gripOrHq.length <
              input.playerView.own.maxHandSize &&
            (!preparingSource ||
              runnerLastClickInstallPreservesHandBuffer(
                input,
                candidate,
                handDevelopment.find(
                  (e) =>
                    e.cardInstanceId === sourceCardInstanceId &&
                    e.definitionId === sourceDefinitionId,
                ),
                minimumHandBuffer,
              )) &&
            (preparingSource ||
              runnerDevelopmentSearchTargetIsExecutable(
                input,
                candidate,
                targetDefinitionId,
              ))
          );
        const action = input.legalActions.find(
          (a) => a.actionId === candidate.actionId,
        )!;
        const q = validateRunnerProgramSearchPreparationQuote(
          action,
          sourceDefinitionId,
        );
        if (!q)
          throw new PlanResolutionFailure("engine_quote_contract_failed", {
            side: input.side,
            stateVersion: input.playerView.stateVersion,
            timingPoint: input.playerView.timingPoint,
            legalActionTypes: [candidate.actionType],
            unresolvedActionIds: [candidate.actionId],
            owner: "rules_contract",
            removalCondition:
              "Supply the consumable source's native setup/search/target-install quote before admitting its concrete consumer.",
          });
        return (
          q.complete &&
          q.options.some(
            (o) =>
              o.targetDefinitionId === targetDefinitionId &&
              o.complete &&
              o.handCountAfterPreparation <= o.handLimitAfterPreparation &&
              o.handCountAfterPreparation >=
                Math.min(
                  input.playerView.own.gripOrHq.length,
                  minimumHandBuffer,
                ) &&
              o.creditsAfterPreparation >=
                minimumCreditFloorForPersistentInstall(input),
          )
        );
      };
      const old = previous?.instances
        .filter((i) => i.moduleId === "runner.develop_board_and_hand")
        .map(
          (i) =>
            (i.moduleState as { signal?: RunnerDevelopmentSignal })?.signal
              ?.programSearchPreparation,
        )
        .find(
          (p) =>
            p?.sourceCardInstanceId === sourceCardInstanceId &&
            p.sourceDefinitionId === sourceDefinitionId,
        );
      const targets = old
        ? [...strategicTargets].sort(
            (a, b) =>
              Number(b.definitionId === old.targetDefinitionId) -
              Number(a.definitionId === old.targetDefinitionId),
          )
        : strategicTargets;
      const target = targets.find((target) =>
        sourceCandidates.some((candidate) =>
          fits(candidate, target.definitionId),
        ),
      );
      if (!target) return [];
      const executableCandidates = sourceCandidates.filter((candidate) =>
        fits(candidate, target.definitionId),
      );
      return [
        {
          developmentId: `program-search:${sourceKey}`,
          definitionId: sourceDefinitionId,
          targetKind: preparingSource
            ? ("card" as const)
            : ("capability" as const),
          phase: "execute" as const,
          purposeCode: preparingSource
            ? `prepare_program_search_${target.purpose}`
            : `search_${target.purpose}`,
          assignedDomainPlanIds: [],
          duplicateAlreadyInstalled: false,
          affordableOrSupportable: true,
          semanticActionTypes: [
            ...new Set(
              executableCandidates.map(
                (candidate) => candidate.semanticActionType,
              ),
            ),
          ],
          actionIds: executableCandidates
            .map((candidate) => candidate.actionId)
            .sort(),
          priorityClass: "P5" as const,
          value: 20,
          evidenceCode: `runner_program_search_strategy_target:${target.definitionId}`,
          evidenceCodes: [
            `runner_program_search_source:${sourceDefinitionId}`,
            `runner_program_search_target_purpose:${target.purpose}`,
            ...target.evidenceCodes,
          ],
          ...(preparingSource
            ? {
                programSearchPreparation: {
                  sourceCardInstanceId,
                  sourceDefinitionId,
                  targetDefinitionId: target.definitionId,
                  targetPurpose: target.purpose,
                  plannedAtStateVersion: input.playerView.stateVersion,
                },
              }
            : {
                programSearchCommitment: {
                  sourceCardInstanceId,
                  sourceDefinitionId,
                  targetDefinitionId: target.definitionId,
                  targetPurpose: target.purpose,
                  plannedAtStateVersion: input.playerView.stateVersion,
                },
              }),
        },
      ];
    },
  );
}

/** Hardware acquisition uses the same strategic needs as program acquisition.
 * The current route ends at the private search; no future install or its cost
 * is claimed before the Engine opens the actual result-bound offer. */
export function runnerHardwareSearchDevelopmentSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  strategicIntent: RunnerStrategicIntentProfile,
  minimumHandBuffer: number,
): RunnerDevelopmentSignal[] {
  if (
    input.playerView.pendingChoice ||
    input.playerView.own.gripOrHq.length < minimumHandBuffer
  )
    return [];
  return candidates.flatMap((candidate) => {
    if (candidate.actionType !== "play_event") return [];
    const profile = runnerSearchToGripProfiles(
      candidate.functionalEffects,
    ).find((p) => p.filter === "hardware");
    if (!profile) return [];
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    if (
      !action ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      !candidate.sourceDefinitionId ||
      !candidate.sourceCardInstanceId
    )
      return [];
    const price = actionCreditCost(action);
    if (price > input.playerView.own.credits) return [];
    const targets = runnerStrategicProgramSearchTargets(
      input,
      strategicIntent,
      "hardware",
      price,
      profile.distinctTitleLimit === undefined
        ? undefined
        : {
            distinctTitleLimit: profile.distinctTitleLimit,
            reserve: minimumCreditFloorForPersistentInstall(input),
          },
    );
    const best = targets?.[0];
    if (!best) return [];
    const funded =
      best.purpose === "finite_breaker_pool" ||
      best.purpose === "workshop_material" ||
      best.purpose === "memory_support";
    return [
      {
        developmentId: "hardware-search:" + candidate.sourceCardInstanceId,
        definitionId: candidate.sourceDefinitionId,
        targetKind: "capability" as const,
        phase: "execute" as const,
        purposeCode: "acquire_hardware_" + best.purpose,
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: [candidate.semanticActionType],
        actionIds: [candidate.actionId],
        priorityClass: funded ? ("P4" as const) : ("P5" as const),
        // One additional useful card at the hand evaluator's base value.
        value:
          (funded ? best.rank : 20) +
          (best.secondDefinitionId !== undefined ? 100 : 0) -
          (funded || best.secondDefinitionId !== undefined ? price * 20 : 0),
        evidenceCode:
          "runner_hardware_search_strategy_target:" + best.definitionId,
        evidenceCodes: best.evidenceCodes,
      },
    ];
  });
}

export function runnerGenericDrawDevelopmentSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  strategicIntent: RunnerStrategicIntentProfile,
  coverageGaps: RunnerCorePlanDomain["coverageGaps"],
  handRotation: RunnerHandRotationAssessment,
  liquiditySaturation: RunnerLiquiditySaturationOptionDevelopment,
  economy: RunnerEconomyPosture,
  runTargets: readonly RunnerRunTargetEvaluation[] = [],
): RunnerPlanDomain["developments"] {
  if (!handRotation.genericDrawAdmissible && !liquiditySaturation.admissible)
    return [];
  const fullHandHasKnownRotationTarget =
    handRotation.handCapacityGap <= 0 &&
    handRotation.knownRotationTargetCardInstanceIds.length > 0;
  const fundedDeadHandRotation =
    fullHandHasKnownRotationTarget &&
    handRotation.knownRotationTargetCardInstanceIds.length ===
      handRotation.handSize &&
    handRotation.retentionProtectedCardInstanceIds.length === 0 &&
    input.playerView.own.credits >=
      Math.max(
        economy.minimumCreditFloor,
        economy.creditReservePolicy.developmentReserve,
        economy.creditReservePolicy.emergencyReserve,
      );
  const drawCandidates = candidates.filter(
    (candidate) =>
      (candidate.actionType === "draw_card" &&
        candidate.semanticActionType === "draw.card" &&
        candidate.sourceKind === "basic_action" &&
        (candidate.economyProjection?.netHandDelta ?? 0) > 0) ||
      (candidate.sourceKind === "card" &&
        candidate.tagEffectProfile?.acuteTagRemoval !== true &&
        candidate.economyProjection?.timing === "immediate" &&
        (candidate.economyProjection.netHandDelta ?? 0) > 0 &&
        ((candidate.economyProjection.netHandDelta ?? 0) <=
          Math.max(0, runnerDrawHandCapacityGap(input, candidate)) ||
          (fullHandHasKnownRotationTarget &&
            candidate.actionType === "activated_card_ability" &&
            candidate.economyProjection.reliability === "guaranteed" &&
            candidate.economyProjection.cardsDrawn === 1 &&
            candidate.economyProjection.cardsConsumed === 0 &&
            candidate.economyProjection.netHandDelta === 1))),
  );
  if (drawCandidates.length === 0) return [];
  const seekSupply =
    handRotation.genericDrawAdmissible &&
    runnerHasUnresolvedIceRoute(input, runTargets) &&
    runnerMissingSupplyDrawTargets(input).length > 0;
  const throughputTendency = strategicIntent.developmentTendencies?.find(
    (tendency) =>
      tendency.tendencyId ===
        "runner.development.throughput_until_dependency_ready" &&
      tendency.ownerModuleId === "runner.develop_board_and_hand" &&
      tendency.strength !== "low",
  );
  const doctrineThroughputActive =
    throughputTendency !== undefined && coverageGaps.length > 0;
  const doctrineValue =
    throughputTendency?.strength === "high"
      ? 20
      : throughputTendency?.strength === "medium"
        ? 10
        : 0;
  const top = input.playerView.own.runnerStackPreview?.[0];
  const newAffordablePreview =
    top?.known &&
    top.definitionId !== undefined &&
    (top.cost ?? top.installCost ?? 0) <= input.playerView.own.credits &&
    ![
      ...input.playerView.own.gripOrHq,
      ...(input.playerView.own.rig ?? []),
    ].some((c) => c.known && c.definitionId === top.definitionId) &&
    handRotation.handCapacityGap > 0;
  return [
    {
      developmentId: "generic:draw-options",
      definitionId: "runner_option_development",
      targetKind: "capability",
      phase: "execute",
      purposeCode: seekSupply
        ? "seek_missing_stealth_payment"
        : liquiditySaturation.admissible
          ? "escape_repeated_liquidity_saturation"
          : fullHandHasKnownRotationTarget
            ? "rotate_functionally_dead_hand_card"
            : "increase_hand_option_density",
      assignedDomainPlanIds: [],
      duplicateAlreadyInstalled: false,
      affordableOrSupportable: true,
      semanticActionTypes: [
        ...new Set(
          drawCandidates.map((candidate) => candidate.semanticActionType),
        ),
      ],
      actionIds: drawCandidates.map((candidate) => candidate.actionId),
      priorityClass:
        seekSupply ||
        liquiditySaturation.admissible ||
        fundedDeadHandRotation ||
        newAffordablePreview
          ? "P5"
          : "P6",
      value: seekSupply
        ? 45
        : liquiditySaturation.admissible
          ? 1
          : (fullHandHasKnownRotationTarget
              ? 18
              : 10 + Math.min(5, handRotation.handCapacityGap)) +
            (doctrineThroughputActive ? doctrineValue : 0) +
            (newAffordablePreview ? 25 : 0),
      evidenceCode: seekSupply
        ? "runner_missing_stealth_payment_with_possible_stack_source"
        : liquiditySaturation.admissible
          ? "runner_repeated_liquidity_saturation_opens_option_development"
          : newAffordablePreview
            ? "runner_private_stack_preview_shows_affordable_new_option"
            : fullHandHasKnownRotationTarget
              ? "runner_full_hand_has_functionally_dead_rotation_target"
              : "runner_hand_capacity_accepts_immediate_option_development",
      ...(liquiditySaturation.admissible
        ? {
            evidenceCodes: [
              "runner_engine_owner:runner.develop_board_and_hand",
              ...liquiditySaturation.evidenceCodes,
              ...handRotation.evidenceCodes,
            ],
          }
        : doctrineThroughputActive
          ? {
              evidenceCodes: [
                "runner_engine_doctrine:throughput_until_dependency_ready",
                "runner_engine_owner:runner.develop_board_and_hand",
                ...handRotation.evidenceCodes,
                ...coverageGaps.map(
                  (gap) => `runner_engine_open_coverage_gap:${gap.gapId}`,
                ),
              ],
            }
          : {
              evidenceCodes: [
                ...handRotation.evidenceCodes,
                ...(fundedDeadHandRotation
                  ? ["runner_funded_dead_hand_rotation_before_optional_reserve"]
                  : []),
              ],
            }),
    },
  ];
}

export function runnerImmediateAgendaPointDevelopmentSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  terminalWins: RunnerPlanDomain["terminalWins"],
): RunnerPlanDomain["developments"] {
  const terminalActionIds = new Set(
    (terminalWins ?? []).flatMap((signal) => signal.actionIds ?? []),
  );
  return candidates.flatMap((candidate) => {
    const agendaPointGain = runnerImmediateAgendaPointGain(candidate, input);
    if (
      agendaPointGain === undefined ||
      terminalActionIds.has(candidate.actionId)
    ) {
      return [];
    }
    if (!candidate.sourceDefinitionId || !candidate.sourceCardInstanceId) {
      throw new PlanResolutionFailure("missing_action_semantics", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        unresolvedActionIds: [candidate.actionId],
        owner: "action_semantics",
        removalCondition:
          "Every legal immediate Runner agenda-point conversion must expose its exact source definition and card instance.",
      });
    }
    return [
      {
        developmentId: `agenda-point:${candidate.sourceCardInstanceId}`,
        definitionId: candidate.sourceDefinitionId,
        phase: "execute" as const,
        purposeCode: "convert_legal_agenda_point",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: [candidate.semanticActionType],
        actionIds: [candidate.actionId],
        priorityClass: "P3" as const,
        value: 900 + agendaPointGain * 100,
        evidenceCode: "runner_legal_immediate_agenda_point_conversion",
      },
    ];
  });
}

export function runnerAccessPayoffDevelopmentLacksBoundAccessRoute(
  evaluation: RunnerHandDevelopmentEvaluation,
  candidate: ActionSemanticCandidate | undefined,
  runTargets: readonly RunnerRunTargetEvaluation[],
  coverageGaps: RunnerPlanDomain["coverageGaps"],
): boolean {
  if (
    evaluation.developmentRole !== "access_payoff" ||
    !evaluation.definitionId
  ) {
    return false;
  }
  const serverId =
    (candidate ? runnerCentralPayoffServer(candidate) : undefined) ??
    runnerCentralPayoffServerForDefinition(evaluation.definitionId);
  if (!serverId) return false;
  const targetEvaluations = runTargets.filter(
    (target) =>
      target.targetServerId === serverId || target.accessServerId === serverId,
  );
  if (targetEvaluations.length === 0) return false;
  const currentAccessRoute = targetEvaluations.some(
    (target) =>
      target.pathPassability === "reachable" &&
      target.score > 0 &&
      (target.recommendation === "run_now" ||
        target.recommendation === "run_if_free"),
  );
  if (currentAccessRoute) return false;
  const boundCoverageContinuation = coverageGaps.some(
    (gap) =>
      (gap.targetServerId === undefined || gap.targetServerId === serverId) &&
      (gap.answerInHand || (gap.directSearchActionIds?.length ?? 0) > 0),
  );
  return !boundCoverageContinuation;
}
