import { runnerDirectInstallActionIdMatches } from "@netgrid/engine";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import {
  isCardDefinitionId,
  isRunnerPaymentWindowId,
  type AiDecisionInput,
  type LegalAction,
  type RunnerPaymentWindowId,
} from "@netgrid/shared";
import {
  hasCoverageSearchBinding,
  type CoverageState,
} from "../rig-coverage/coverage-types";
import type {
  DefenseState,
  RunnerDefenseSignals,
} from "../defense-recovery/defense-types";
import { runnerDrawProjectionFor } from "../../actions/action-economy-projection";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { legalActionResourceCost } from "../../runtime/action-cost";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { runnerBreakerCapabilityCoversRole } from "../rig-coverage/coverage-card-facts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input-types";
import type {
  EngineWindowResolution,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import {
  isRunnerBreakerCoverageRole,
  runnerRolesCoverCoverageGap,
  type RunnerCoverageGapSignal,
} from "../../plans/runner-coverage-contracts";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import type { RunnerPressureSignal } from "../../plans/runner-tactical-plan-contracts";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";

/** A selected movement may cross witnessed Corp rez windows or the exact
 * public temporary-encounter intervention before its entry payment. */
export function originalPaymentSelectionReachesWindow(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
  windowId: RunnerPaymentWindowId | undefined,
): boolean {
  const origin = previous?.pendingRunnerCostPenaltySupportOrigin;
  if (
    !previous ||
    !origin ||
    windowId === undefined ||
    origin.windowId !== undefined ||
    previous.stateVersion !== origin.selectedAtStateVersion
  )
    return false;
  if (input.playerView.stateVersion === previous.stateVersion + 1) return true;
  const run = input.playerView.run;
  const executor = previous.instances.find(
    (p) => p.instanceId === origin.executorInstanceId,
  );
  const state = executor?.moduleState as
    | { kind?: string; signal?: { windowId?: string; serverId?: string } }
    | undefined;
  if (
    !run ||
    origin.originalActionId !== "r5" ||
    executor?.moduleId !== "runner.convert_run_window" ||
    executor.parentInstanceId !== origin.rootPlanInstanceId ||
    previous.rootForegroundInstanceId !== origin.rootPlanInstanceId ||
    previous.executorInstanceId !== origin.executorInstanceId ||
    state?.kind !== "run_window" ||
    state.signal?.windowId !== `run:${run.runId}` ||
    state.signal.serverId !== run.attackedServerId
  )
    return false;
  const events = (input.eventTail ?? []).filter(
    (e) =>
      e.stateVersionBefore >= previous.stateVersion &&
      e.stateVersionAfter <= input.playerView.stateVersion,
  );
  const first = events[0],
    last = events.at(-1);
  const temporaryEncounterIntervention =
    events.length === 2 &&
    first?.publicPayload.hiddenZoneAction ===
      "p3_54_delayed_success_intervention_choice" &&
    first.publicPayload.abilityId ===
      "p3_54_delayed_success_intervention_choice" &&
    first.publicPayload.hiddenZoneBarrier === true &&
    typeof first.publicPayload.sourceDefinitionId === "number" &&
    last?.publicPayload.actionType === "resolve_choice" &&
    last.publicPayload.hiddenZoneAction ===
      "successful_run_temporary_encounter" &&
    last.publicPayload.abilityId === "successful_run_temporary_encounter" &&
    last.publicPayload.sourceDefinitionId ===
      first.publicPayload.sourceDefinitionId &&
    last.publicPayload.serverId === run.attackedServerId &&
    last.publicPayload.revealKind === "reveal" &&
    typeof last.publicPayload.cardDefinitionId === "number" &&
    last.publicPayload.cardDefinitionId ===
      last.publicPayload.targetIceDefinitionId;
  return (
    events.length >= 2 &&
    first?.stateVersionBefore === previous.stateVersion &&
    last?.stateVersionAfter === input.playerView.stateVersion &&
    events.every(
      (e, index) =>
        e.stateVersionAfter === e.stateVersionBefore + 1 &&
        (index === 0 ||
          e.stateVersionBefore === events[index - 1]!.stateVersionAfter),
    ) &&
    first.publicPayload.actor === "runner" &&
    first.publicPayload.actionType === "continue_run" &&
    first.publicPayload.serverId === run.attackedServerId &&
    events
      .slice(1)
      .every(
        (e) =>
          e.publicPayload.actor === "corp" &&
          (["rez_ice", "rez_card", "decline_rez"].includes(
            String(e.publicPayload.actionType),
          ) ||
            (e === last && temporaryEncounterIntervention)),
      ) &&
    last.publicPayload.runnerCostPenaltySupportWindowOpened === true &&
    last.publicPayload.runnerCostPenaltySupportWindowId === windowId &&
    last.publicPayload.runnerCostPenaltySupportOriginalActionId ===
      origin.originalActionId &&
    typeof last.publicPayload.targetIceDefinitionId === "number"
  );
}

function paymentOriginHasResidentOwner(
  previous: ResidentPlanPortfolio | undefined,
): boolean {
  const origin = previous?.pendingRunnerCostPenaltySupportOrigin;
  if (!previous || !origin) return false;
  // Mandatory rule windows have a separately bound rules executor, rather
  // than a strategic resident plan. Their exact window is checked below.
  if (origin.rootPlanInstanceId === "rules")
    return origin.executorInstanceId === "rules.window_resolution";
  const root = previous.instances.find(
    (p) =>
      p.instanceId === origin.rootPlanInstanceId &&
      p.side === "runner" &&
      // Resident roots may attach to an external rules window. Match the
      // portfolio kernel's resident-root boundary, rather than requiring no parent.
      !previous.instances.some(
        (parent) => parent.instanceId === p.parentInstanceId,
      ),
  );
  let owner = previous.instances.find(
    (p) => p.instanceId === origin.executorInstanceId && p.side === "runner",
  );
  const seen = new Set<string>();
  while (root && owner && !seen.has(owner.instanceId)) {
    if (owner.instanceId === root.instanceId) return true;
    seen.add(owner.instanceId);
    owner = previous.instances.find(
      (p) => p.instanceId === owner!.parentInstanceId && p.side === "runner",
    );
  }
  return false;
}

// Compare mutually exclusive cash payouts only when they consume the same
// installed source and settle the same current obligation.
function bestBoundPaymentSupport(
  input: AiDecisionInput,
  offers: readonly LegalAction[],
): LegalAction | undefined {
  const first = offers[0];
  if (!first || offers.length === 1) return first;
  const source = input.playerView.own.rig?.find(
    (c) => c.instanceId === first.source,
  );
  const target = first.payload?.costPenaltySupportRunnerCreditTarget;
  const cash = input.playerView.own.credits;
  if (
    !source ||
    typeof target !== "number" ||
    !Number.isSafeInteger(target) ||
    target <= cash
  )
    return undefined;
  let best: LegalAction | undefined;
  let bestNet = 0;
  for (const offer of offers) {
    const p = offer.payload;
    const ability = source.runnerPaymentSupportAbilities?.find(
      (a) => a.sourceAbilityId === offer.abilityRef?.sourceAbilityId,
    );
    if (
      !actionMatchesCurrentDecision(input, offer) ||
      offer.source !== first.source ||
      offer.abilityRef?.sourceCardInstanceId !== first.source ||
      p?.costPenaltySupportWindowId !==
        first.payload?.costPenaltySupportWindowId ||
      p?.costPenaltySupportRunnerCreditTarget !== target ||
      p.costPenaltySupportKind !== first.payload?.costPenaltySupportKind ||
      p.costPenaltySupportAmountDue !==
        first.payload?.costPenaltySupportAmountDue ||
      p.effectKind !== "gain_credits" ||
      !ability?.trashesSource ||
      ability.gainCredits !== p.gainCreditsAmount ||
      ability.creditCost !== legalActionResourceCost(offer, "credits") ||
      ability.creditCost > cash ||
      legalActionResourceCost(offer, "clicks") !== 0
    )
      return undefined;
    const net = ability.gainCredits - ability.creditCost;
    if (net > bestNet) {
      bestNet = net;
      best = offer;
    } else if (net === bestNet) best = undefined;
  }
  return cash + bestNet >= target ? best : undefined;
}

export function resolvePlanBoundRunnerCostPenaltyContinuation(
  context: PlanSchedulerContext,
  previous: ResidentPlanPortfolio | undefined,
): EngineWindowResolution | undefined {
  if (context.input.side !== "runner") return undefined;
  const origin = previous?.pendingRunnerCostPenaltySupportOrigin;
  const continuationActions = context.input.legalActions.filter(
    (action) => action.payload?.runnerCostPenaltySupportContinuation === true,
  );
  const boundSupportActions = context.input.legalActions.filter(
    (action) =>
      action.side === "runner" &&
      action.type === "activated_card_ability" &&
      isRunnerPaymentWindowId(action.payload?.costPenaltySupportWindowId) &&
      action.payload?.costPenaltySupportOriginalActionId ===
        origin?.originalActionId,
  );
  if (continuationActions.length === 0) {
    const action = bestBoundPaymentSupport(context.input, boundSupportActions);
    if (!action) return undefined;
    const candidateWindowId = action.payload?.costPenaltySupportWindowId;
    const windowId = isRunnerPaymentWindowId(candidateWindowId)
      ? candidateWindowId
      : undefined;
    const directSupportFromOriginalSelection =
      originalPaymentSelectionReachesWindow(context.input, previous, windowId);
    if (
      !origin ||
      !paymentOriginHasResidentOwner(previous) ||
      previous?.side !== "runner" ||
      previous.stateVersion > context.input.playerView.stateVersion ||
      windowId === undefined ||
      (origin.windowId !== windowId && !directSupportFromOriginalSelection) ||
      !actionMatchesCurrentDecision(context.input, action)
    ) {
      throw new PlanResolutionFailure("window_origin_missing", {
        side: context.input.side,
        stateVersion: context.input.playerView.stateVersion,
        timingPoint: context.input.playerView.timingPoint,
        legalActionTypes: context.input.legalActions.map(
          (legalAction) => legalAction.type,
        ),
        unresolvedActionIds: boundSupportActions.map(
          (legalAction) => legalAction.actionId,
        ),
        owner: "continuation",
        ...(origin ? { planInstanceId: origin.executorInstanceId } : {}),
        ...(origin ? { stepId: origin.sourceStepId } : {}),
        removalCondition:
          "Use current Runner payment support only while preserving the exact original plan action and Engine support-window id.",
      });
    }
    return {
      actionId: action.actionId,
      reasonCode: "plan_bound_runner_cost_penalty_support_action",
      origin: {
        rootPlanInstanceId: origin.rootPlanInstanceId,
        leafPlanInstanceId: origin.executorInstanceId,
        side: "runner",
        windowKind: "optional_ability",
        windowId: String(windowId),
        stateVersion: context.input.playerView.stateVersion,
        timingPoint: context.input.playerView.timingPoint,
      },
    };
  }
  const action =
    continuationActions.length === 1 ? continuationActions[0] : undefined;
  const windowId = isRunnerPaymentWindowId(
    action?.payload?.runnerCostPenaltySupportWindowId,
  )
    ? action.payload.runnerCostPenaltySupportWindowId
    : undefined;
  const supportActions = context.input.legalActions.filter(
    (legalAction) => legalAction.actionId !== action?.actionId,
  );
  const supportActionsMatchWindow = supportActions.every(
    (supportAction) =>
      supportAction.type === "activated_card_ability" &&
      actionMatchesCurrentDecision(context.input, supportAction) &&
      supportAction.payload?.costPenaltySupportWindowId === windowId &&
      supportAction.payload?.costPenaltySupportOriginalActionId ===
        origin?.originalActionId,
  );
  const supportActionsExplicitlyRejected = supportActions.every(
    (supportAction) =>
      context.actionDispositions?.some(
        (disposition) =>
          disposition.actionId === supportAction.actionId &&
          disposition.disposition === "explicitly_nonproductive",
      ) === true,
  );
  const directContinuationFromOriginalSelection =
    originalPaymentSelectionReachesWindow(context.input, previous, windowId);
  if (
    !action ||
    !origin ||
    !paymentOriginHasResidentOwner(previous) ||
    previous?.side !== "runner" ||
    previous.stateVersion > context.input.playerView.stateVersion ||
    origin.originalActionId !== action.actionId ||
    (origin.windowId !== windowId &&
      !directContinuationFromOriginalSelection) ||
    !actionMatchesCurrentDecision(context.input, action) ||
    windowId === undefined ||
    !supportActionsMatchWindow
  ) {
    throw new PlanResolutionFailure("window_origin_missing", {
      side: context.input.side,
      stateVersion: context.input.playerView.stateVersion,
      timingPoint: context.input.playerView.timingPoint,
      legalActionTypes: context.input.legalActions.map(
        (legalAction) => legalAction.type,
      ),
      unresolvedActionIds: continuationActions.map(
        (legalAction) => legalAction.actionId,
      ),
      owner: "continuation",
      ...(origin ? { planInstanceId: origin.executorInstanceId } : {}),
      ...(origin ? { stepId: origin.sourceStepId } : {}),
      removalCondition:
        "Resume only the exact original Runner plan action from the same current Engine cost/penalty support window.",
    });
  }
  if (supportActions.length > 0 && !supportActionsExplicitlyRejected) {
    return undefined;
  }
  return {
    actionId: action.actionId,
    reasonCode: "plan_bound_runner_cost_penalty_support_continuation",
    origin: {
      rootPlanInstanceId: origin.rootPlanInstanceId,
      leafPlanInstanceId: origin.executorInstanceId,
      side: "runner",
      windowKind: "optional_ability",
      windowId: String(windowId),
      stateVersion: context.input.playerView.stateVersion,
      timingPoint: context.input.playerView.timingPoint,
    },
  };
}

/** A suspended Economy payment is still the previously selected step. Do not
 * offer its original event to another domain as a newly selectable card. */
export function currentBoundRunnerEconomyPaymentContinuation(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
) {
  return currentBoundRunnerMainPaymentContinuation(
    input,
    previous,
    "runner.economy",
  );
}

/** The payment window hides the ordinary run offers used to determine a
 * required survival buffer. Reoffer only the previously selected Defense draw,
 * retaining its purpose without inventing a current run or draw alternative. */
export function currentBoundRunnerDefensePaymentHandBuffer(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
):
  | Pick<
      RunnerDefenseSignals,
      "minimumHandBuffer" | "handBufferActionIds" | "handBufferPriorityClass"
    >
  | undefined {
  const action = currentBoundRunnerMainPaymentContinuation(
    input,
    previous,
    "runner.defense_and_recovery",
  );
  const pending = previous?.pendingRunnerCostPenaltySupportOrigin;
  const executor = previous?.instances.find(
    (entry) => entry.instanceId === pending?.executorInstanceId,
  );
  const state = executor?.moduleState as DefenseState | undefined;
  const signals = state?.signals;
  const handSize = input.playerView.own.gripOrHq.length;
  if (
    action?.type !== "play_event" ||
    !pending ||
    pending.rootPlanInstanceId !== pending.executorInstanceId ||
    executor?.parentInstanceId !== undefined ||
    state?.kind !== "defense" ||
    state.phase !== "build_hand_buffer" ||
    pending.sourceStepId !==
      `${pending.executorInstanceId}:build_hand_buffer` ||
    !signals?.handBufferActionIds?.includes(action.actionId) ||
    handSize !== signals.handSize ||
    handSize >= signals.minimumHandBuffer ||
    input.playerView.own.stackOrRdCount <= 0 ||
    (runnerDrawProjectionFor(action)?.projectedNetHandDelta ?? 0) <= 0 ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    !input.playerView.own.gripOrHq.some(
      (card) =>
        card.known &&
        card.type === "event" &&
        card.instanceId === action.source,
    )
  )
    return undefined;
  return {
    minimumHandBuffer: signals.minimumHandBuffer,
    handBufferActionIds: [action.actionId],
    handBufferPriorityClass: signals.handBufferPriorityClass,
  };
}

/** A cash event selected to fund an exact breaker cannot change owner
 * merely because its optional cost-support window hides normal actions. */
export function currentBoundRunnerCoveragePaymentPreparation(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): RunnerCoverageGapSignal | undefined {
  const action = currentBoundRunnerMainPaymentContinuation(
    input,
    previous,
    "runner.rig_and_coverage",
  );
  const pending = previous?.pendingRunnerCostPenaltySupportOrigin;
  const executor = previous?.instances.find(
    (entry) => entry.instanceId === pending?.executorInstanceId,
  );
  const state = executor?.moduleState as
    | { kind?: string; phase?: string; gap?: RunnerCoverageGapSignal }
    | undefined;
  const gap = state?.gap;
  const funding = gap?.preInstallIncome;
  if (
    action?.type !== "play_event" ||
    action.payload?.effectKind !== "gain_credits" ||
    !pending ||
    pending.rootPlanInstanceId !== pending.executorInstanceId ||
    state?.kind !== "coverage" ||
    state.phase !== "prepare_coverage" ||
    !gap ||
    !isRunnerBreakerCoverageRole(gap.requiredRole) ||
    gap.requesterPlanInstanceId !== undefined ||
    !gap.preparationActionIds?.includes(action.actionId) ||
    pending.sourceStepId !==
      `${pending.executorInstanceId}:prepare:${gap.requiredRole}` ||
    !funding ||
    funding.actionId !== action.actionId ||
    funding.sourceCardInstanceId !== action.source ||
    !Number.isSafeInteger(funding.netLiquidCreditGain) ||
    funding.netLiquidCreditGain <= 0 ||
    (funding.stateVersion !== pending.selectedAtStateVersion &&
      (pending.windowId === undefined ||
        funding.stateVersion !== previous?.stateVersion)) ||
    !input.playerView.own.gripOrHq.some(
      (card) =>
        card.known &&
        card.instanceId === funding.sourceCardInstanceId &&
        card.type === "event",
    ) ||
    !input.playerView.own.gripOrHq.some(
      (card) =>
        card.known &&
        card.instanceId === funding.targetCardInstanceId &&
        card.definitionId === funding.targetDefinitionId &&
        card.definitionId === gap.handAnswerDefinitionId &&
        card.type === "program",
    )
  )
    return;
  return {
    // Only the chosen income step and its target survive the exclusive
    // window. Ordinary offers and rejected searches expire at the opening.
    gapId: gap.gapId,
    requiredRole: gap.requiredRole,
    ...(gap.needKind ? { needKind: gap.needKind } : {}),
    ...(gap.targetServerId ? { targetServerId: gap.targetServerId } : {}),
    priorityClass: gap.priorityClass,
    evidenceCode: gap.evidenceCode,
    deckHasAnswer: gap.deckHasAnswer,
    answerInHand: gap.answerInHand,
    handAnswerDefinitionId: funding.targetDefinitionId,
    fundingActionIds: [],
    directSearchActionIds: [],
    searchEngineSetupActionIds: [],
    drawForAnswerActionIds: [],
    preparationActionIds: [action.actionId],
    preInstallIncome: {
      ...funding,
      stateVersion: input.playerView.stateVersion,
    },
  };
}

/** The payment window hides normal actions but does not choose a new
 * strategic owner for an already selected, side-safe draw for an answer. */
export function currentBoundRunnerCoveragePaymentDraw(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): RunnerCoverageGapSignal | undefined {
  const action = currentBoundRunnerMainPaymentContinuation(
    input,
    previous,
    "runner.rig_and_coverage",
  );
  const pending = previous?.pendingRunnerCostPenaltySupportOrigin;
  const executor = previous?.instances.find(
    (entry) => entry.instanceId === pending?.executorInstanceId,
  );
  const state = executor?.moduleState as
    | { kind?: string; phase?: string; gap?: RunnerCoverageGapSignal }
    | undefined;
  const gap = state?.gap;
  if (
    action?.type !== "play_event" ||
    (runnerDrawProjectionFor(action)?.projectedGrossDrawCount ?? 0) <= 0 ||
    !pending ||
    pending.rootPlanInstanceId !== pending.executorInstanceId ||
    state?.kind !== "coverage" ||
    state.phase !== "draw_for_answer" ||
    !gap ||
    !gap.deckHasAnswer ||
    gap.answerInHand ||
    gap.requesterPlanInstanceId !== undefined ||
    !isRunnerBreakerCoverageRole(gap.requiredRole) ||
    pending.sourceStepId !==
      `${pending.executorInstanceId}:find:${gap.requiredRole}` ||
    !gap.drawForAnswerActionIds.includes(action.actionId) ||
    !input.playerView.own.gripOrHq.some(
      (card) =>
        card.known &&
        card.type === "event" &&
        card.instanceId === action.source,
    )
  )
    return;
  // The resident purpose survives; alternative action IDs and quotes from
  // the old ordinary action window do not.
  return {
    gapId: gap.gapId,
    requiredRole: gap.requiredRole,
    ...(gap.needKind ? { needKind: gap.needKind } : {}),
    ...(gap.targetServerId ? { targetServerId: gap.targetServerId } : {}),
    priorityClass: gap.priorityClass,
    evidenceCode: gap.evidenceCode,
    deckHasAnswer: true,
    answerInHand: false,
    fundingActionIds: [],
    directSearchActionIds: [],
    searchEngineSetupActionIds: [],
    drawForAnswerActionIds: [action.actionId],
  };
}

/** Reoffer only the selected Stack search or exact visible Heap recovery
 * during its own payment window; neither alternate search targets nor stale
 * run offers may be rediscovered from this binding. */
export function currentBoundRunnerCoveragePaymentSearch(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): RunnerCoverageGapSignal | undefined {
  return boundRunnerCoveragePaymentSearch(input, previous);
}

function boundRunnerCoveragePaymentSearch(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
  requester?: { instanceId: string; needId: string; serverId: string },
): RunnerCoverageGapSignal | undefined {
  const action = currentBoundRunnerMainPaymentContinuation(
    input,
    previous,
    "runner.rig_and_coverage",
  );
  const pending = previous?.pendingRunnerCostPenaltySupportOrigin;
  const executor = previous?.instances.find(
    (entry) => entry.instanceId === pending?.executorInstanceId,
  );
  const state = executor?.moduleState as CoverageState | undefined;
  const gap = state?.gap;
  const targets = gap?.directSearchChoiceBindings?.filter(
    (binding) => binding.actionId === action?.actionId,
  );
  const target = targets?.length === 1 ? targets[0] : undefined;
  if (
    action?.type !== "play_event" ||
    !pending ||
    pending.rootPlanInstanceId !==
      (requester?.instanceId ?? pending.executorInstanceId) ||
    state?.kind !== "coverage" ||
    state.phase !== "search_answer" ||
    !hasCoverageSearchBinding(state) ||
    state.selectedSearchActionId !== action.actionId ||
    state.selectedSearchStateVersion !== pending.selectedAtStateVersion ||
    !gap ||
    !gap.deckHasAnswer ||
    gap.answerInHand ||
    gap.requesterPlanInstanceId !== requester?.instanceId ||
    gap.requesterNeedId !== requester?.needId ||
    gap.requesterModuleId !==
      (requester ? "runner.pressure_central" : undefined) ||
    (requester !== undefined && gap.targetServerId !== requester.serverId) ||
    !isRunnerBreakerCoverageRole(gap.requiredRole) ||
    pending.sourceStepId !==
      `${pending.executorInstanceId}:find:${gap.requiredRole}` ||
    !gap.directSearchActionIds.includes(action.actionId) ||
    !target ||
    !isCardDefinitionId(target.targetDefinitionId) ||
    (target.targetCardInstanceId !== undefined &&
      (action.payload?.cardImplementationEffectKind !==
        "search_trash_to_grip" ||
        !input.playerView.own.heapOrArchives.some(
          (card) =>
            card.known &&
            card.type === "program" &&
            card.instanceId === target.targetCardInstanceId &&
            card.definitionId === target.targetDefinitionId,
        ))) ||
    target.sourceCardInstanceId !== action.source ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    !input.playerView.own.gripOrHq.some(
      (card) =>
        card.known &&
        card.type === "event" &&
        card.instanceId === action.source &&
        card.definitionId === target.sourceDefinitionId,
    )
  )
    return;
  return {
    gapId: gap.gapId,
    requiredRole: gap.requiredRole,
    ...(gap.needKind ? { needKind: gap.needKind } : {}),
    ...(gap.targetServerId ? { targetServerId: gap.targetServerId } : {}),
    ...(requester
      ? {
          requesterModuleId: "runner.pressure_central" as const,
          requesterPlanInstanceId: requester.instanceId,
          requesterNeedId: requester.needId,
          ...(gap.targetRunActionId
            ? { targetRunActionId: gap.targetRunActionId }
            : {}),
        }
      : {}),
    priorityClass: gap.priorityClass,
    evidenceCode: gap.evidenceCode,
    deckHasAnswer: true,
    answerInHand: false,
    fundingActionIds: [],
    directSearchActionIds: [action.actionId],
    directSearchChoiceBindings: [structuredClone(target)],
    searchEngineSetupActionIds: [],
    drawForAnswerActionIds: [],
  };
}

/** A native payment window hides Central run offers but does not close the
 * already selected Central coverage need. Keep its exact resident parent and
 * bound search or install head; do not reoffer stale run actions or alternate searches. */
export function currentBoundRunnerCentralCoveragePayment(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
):
  | { signal: RunnerPressureSignal; coverageGap: RunnerCoverageGapSignal }
  | undefined {
  const pending = previous?.pendingRunnerCostPenaltySupportOrigin;
  if (
    !previous ||
    !pending ||
    previous.stateVersion + 1 !== input.playerView.stateVersion
  )
    return;
  const action = currentBoundRunnerMainPaymentContinuation(
    input,
    previous,
    "runner.rig_and_coverage",
  );
  if (action?.type !== "play_event" && action?.type !== "install_card") return;
  const windowId = action.payload?.runnerCostPenaltySupportWindowId;
  if (
    !isRunnerPaymentWindowId(windowId) ||
    !input.legalActions.every(
      (a) =>
        actionMatchesCurrentDecision(input, a) &&
        (a === action ||
          (a.type === "activated_card_ability" &&
            a.payload?.costPenaltySupportWindowId === windowId &&
            a.payload.costPenaltySupportOriginalActionId ===
              pending.originalActionId)),
    )
  )
    return;
  if (pending.windowId === undefined) {
    const lease = previous.turnPlanExecutionLease;
    if (
      lease &&
      (lease.currentBinding.actionId !== pending.originalActionId ||
        lease.currentBinding.stateVersion !== pending.selectedAtStateVersion)
    )
      return;
    const opening = input.eventTail?.filter(
      (event) =>
        event.stateVersionBefore === previous.stateVersion &&
        event.stateVersionAfter === input.playerView.stateVersion,
    );
    if (
      opening?.length !== 1 ||
      opening[0]!.publicPayload.actor !== "runner" ||
      opening[0]!.publicPayload.runnerCostPenaltySupportWindowOpened !== true ||
      opening[0]!.publicPayload.runnerCostPenaltySupportWindowId !== windowId ||
      opening[0]!.publicPayload.runnerCostPenaltySupportOriginalActionId !==
        pending.originalActionId
    )
      return;
  }
  const parent = previous.instances.find(
    (i) => i.instanceId === pending.rootPlanInstanceId,
  );
  const leaf = previous.instances.find(
    (i) => i.instanceId === pending.executorInstanceId,
  );
  const parentState = parent?.moduleState as
    | { kind?: string; signal?: RunnerPressureSignal }
    | undefined;
  const signal = parentState?.signal;
  const coverage = leaf?.moduleState as CoverageState | undefined;
  const gap = coverage?.gap;
  if (
    parent?.moduleId !== "runner.pressure_central" ||
    parent.side !== "runner" ||
    parentState?.kind !== "central_pressure" ||
    !signal?.supportNeedId ||
    parent.target?.kind !== "server" ||
    parent.target.id !== signal.serverId ||
    parent.dedupeKey !== signal.pressureId ||
    signal.marginalValue <= 0 ||
    !parent.openNeedIds.includes(signal.supportNeedId) ||
    leaf?.moduleId !== "runner.rig_and_coverage" ||
    leaf.side !== "runner" ||
    leaf.parentInstanceId !== parent.instanceId ||
    leaf.parentNeedId !== signal.supportNeedId ||
    coverage?.kind !== "coverage" ||
    gap?.gapId !== signal.supportNeedId ||
    gap.requesterPlanInstanceId !== parent.instanceId ||
    gap.requesterNeedId !== signal.supportNeedId ||
    gap.requesterModuleId !== "runner.pressure_central" ||
    gap.targetServerId !== signal.serverId ||
    !gap.targetRunActionId ||
    (pending.windowId === undefined &&
      !Object.hasOwn(
        signal.runActionRouteDiagnostics ?? {},
        gap.targetRunActionId,
      ) &&
      !Object.hasOwn(
        signal.runActionExclusions ?? {},
        gap.targetRunActionId,
      )) ||
    !input.playerView.servers.some((s) => s.id === signal.serverId)
  )
    return;
  const requester = {
    instanceId: parent.instanceId,
    needId: signal.supportNeedId,
    serverId: signal.serverId,
  };
  const coverageGap = action.type === "install_card"
    ? boundRunnerCoveragePaymentInstallGap(input, previous, requester)
    : boundRunnerCoveragePaymentSearch(input, previous, requester);
  if (!coverageGap) return;
  if (action.type === "play_event") {
    const binding = coverageGap.directSearchChoiceBindings?.[0];
    const source = input.playerView.own.gripOrHq.find(
      (card) => card.instanceId === action.source,
    );
    const target =
      binding &&
      (
        input as AiDecisionInputWithDeckCapabilities
      ).ownDeckCapabilities?.runner?.breakerInventory.find(
        (card) => card.cardId === binding.targetDefinitionId,
      );
    const requiredEffect =
      binding?.targetCardInstanceId === undefined
        ? "search_stack_to_grip"
        : "search_trash_to_grip";
    const definition =
      binding && planningCardByDefinitionId(binding.sourceDefinitionId);
    const ability = definition?.engine.abilities?.find(
      (a) =>
        a.kind === "on_play" &&
        a.costs === "printed" &&
        a.capabilityKey === action.payload?.cardImplementationAbilityKey &&
        a.effects.some((effect) => effect.kind === requiredEffect),
    );
    if (
      !binding ||
      !source?.known ||
      source.owner !== "runner" ||
      source.controller !== "runner" ||
      !target ||
      target.confidence !== "high" ||
      !runnerBreakerCapabilityCoversRole(target, coverageGap.requiredRole) ||
      (binding.targetCardInstanceId === undefined &&
        (!target.locations.includes("in_deck") ||
          target.quantityKnownInDeck <= 0)) ||
      !definition ||
      definition.side !== "runner" ||
      !ability ||
      ability.kind !== "on_play" ||
      action.payload?.cardId !== action.source ||
      action.payload.cardImplementationCapabilityBindingKind !==
        "card_spec_capability_key" ||
      action.abilityRef?.sourceAbilityId !==
        action.payload.cardImplementationAbilityId ||
      canonicalCapabilityId(
        definition.cardDefinitionId,
        ability.capabilityKey,
      ) !== action.abilityRef?.sourceAbilityId
    )
      return;
  }
  return {
    coverageGap,
    signal: {
      pressureId: signal.pressureId,
      serverId: signal.serverId,
      purpose: signal.purpose,
      strategyLineIds: structuredClone(signal.strategyLineIds),
      priorityClass: signal.priorityClass,
      reachable: false,
      marginalValue: signal.marginalValue,
      evidenceCode: signal.evidenceCode,
      supportNeedId: signal.supportNeedId,
      runActionIds: [],
      runActionValues: {},
      runActionEvidence: {},
      runActionDifferentialPayoffIds: [],
    },
  };
}

export function currentBoundRunnerCoveragePaymentInstall(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): { actionId: string; gapId: string } | undefined {
  const action = currentBoundRunnerMainPaymentContinuation(
    input,
    previous,
    "runner.rig_and_coverage",
  );
  const pending = previous?.pendingRunnerCostPenaltySupportOrigin;
  const executor = previous?.instances.find(
    (instance) => instance.instanceId === pending?.executorInstanceId,
  );
  const state = executor?.moduleState as
    | {
        kind?: string;
        phase?: string;
        gap?: { gapId?: string; requiredRole?: string };
      }
    | undefined;
  if (
    action?.type !== "install_card" ||
    !pending ||
    state?.kind !== "coverage" ||
    state.phase !== "install_answer" ||
    !state.gap?.gapId ||
    !state.gap.requiredRole ||
    pending.sourceStepId !==
      `${pending.executorInstanceId}:install:${state.gap.requiredRole}`
  )
    return;
  return { actionId: action.actionId, gapId: state.gap.gapId };
}

/** An independently admitted coverage install keeps its own selected need
 * while the exclusive payment window hides all ordinary run targets. */
export function currentBoundRunnerSelfCoveragePaymentInstallGap(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): RunnerCoverageGapSignal | undefined {
  return boundRunnerCoveragePaymentInstallGap(input, previous);
}

function boundRunnerCoveragePaymentInstallGap(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
  requester?: { instanceId: string; needId: string; serverId: string },
): RunnerCoverageGapSignal | undefined {
  const action = currentBoundRunnerMainPaymentContinuation(
    input,
    previous,
    "runner.rig_and_coverage",
  );
  const pending = previous?.pendingRunnerCostPenaltySupportOrigin;
  const executor = previous?.instances.find(
    (instance) => instance.instanceId === pending?.executorInstanceId,
  );
  const state = executor?.moduleState as CoverageState | undefined;
  const gap = state?.gap;
  const windowId = action?.payload?.runnerCostPenaltySupportWindowId;
  const source = input.playerView.own.gripOrHq.find(
    (card) =>
      card.instanceId === action?.source &&
      card.known &&
      card.type === "program",
  );
  const cost = action?.costs.length === 1 ? action.costs[0] : undefined;
  if (
    action?.type !== "install_card" ||
    !previous ||
    !pending ||
    previous.stateVersion + 1 !== input.playerView.stateVersion ||
    pending.rootPlanInstanceId !== (requester?.instanceId ?? pending.executorInstanceId) ||
    executor?.parentInstanceId !== requester?.instanceId ||
    executor?.parentNeedId !== requester?.needId ||
    state?.kind !== "coverage" ||
    state.phase !== "install_answer" ||
    !gap ||
    executor?.dedupeKey !== gap.gapId ||
    executor.target?.kind !== "capability" ||
    executor.target.id !== gap.requiredRole ||
    !isRunnerBreakerCoverageRole(gap.requiredRole) ||
    gap.requesterPlanInstanceId !== requester?.instanceId ||
    gap.requesterNeedId !== requester?.needId ||
    gap.requesterModuleId !== (requester ? "runner.pressure_central" : undefined) ||
    (requester !== undefined && gap.targetServerId !== requester.serverId) ||
    !gap.answerInHand ||
    !gap.deckHasAnswer ||
    !gap.installActionIds?.includes(action.actionId) ||
    pending.sourceStepId !==
      `${pending.executorInstanceId}:install:${gap.requiredRole}` ||
    !source ||
    !isCardDefinitionId(source.definitionId) ||
    source.definitionId !== gap.handAnswerDefinitionId ||
    !runnerDirectInstallActionIdMatches(action) ||
    action.payload?.cardId !== source.instanceId ||
    action.payload?.effectKind !== "install_card" ||
    action.payload?.runnerProgramTrashBeforeInstall === true ||
    action.payload?.hostOnCardId !== undefined ||
    action.payload?.selectedSubtype !== undefined ||
    action.runnerProgramSwapQuote !== undefined ||
    action.targetRequirements.length !== 0 ||
    (action.choiceRequirements?.length ?? 0) !== 0 ||
    !runnerRolesCoverCoverageGap(
      rolesForDeckDoctrineCard(source.definitionId),
      gap.requiredRole,
    ) ||
    !cost ||
    cost.clicks !== 1 ||
    typeof cost.credits !== "number" ||
    !Number.isSafeInteger(cost.credits) ||
    cost.credits <= 0 ||
    cost.credits !== gap.answerInstallCost ||
    cost.credits > input.playerView.own.credits ||
    input.playerView.own.clicks < 1 ||
    Object.keys(cost).some((key) => key !== "clicks" && key !== "credits") ||
    !isRunnerPaymentWindowId(windowId) ||
    !input.legalActions.every(
      (offer) =>
        actionMatchesCurrentDecision(input, offer) &&
        (offer === action ||
          (offer.type === "activated_card_ability" &&
            offer.payload?.costPenaltySupportWindowId === windowId &&
            offer.payload.costPenaltySupportOriginalActionId ===
              action.actionId)),
    )
  )
    return undefined;
  if (pending.windowId === undefined) {
    const opening = input.eventTail?.filter(
      (event) =>
        event.stateVersionBefore === previous.stateVersion &&
        event.stateVersionAfter === input.playerView.stateVersion,
    );
    if (
      previous.stateVersion !== pending.selectedAtStateVersion ||
      opening?.length !== 1 ||
      opening[0]!.publicPayload.actor !== "runner" ||
      opening[0]!.publicPayload.actionType !== "install_card" ||
      opening[0]!.publicPayload.cardDefinitionId !== source.definitionId ||
      opening[0]!.publicPayload.runnerCostPenaltySupportWindowOpened !== true ||
      opening[0]!.publicPayload.runnerCostPenaltySupportWindowId !== windowId ||
      opening[0]!.publicPayload.runnerCostPenaltySupportOriginalActionId !==
        action.actionId
    )
      return undefined;
    const lease = previous.turnPlanExecutionLease;
    if (lease) {
      const commitment = previous.turnPlanCommitment;
      const phase = commitment?.phases[commitment.cursor.phaseIndex];
      const node = phase?.nodes[commitment!.cursor.nodeIndex];
      if (
        lease.currentBinding.actionId !== action.actionId ||
        lease.currentBinding.stateVersion !== pending.selectedAtStateVersion ||
        lease.stateIdentity.stateVersion !== pending.selectedAtStateVersion ||
        lease.actionType !== action.type ||
        commitment?.commitmentId !== lease.commitmentId ||
        phase?.phaseId !== lease.phaseId ||
        phase.root.planInstanceId !== pending.rootPlanInstanceId ||
        node?.nodeId !== lease.nodeId ||
        node.invocation.routeKey !== lease.routeKey ||
        node.invocation.semanticActionType !== "install.card" ||
        node.invocation.sourceCardInstanceId !== source.instanceId ||
        node.invocation.boundTargets.length !== 0 ||
        node.invocation.boundChoices.length !== 0
      )
        return undefined;
    }
  } else if (pending.windowId !== windowId) return undefined;
  // The chosen physical install is current; prior run offers, alternative
  // install variants, preparation, investment and funding quotes are not.
  return {
    gapId: gap.gapId,
    ...(gap.needKind ? { needKind: gap.needKind } : {}),
    requiredRole: gap.requiredRole,
    ...(gap.targetServerId ? { targetServerId: gap.targetServerId } : {}),
    ...(requester ? {
      requesterModuleId: "runner.pressure_central" as const,
      requesterPlanInstanceId: requester.instanceId,
      requesterNeedId: requester.needId,
      ...(gap.targetRunActionId ? {targetRunActionId: gap.targetRunActionId} : {}),
    } : {}),
    priorityClass: gap.priorityClass,
    evidenceCode: gap.evidenceCode,
    deckHasAnswer: true,
    answerInHand: true,
    handAnswerDefinitionId: source.definitionId,
    answerInstallCost: cost.credits,
    installActionIds: [action.actionId],
    fundingGap: 0,
    fundingActionIds: [],
    directSearchActionIds: [],
    searchEngineSetupActionIds: [],
    drawForAnswerActionIds: [],
  };
}

export function currentBoundRunnerCentralPaymentInstall(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): { actionId: string; pressureId: string } | undefined {
  const action = currentBoundRunnerMainPaymentContinuation(
    input,
    previous,
    "runner.pressure_central",
  );
  const pending = previous?.pendingRunnerCostPenaltySupportOrigin;
  const executor = previous?.instances.find(
    (instance) => instance.instanceId === pending?.executorInstanceId,
  );
  const state = executor?.moduleState as
    | {
        kind?: string;
        signal?: {
          pressureId?: string;
          serverId?: string;
          preparationActionIds?: readonly string[];
        };
      }
    | undefined;
  if (
    action?.type !== "install_card" ||
    !pending ||
    state?.kind !== "central_pressure" ||
    !state.signal?.pressureId ||
    !state.signal.serverId ||
    !state.signal.preparationActionIds?.includes(action.actionId) ||
    pending.sourceStepId !==
      `${pending.executorInstanceId}:pressure:${state.signal.serverId}`
  )
    return;
  return { actionId: action.actionId, pressureId: state.signal.pressureId };
}

/** Keep a selected access-payoff purchase resident through its own payment
 * window. Admission still requires the exact fresh native offer and no other
 * preparation ID can borrow the suspended ownership. */
export function reconcileBoundCentralPaymentPressure(
  signals: readonly RunnerPressureSignal[],
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
): RunnerPressureSignal[] {
  const match = currentBoundRunnerCentralPaymentInstall(input, previous);
  if (!match) return [...signals];
  const pending = previous?.pendingRunnerCostPenaltySupportOrigin;
  const executor = previous?.instances.find(
    (i) => i.instanceId === pending?.executorInstanceId,
  );
  const original = (
    executor?.moduleState as { signal?: RunnerPressureSignal } | undefined
  )?.signal;
  if (
    !original ||
    original.routePreparation !== "develop_payoff" ||
    !original.reachable ||
    !(original.marginalValue > 0) ||
    original.pressureId !== match.pressureId
  )
    return [...signals];
  return [
    ...signals
      .filter((signal) => signal.pressureId !== match.pressureId)
      .map((signal) =>
        signal.preparationActionIds?.includes(match.actionId)
          ? {
              ...signal,
              preparationActionIds: signal.preparationActionIds.filter(
                (id) => id !== match.actionId,
              ),
            }
          : signal,
      ),
    { ...original, preparationActionIds: [match.actionId] },
  ];
}

function currentBoundRunnerMainPaymentContinuation(
  input: AiDecisionInput,
  previous: ResidentPlanPortfolio | undefined,
  moduleId:
    | "runner.economy"
    | "runner.defense_and_recovery"
    | "runner.rig_and_coverage"
    | "runner.pressure_central",
) {
  const origin = previous?.pendingRunnerCostPenaltySupportOrigin;
  if (
    input.side !== "runner" ||
    input.playerView.activeSide !== "runner" ||
    input.playerView.timingPoint !== "runner_action.main" ||
    input.playerView.run ||
    input.playerView.pendingChoice ||
    !previous ||
    previous.side !== "runner" ||
    !origin ||
    previous.rootForegroundInstanceId !== origin.rootPlanInstanceId ||
    previous.executorInstanceId !== origin.executorInstanceId ||
    !previous.instances.some(
      (instance) =>
        instance.instanceId === origin.executorInstanceId &&
        instance.moduleId === moduleId &&
        instance.side === "runner" &&
        instance.executionState === "executor",
    ) ||
    !paymentOriginHasResidentOwner(previous)
  )
    return undefined;
  const continued = input.legalActions.filter(
    (action) => action.payload?.runnerCostPenaltySupportContinuation === true,
  );
  const action = continued[0];
  const windowId = action?.payload?.runnerCostPenaltySupportWindowId;
  if (
    continued.length !== 1 ||
    !action ||
    !actionMatchesCurrentDecision(input, action) ||
    action.actionId !== origin.originalActionId ||
    !isRunnerPaymentWindowId(windowId)
  )
    return undefined;
  const opensCurrentWindow = input.eventTail?.some(
    (event) =>
      event.stateVersionBefore === origin.selectedAtStateVersion &&
      event.stateVersionAfter === input.playerView.stateVersion &&
      event.publicPayload.actor === "runner" &&
      event.publicPayload.runnerCostPenaltySupportWindowOpened === true &&
      event.publicPayload.runnerCostPenaltySupportWindowId === windowId &&
      event.publicPayload.runnerCostPenaltySupportOriginalActionId ===
        action.actionId,
  );
  return origin.windowId === windowId ||
    (opensCurrentWindow &&
      originalPaymentSelectionReachesWindow(input, previous, windowId))
    ? action
    : undefined;
}
