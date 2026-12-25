import { currentRedirectedAccessStart } from "./redirected-access-start";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { assessResourceSacrificePass } from "./resource-sacrifice-pass-assessment";
import { currentRunnerLicenseEncounterEffect } from "../../actions/runner-license-encounter-break-facts";
import { assessStealthTrash } from "./stealth-trash-assessment";
import { assessDrainingBreak } from "./draining-break-assessment";
import { assessHiddenSubroutinePrevention } from "./hidden-subroutine-prevention-assessment";
import { assessStrengthBoundBypass } from "./strength-bound-bypass-assessment";
import {
  hasVisibleTerminalEncounterPass,
  oneShotBreakWastesTerminalAccess,
} from "./run-window-terminal-access";
import { assessRunnerVisibleEncounterResponses } from "../../run-analysis/runner-corp-encounter-response";
import { currentCashOnlyRunEndLoss } from "./run-window-cash-only-exit";
import { runnerEncounterPaymentForAction } from "../../runtime/runner-encounter-credit-budget";
import { compareCurrentEncounterDeflection } from "./run-window-deflection";
import { programPreservationAssessment } from "./program-preservation-assessment";
import {
  runnerPrivateLookReplacement,
  runnerPrivateLookReplacementAssessment,
} from "./run-window-private-look";
import { runnerPreEncounterInstallAssessment } from "./run-window-grip-install";
import { currentPostPassCounterFacts } from "../../actions/post-pass-counter-facts";
import { strengthCounterTransferAssessment } from "./run-window-strength-counter-transfer";
import { postPassCounterAssessment } from "./run-window-post-pass-counters";
import { continuingPostPassDerezAssessment } from "./run-window-post-pass-derez";
import { isRemoteServerId } from "@netgrid/shared";
import { runnerGeneralCreditsAfterCompletedPath } from "../../run-analysis/visible-run-credit-budget";
import {
  paidBreakPrecedesHarmlessResolution,
  returningBreakAgainstInactivePacket,
} from "./run-window-harmless-resolution";
import {
  completeEncounterBreakerPayment,
  completeCancellableEncounterPayment,
  completeCurrentEncounterEconomics,
  encounterPaymentLosesUnknownIceCoverage,
  nextEncounterDamageMarkerPayment,
  programProtectionEncounterPayment,
} from "./run-window-encounter-payment";
import {
  canResolveFreeHardEndRun,
  currentRunRemainderSupportsExactEtrPricing,
  preparedProgramEncounterPayment,
  pureEndRunEncounterPayment,
  pureEndRunEncounterEconomics,
} from "./run-window-pure-etr-economics";
import {
  type AiDecisionInput,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  assessRandomBreakOrDamageRiskForVisibleRunPath,
  randomBreakOrDamageRiskCanCarryRunPath,
  randomBreakOrDamageRiskProfileForDefinitionId,
} from "../../actions/risk-action-projection";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { reconstructBeliefState } from "../../belief-state";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  ActiveRunnerRunRoot,
  RunnerRunOrigin,
} from "../../plans/runner-run-origin-contract";
import {
  type RunnerPlanDomain,
  type RunnerRunAccessCommitmentSignal,
  type RunnerRunRiskReassessmentSignal,
  type RunnerRunWindowActionAssessment,
} from "../../plans/runner-tactical-plan-contracts";
import { quoteRunnerRunRiskReserve } from "../../run-analysis/runner-run-risk-reserve";
import { runnerRunResourcePolicy } from "../../run-analysis/runner-run-resource-policy";
import {
  boundTerminalRandomBreakRescue,
  boundTerminalRandomBreakRescueBreak,
} from "../remote-contest/remote-contest-random-break-rescue";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import {
  isVisibleHardEndRunSubroutine,
  visibleCorpPaidRunSubroutineCanResolve,
  isVisiblePayEndRunSubroutine,
} from "../../run-analysis/visible-subroutine-semantics";
import {
  runnerConfirmedDamageRequiredHandFloor,
  runnerCriticalUnknownAccessRequiredHandFloor,
  runnerKnownRemoteAccessDamageAmbushAssessment,
  runnerVisibleLethalIceDamageAssessment,
  runnerVisibleLethalIceDamageJackOutAssessment,
} from "../../runner-damage-threat-assessment";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";
import { runnerRunTargetHasOptionalBonusRunValue } from "../../runner-run-target-guidance";
import {
  currentEncounterCompleteSubroutineIndexes,
  currentEncounteredIceCard,
  currentRunHasPendingAutoPassIce,
  currentRunRemainingIce,
} from "../../runtime/current-encounter";
import { nonNegativeActionCreditCost } from "../../runtime/action-cost";
import { currentEncounterRequiresDamagePreservingBreak } from "../../runtime/current-encounter-damage";
import {
  currentEncounterMitigationForAction,
  encounterMitigationEvidence,
} from "../../runtime/runner-encounter-mitigation";
import type {
  RunWindowAssessmentServices,
  RunnerRunContinuationPayment,
} from "./run-window-services";
import { assessRunnerAccessTrashImpact } from "./runner-access-trash-impact";
import {
  runnerFortPassTollWindow,
  runnerRunExitAction,
  runnerRunWindowCreditBudget,
} from "../../runtime/runner-fort-pass-toll";
import {
  runnerCurrentRunHasSafeCompletionReward,
  runnerRemoteHasKnownNoCurrentPayoff,
  runnerRigHasSuccessfulRunCreditReward,
} from "../../runtime/runner-known-access-payoff-context";
import {
  assessRunnerAdditionalAccessRunWindowAction,
  runnerCandidateHasVisibleAdditionalAccessEffect,
} from "./runner-run-window-additional-access";
import type { SemanticRuntimeExclusion } from "../../runtime/semantic-runtime-types";
import {
  breakSubroutineIndexesForAction,
  parseSubroutineIndexes,
} from "../../runtime/subroutine-indexes";
import { visibleKnownAgendaOnServer } from "../../runtime/visible-server-agenda-facts";
import {
  assessKnownRezzedIcePath,
  type KnownRezzedIcePathAssessment,
  visibleDeflectorSubroutineCanResolve,
} from "../../visible-run-analysis";
import { reservedAccessTrashCredits } from "./run-window-access";
import { runnerTargetHasTerminalContestThreat } from "../../runtime/runner-terminal-contest-threat";
import { optionalDamageBreakContinuationQuote } from "./run-window-encounter-budget";
import { runnerRigAfterEncounter } from "../../runtime/runner-rig-after-encounter";
import { runnerRunStrengthCurrentPumpSavings } from "./run-window-strength-preparation";
import { assessRunnerStrengthAlternatives } from "./run-window-strength-alternatives";
import { currentRunnerEncounterIceStrengthFacts } from "../../actions/runner-encounter-ice-strength-facts";
import { runnerRunProgramSearchAssessment } from "./run-window-program-search";
import {
  isRunnerRunWindowCandidate,
  runnerFreeAgendaStealForCurrentAccess,
  runnerOptionalBonusRunDeclineAction,
  runnerPostPassDerezAndEndRunAction,
  runnerPostPassDerezContinuingAction,
  runnerPostPassTrashAction,
  runnerRestrictedRunSequenceAction,
  runnerRequiredInstallRunWithOnlyReservationAlternatives,
  runnerRunPaymentSupportAction,
  runnerRunPaymentContinuationAction,
  runnerRunRemainderStrengthBoostAction,
  runnerSuccessfulRunBeforeAccessEffectAction,
} from "./run-window-action-facts";

function runnerRunPaymentSupportAssessment(
  input: AiDecisionInput,
  action: LegalAction,
  runOrigin: RunnerRunOrigin | undefined,
): RunnerRunWindowActionAssessment {
  const original = input.legalActions.find(
    (entry) =>
      entry.actionId === action.payload?.costPenaltySupportOriginalActionId &&
      entry.payload?.runnerCostPenaltySupportContinuation === true &&
      entry.payload.runnerCostPenaltySupportWindowId ===
        action.payload?.costPenaltySupportWindowId,
  );
  const source = (input.playerView.own.rig ?? []).find(
    (card) => card.instanceId === action.source,
  );
  const ability = source?.runnerPaymentSupportAbilities?.find(
    (entry) => entry.sourceAbilityId === action.abilityRef?.sourceAbilityId,
  );
  const cash = input.playerView.own.credits;
  const cashTarget = action.payload?.costPenaltySupportRunnerCreditTarget;
  if (!Number.isSafeInteger(cashTarget) || Number(cashTarget) < 0)
    return {
      admissible: false,
      evidenceCodes: ["runner_run_payment_support_cash_target_quote_missing"],
    };
  // Before funding, the original action is correctly absent from LegalActions.
  // Its current Engine target still proves the unpaid obligation.
  const fundsCurrentObligation =
    original === undefined && cash < Number(cashTarget);
  const validPositivePaymentSource =
    (original !== undefined || fundsCurrentObligation) &&
    ability !== undefined &&
    ability.trashesSource &&
    ability.creditCost > 0 &&
    ability.creditCost <= cash &&
    ability.gainCredits > ability.creditCost &&
    nonNegativeActionCreditCost(action) === ability.creditCost &&
    action.payload?.gainCreditsAmount === ability.gainCredits;
  const preservesActivationCash =
    validPositivePaymentSource &&
    cash - Number(cashTarget) < ability.creditCost;
  const contract = runOrigin?.runRiskContract;
  const remainingUnknownIce = currentRunRemainingIce(input).some(
    (ice) => ice.known !== true || ice.rezzed !== true,
  );
  const requiredReserve =
    remainingUnknownIce &&
    contract?.serverId === input.playerView.run?.attackedServerId
      ? (contract?.reserveQuote.requiredCredits ?? 0)
      : 0;
  const fundsBoundRunReserve =
    validPositivePaymentSource &&
    cash - Number(cashTarget) < requiredReserve &&
    cash - Number(cashTarget) + ability.gainCredits - ability.creditCost >=
      requiredReserve;
  const usePaymentSource =
    (validPositivePaymentSource && fundsCurrentObligation) ||
    preservesActivationCash ||
    fundsBoundRunReserve;
  return {
    admissible: usePaymentSource,
    value: usePaymentSource ? ability.gainCredits - ability.creditCost : 0,
    evidenceCodes: [
      validPositivePaymentSource && fundsCurrentObligation
        ? "runner_run_payment_support_funds_current_obligation"
        : preservesActivationCash
          ? "runner_run_payment_support_before_activation_cash_is_spent"
          : fundsBoundRunReserve
            ? "runner_run_payment_support_funds_bound_unknown_ice_reserve"
            : "runner_run_payment_support_activation_cash_preserved",
    ],
  };
}

function runnerSuccessfulRunBeforeAccessEffectAssessment(
  action: LegalAction,
): RunnerRunWindowActionAssessment {
  const effectKind = action.payload?.cardImplementationEffectKind;
  const effectAmount =
    effectKind === "corp_lose_credits"
      ? Number(action.payload?.creditLoss)
      : Number(action.payload?.targetCount);
  return {
    admissible: true,
    value: Math.max(1, effectAmount) * 20,
    evidenceCodes: [
      "runner_successful_run_before_access_effect_plan_admissible",
      `runner_successful_run_before_access_effect:${effectKind}`,
      `runner_successful_run_before_access_effect_amount:${effectAmount}`,
      `runner_successful_run_before_access_capability:${action.payload?.cardImplementationAbilityKey}`,
    ],
  };
}

export function visibleEncounterMitigation(
  input: AiDecisionInput,
): string | undefined {
  const visibleContinueThreat = input.legalActions.some(
    (action) =>
      action.type === "continue_run" &&
      action.payload?.encounterContinue === true &&
      (action.payload?.encounterWillEndRun === true ||
        Number(action.payload?.unbrokenSubroutineCount ?? 0) > 0),
  );
  const definitionId = input.playerView.run?.encounteredIce?.definitionId;
  if (!definitionId)
    return visibleContinueThreat
      ? "runner_visible_encounter_continue_resolves_threat"
      : undefined;
  const hint = AI_HINTS_BY_CARD.get(definitionId);
  const threateningEffect = hint?.effects?.some((effect) =>
    [
      "damage",
      "end_run",
      "future_encounter_effect",
      "tag",
      "tag_source",
    ].includes(effect.kind),
  );
  if (!threateningEffect && !visibleContinueThreat) return undefined;
  return `runner_visible_encounter_requires_mitigation:${definitionId}`;
}

export function runnerRunRiskContractReassessment(
  input: AiDecisionInput,
  runOrigin: RunnerRunOrigin | undefined,
  afterEncounterPayment?: RunnerRunContinuationPayment,
  completePreEncounterPath?: KnownRezzedIcePathAssessment,
): RunnerRunRiskReassessmentSignal | undefined {
  const continuationInput = afterEncounterPayment?.continuationInput ?? input;
  const run = input.playerView.run;
  const contract = runOrigin?.runRiskContract;
  if (!run || !contract || contract.serverId !== run.attackedServerId) {
    return undefined;
  }
  const server = continuationInput.playerView.servers.find(
    (entry) => entry.id === run.attackedServerId,
  );
  if (!server) return undefined;
  const currentRiskModel = reconstructBeliefState(
    continuationInput,
  ).runnerOpponentModel?.unrezzedIceRiskModel.find(
    (entry) => entry.serverId === run.attackedServerId,
  );
  if (!currentRiskModel) {
    return {
      schemaVersion: "runner-run-risk-reassessment-v1",
      serverId: run.attackedServerId,
      observedAtStateVersion: input.playerView.stateVersion,
      decision: "prefer_jack_out",
      baselineReserveQuote: structuredClone(contract.reserveQuote),
      evidenceCodes: [
        "runner_run_risk_contract_reassessment_failed_closed",
        "runner_run_risk_contract_current_server_risk_model_missing",
      ],
      failureCode: "current_server_risk_model_missing",
    };
  }
  const remainingIce = currentRunRemainingIce(continuationInput);
  const unknownIcePositions = remainingIce.flatMap((card, index) =>
    card.known === false && card.rezzed !== true ? [index] : [],
  );
  const continuationBudget =
    afterEncounterPayment?.budget ?? runnerRunWindowCreditBudget(input);
  const generalCredits = continuationBudget.credits;
  // A pre-encounter install supplies its freshly assessed whole path, including
  // the approached ICE. Do not spend that path again from its residual budget.
  const assessPath = (remainingIce: VisibleCard[]) =>
    assessKnownRezzedIcePath(
      remainingIce,
      afterEncounterPayment?.rig ??
        runnerRigAfterEncounter(input.playerView.own.rig ?? []),
      continuationBudget,
      visibleInstalledRoot(server),
      continuationInput.playerView.opponent.credits,
      currentRunPathContext(continuationInput),
    );
  const { ordinary: ordinaryPath, limiting: knownPath } =
    completePreEncounterPath
      ? { ordinary: undefined, limiting: completePreEncounterPath }
      : assessRunnerVisibleEncounterResponses(remainingIce, assessPath);
  const corpRezCredits = Math.max(
    0,
    continuationInput.playerView.opponent.credits,
  );
  const visibleDuringRunRezSupport =
    server.statuses?.some(
      (status) => status.kind === "during_run_ice_rez_support",
    ) === true;
  const corpRezExposureActive =
    corpRezCredits > 0 || visibleDuringRunRezSupport;
  const currentRiskCreditBuffer =
    unknownIcePositions.length > 0 && corpRezExposureActive
      ? Math.max(1, Math.ceil(currentRiskModel.risk * 4))
      : 0;
  const scoringRemoteTrashCredits =
    contract.reserveQuote.scoringRemoteTrashCredits ?? 0;
  const creditsAfterKnownPath =
    scoringRemoteTrashCredits > 0 && knownPath.canReachAccess
      ? runnerGeneralCreditsAfterCompletedPath(knownPath.creditBudgetAfterPath)
      : Math.max(0, knownPath.creditsAfterPath);
  const riskTolerance =
    contract.reserveQuote.riskTolerance === "terminal_remote_last_chance" &&
    !runnerTargetHasTerminalContestThreat(input, run.attackedServerId)
      ? "standard"
      : contract.reserveQuote.riskTolerance;
  const terminalContest =
    runnerRunResourcePolicy({
      purpose: contract.reserveQuote.purpose,
      riskTolerance,
    }) === "terminal_contest";
  const currentReserveQuote = quoteRunnerRunRiskReserve({
    purpose: contract.reserveQuote.purpose,
    riskTolerance,
    visibleCoverage: contract.reserveQuote.visibleCoverage,
    knownPathCost: Math.max(0, generalCredits - creditsAfterKnownPath),
    creditsAfterKnownPath,
    unknownIceCount: unknownIcePositions.length,
    unknownIcePositions,
    corpRezCredits,
    corpRezExposureActive,
    riskCreditBuffer: currentRiskCreditBuffer,
    scoringRemoteTrashCredits,
    runnerGripCount: input.playerView.own.gripOrHq.length,
    requiredAccessHandBuffer: terminalContest
      ? 0
      : runnerCriticalUnknownAccessRequiredHandFloor(
          input,
          run.attackedServerId,
          runOrigin?.accessCommitment?.payoff === "agenda" ||
            runOrigin?.accessCommitment?.payoff === "score_threat",
        ),
    informationProbeAllowed:
      contract.reserveQuote.status === "information_probe_only",
    runnerRig:
      afterEncounterPayment?.rig ?? continuationInput.playerView.own.rig,
  });
  const paymentLosesKnownTerminalPath =
    afterEncounterPayment !== undefined &&
    !knownPath.canReachAccess &&
    knownPath.creditsAfterPath < 0 &&
    contract.runCommitment === "full_path" &&
    runOrigin?.accessCommitment?.payoff === "score_threat" &&
    currentReserveQuote.handBufferGap === 0 &&
    runnerTargetHasTerminalContestThreat(input, run.attackedServerId) &&
    unpaidTagEncounterKeepsKnownAccess(input, remainingIce, visibleInstalledRoot(server));
  const currentSubroutines =
    (afterEncounterPayment?.cost ?? 0) > 0 &&
    contract.runCommitment === "probe_only" &&
    run.phase === "encounter_ice" &&
    ordinaryPath?.canReachAccess === true
      ? currentEncounteredIceCard(input)?.effectiveRunQuote?.subroutines
      : undefined;
  const unresolvedSubroutines = currentSubroutines
    ? currentEncounterCompleteSubroutineIndexes(input)
    : undefined;
  // A probe that has since revealed its route can decline an access payment.
  // Leave breaks that protect against direct harm to the encounter safety owner.
  const probePaymentForAccess =
    currentSubroutines !== undefined &&
    unresolvedSubroutines !== undefined &&
    [...unresolvedSubroutines].every((index) => {
      const subroutine = currentSubroutines[index];
      return (
        subroutine !== undefined &&
        !subroutine.unbrokenRunEffect?.causesDamageOrProgramTrash &&
        (isVisibleHardEndRunSubroutine(subroutine) ||
          isVisiblePayEndRunSubroutine(subroutine) ||
          (subroutine.type === "initiate_trace" &&
            subroutine.traceSuccessEffect?.type === "add_tag" &&
            !input.playerView.runnerTagReceiptDamageQuote?.packets.length))
      );
    });
  const paymentLosesKnownPathFunding =
    afterEncounterPayment !== undefined &&
    (contract.runCommitment === "full_path" || probePaymentForAccess) &&
    remainingIce.every(
      (ice) => ice.known && ice.rezzed === true && ice.effectiveRunQuote,
    ) &&
    !knownPath.canReachAccess &&
    knownPath.creditsAfterPath < 0;
  const materialReserveDegradation =
    paymentLosesKnownPathFunding ||
    paymentLosesKnownTerminalPath ||
    (currentReserveQuote.status === "blocked" &&
      contract.reserveQuote.status !== "blocked") ||
    currentReserveQuote.creditGap > contract.reserveQuote.creditGap ||
    currentReserveQuote.handBufferGap > contract.reserveQuote.handBufferGap;
  const decision = materialReserveDegradation
    ? ("prefer_jack_out" as const)
    : ("preserve_continuation" as const);
  return {
    schemaVersion: "runner-run-risk-reassessment-v1",
    serverId: run.attackedServerId,
    observedAtStateVersion: input.playerView.stateVersion,
    decision,
    currentUnrezzedIceRisk: currentRiskModel.risk,
    baselineReserveQuote: structuredClone(contract.reserveQuote),
    currentReserveQuote,
    ...(paymentLosesKnownTerminalPath
      ? { paymentLosesKnownTerminalPath: true }
      : {}),
    evidenceCodes: [
      "runner_run_risk_contract_reassessed",
      `runner_run_risk_contract_decision:${decision}`,
      `runner_run_risk_contract_baseline_credit_gap:${contract.reserveQuote.creditGap}`,
      `runner_run_risk_contract_current_credit_gap:${currentReserveQuote.creditGap}`,
      `runner_run_risk_contract_baseline_hand_gap:${contract.reserveQuote.handBufferGap}`,
      `runner_run_risk_contract_current_hand_gap:${currentReserveQuote.handBufferGap}`,
      `runner_run_risk_contract_current_unknown_ice:${unknownIcePositions.length}`,
      `runner_run_risk_contract_current_corp_rez_exposure:${corpRezExposureActive}`,
      ...(paymentLosesKnownPathFunding
        ? [
            "runner_paid_encounter_loses_known_path_funding",
            `runner_known_path_funding_gap_after_payment:${-knownPath.creditsAfterPath}`,
          ]
        : []),
      ...(paymentLosesKnownTerminalPath
        ? ["runner_paid_break_loses_known_terminal_path"]
        : []),
    ],
  };
}

/** The current encounter can be passed for tags or a jack-out lock alone.
 * A fully known and funded remainder is required before omitting that break. */
function unpaidTagEncounterKeepsKnownAccess(
  input: AiDecisionInput,
  remainder: VisibleCard[],
  root: VisibleCard[],
): boolean {
  if (
    input.playerView.run?.phase !== "encounter_ice" ||
    remainder.length === 0 ||
    remainder.some((ice) => !ice.known || !ice.rezzed || !ice.effectiveRunQuote)
  )
    return false;
  const offer = input.legalActions.find(
    (entry) =>
      entry.type === "continue_run" &&
      entry.payload?.encounterContinue === true,
  );
  const current = currentEncounteredIceCard(input)?.effectiveRunQuote;
  const open = currentEncounterCompleteSubroutineIndexes(input);
  if (
    !actionMatchesCurrentDecision(input, offer) ||
    offer.payload?.encounterWillEndRun !== false ||
    offer.payload?.encounterFullBreakDamage !== 0 ||
    offer.payload?.encounterSourceWillTrashAtEndOfTurn !== false ||
    offer.choiceRequirements?.length ||
    nonNegativeActionCreditCost(offer) !== 0 ||
    !current ||
    current.conditionalEncounterEffects?.length ||
    !open?.size
  )
    return false;
  const subroutines = current.subroutines.filter((_, index) => open.has(index));
  if (
    subroutines.some(
      (subroutine) =>
        subroutine.type !== "set_run_jack_out_lock" &&
        !(
          subroutine.type === "initiate_trace" &&
          subroutine.traceSuccessEffect?.type === "add_tag"
        ),
    )
  )
    return false;

  const path = assessKnownRezzedIcePath(
    remainder,
    runnerRigAfterEncounter(input.playerView.own.rig ?? []),
    runnerRunWindowCreditBudget(input),
    root,
    input.playerView.opponent.credits,
    currentRunPathContext(input),
  );
  return (
    path.canReachAccess &&
    !path.blocked &&
    !path.conditionalAccessReasons?.length &&
    !path.conditionalRiskReasons?.length &&
    !path.futureClicksLost &&
    !path.preRunPreparation &&
    (path.creditBudgetAfterPath?.paymentSupportCreditsGained ?? 0) === 0
  );
}

export function currentRunAbortAssessment(
  input: AiDecisionInput,
  runOrigin: RunnerRunOrigin | undefined,
  runRiskReassessment?: RunnerRunRiskReassessmentSignal,
): { evidenceCode: string } | undefined {
  const run = input.playerView.run;
  if (!run || !input.legalActions.some(runnerRunExitAction)) return undefined;
  const server = input.playerView.servers.find(
    (entry) => entry.id === run.attackedServerId,
  );
  if (!server) return undefined;
  if (boundTerminalRandomBreakRescue(input, runOrigin)) return undefined;
  const committedPayoff = runOrigin?.accessCommitment?.payoff;
  const preservesKnownAgendaPayoff =
    committedPayoff === "agenda" || committedPayoff === "score_threat";
  const requiredAccessHandBuffer = runnerCriticalUnknownAccessRequiredHandFloor(
    input,
    run.attackedServerId,
    preservesKnownAgendaPayoff,
  );
  if (
    input.playerView.timingPoint === "run.jack_out_window" &&
    run.phase === "movement" &&
    run.position?.kind === "server" &&
    input.playerView.own.gripOrHq.length < requiredAccessHandBuffer
  ) {
    return {
      evidenceCode: [
        isRemoteServerId(run.attackedServerId)
          ? "runner_critical_low_grip_unknown_remote_access_requires_jack_out"
          : input.playerView.own.gripOrHq.length === 0
            ? "runner_critical_empty_grip_unknown_central_access_requires_jack_out"
            : "runner_critical_low_grip_unknown_central_access_requires_jack_out",
        `server:${run.attackedServerId}`,
        "flatline_risk:critical",
        `hand:${input.playerView.own.gripOrHq.length}`,
        `committed_payoff:${committedPayoff ?? "none"}`,
      ].join("|"),
    };
  }
  if (runRiskReassessment?.decision === "prefer_jack_out") {
    return {
      evidenceCode: `runner_run_risk_contract_degraded:${run.attackedServerId}`,
    };
  }
  if (
    run.phase === "movement" &&
    run.position?.kind === "server" &&
    isRemoteServerId(run.attackedServerId)
  ) {
    if (
      runnerRemoteHasKnownNoCurrentPayoff(input, run.attackedServerId) &&
      !runnerRunOriginCommittedPayoff(runOrigin) &&
      !runnerCurrentRunHasSafeCompletionReward(input)
    ) {
      return {
        evidenceCode: `runner_current_run_known_no_payoff:${run.attackedServerId}`,
      };
    }
  }
  const remainingIce = currentRunRemainingIce(input);
  if (remainingIce.length === 0) return undefined;
  const continuationBudget = runnerRunWindowCreditBudget(input);
  const path = assessKnownRezzedIcePath(
    remainingIce,
    input.playerView.own.rig ?? [],
    continuationBudget,
    visibleInstalledRoot(server),
    input.playerView.opponent.credits,
    {
      ...currentRunPathContext(input),
      quoteNextEncounterDamageForHandBudget: true,
    },
  );
  if (path.canReachAccess) return undefined;
  if (
    path.knownPathBlockedOnlyByDamage &&
    !runnerVisibleLethalIceDamageAssessment(input, remainingIce, {
      generalCredits: runnerGeneralCreditsAfterCompletedPath(
        path.creditBudgetAfterPath,
      ),
      ...(path.paidSubroutineBreaks
        ? { paidSubroutineBreaks: path.paidSubroutineBreaks }
        : {}),
      deferredNextEncounterDamage: path.deferredNextEncounterDamage,
      requiredHandFloor:
        runnerRunWindowEncounterRequiredHandFloor(runOrigin, input) ??
        runnerConfirmedDamageRequiredHandFloor(input),
      ...(path.fullyBrokenIceInstanceIds
        ? { fullyBrokenIceInstanceIds: path.fullyBrokenIceInstanceIds }
        : {}),
    })
  ) {
    // The known path has already certified independent access barriers and
    // reserved their costs. Revalidate its remaining damage with the same
    // cumulative hand budget as the run-start owner before declaring an exit.
    return undefined;
  }
  const conditionalRiskRoute = assessRandomBreakOrDamageRiskForVisibleRunPath(
    input,
    {
      targetServerId: run.attackedServerId,
      visibleIce: remainingIce,
    },
  );
  if (randomBreakOrDamageRiskCanCarryRunPath(conditionalRiskRoute)) {
    return undefined;
  }
  return {
    evidenceCode: `runner_current_run_remaining_path_unreachable:${run.attackedServerId}`,
  };
}

export function runnerTerminalContestPreservesNonlethalDamageContinuation(
  runOrigin: ActiveRunnerRunRoot | undefined,
  visibleDamageAssessment:
    | ReturnType<typeof runnerVisibleLethalIceDamageJackOutAssessment>
    | undefined,
): boolean {
  const evidenceCode = visibleDamageAssessment?.evidenceCode;
  return (
    runnerRunWindowEncounterRequiredHandFloor(runOrigin) === 0 &&
    evidenceCode?.startsWith(
      "runner_visible_ice_damage_below_required_hand_floor_requires_jack_out|",
    ) === true
  );
}

/** The bound contest owner accepts the reserve deficit, never lethal damage. */
export function runnerRunWindowEncounterRequiredHandFloor(
  runOrigin:
    | (RunnerRunOrigin & Partial<Pick<ActiveRunnerRunRoot, "parentBinding">>)
    | undefined,
  input?: AiDecisionInput,
): number | undefined {
  if (input && hasVisibleTerminalEncounterPass(input)) return 0;
  return runOrigin?.parentBinding?.moduleId === "runner.contest_remote" &&
    runOrigin.parentBinding.signal.terminalPatternThreat === true &&
    runOrigin.purpose === "contest" &&
    runOrigin.accessCommitment !== undefined &&
    runOrigin.accessCommitment.intendedAction !== "decline" &&
    runOrigin.runRiskContract !== undefined
    ? 0
    : undefined;
}

export function runnerRunWindowActionAssessments(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  runTargets: readonly RunnerRunTargetEvaluation[],
  economy: RunnerEconomyPosture,
  dependencies: RunWindowAssessmentServices,
  runOrigin: RunnerRunOrigin | undefined,
  runRiskReassessment: RunnerRunRiskReassessmentSignal | undefined,
): NonNullable<RunnerPlanDomain["runWindows"][number]["actionAssessments"]> {
  const assessments: NonNullable<
    RunnerPlanDomain["runWindows"][number]["actionAssessments"]
  > = {};
  for (const candidate of candidates.filter((entry) =>
    isRunnerRunWindowCandidate(input, entry),
  )) {
    const action = input.legalActions.find(
      (entry) => entry.actionId === candidate.actionId,
    );
    if (
      !action ||
      action.side !== input.side ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      candidate.actorSide !== input.side ||
      (candidate.stateVersion !== undefined &&
        candidate.stateVersion !== input.playerView.stateVersion)
    ) {
      assessments[candidate.actionId] = {
        admissible: false,
        evidenceCodes: [
          "runner_run_window_candidate_has_no_matching_legal_action",
        ],
      };
      continue;
    }
    if (
      action.type === "trigger_ability" &&
      (action.payload?.approachIceExposeDecision === "expose" ||
        action.payload?.approachIceExposeDecision === "decline")
    ) {
      continue;
    }
    assessments[candidate.actionId] = runnerRunWindowActionAssessment(
      input,
      candidate,
      action,
      runTargets,
      economy,
      dependencies,
      runOrigin,
      runRiskReassessment,
    );
  }
  const deflection = compareCurrentEncounterDeflection(
    input,
    (action) => assessments[action.actionId]?.admissible === true,
  );
  if (
    deflection &&
    assessments[deflection.continueActionId]?.admissible === true
  ) {
    const excludedActionIds = deflection.protectTarget
      ? [...deflection.discountedBreakIds, deflection.continueActionId]
      : deflection.discountedBreakIds;
    for (const actionId of excludedActionIds) {
      const reason = actionId === deflection.continueActionId
        ? "run_plan_target_preserving_break_available"
        : "run_plan_redirect_prefer_continuation";
      assessments[actionId] = {
        admissible: false,
        evidenceCodes: [
          `runner_run_window_action_excluded:${reason}`,
          ...deflection.evidence,
        ],
      };
    }
  }

  const admittedAccessPreservingContinue = input.legalActions.some(
    (action) =>
      action.type === "continue_run" &&
      action.payload?.encounterContinue === true &&
      action.payload?.encounterWillEndRun === false &&
      assessments[action.actionId]?.admissible === true,
  );
  if (admittedAccessPreservingContinue) {
    for (const action of input.legalActions) {
      if (
        action.type !== "continue_run" ||
        action.payload?.encounterContinue !== true ||
        action.payload?.encounterWillEndRun !== true ||
        assessments[action.actionId]?.admissible !== true
      )
        continue;
      assessments[action.actionId] = {
        admissible: false,
        evidenceCodes: [
          "run_plan_step:continue_choice",
          "run_plan_access_preserving_continue_available:true",
          "run_plan_selected_continue_would_end_run:true",
        ],
      };
    }
  }
  return assessments;
}

function runnerRunWindowActionAssessment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  action: AiDecisionInput["legalActions"][number],
  runTargets: readonly RunnerRunTargetEvaluation[],
  economy: RunnerEconomyPosture,
  dependencies: RunWindowAssessmentServices,
  runOrigin: RunnerRunOrigin | undefined,
  runRiskReassessment: RunnerRunRiskReassessmentSignal | undefined,
): RunnerRunWindowActionAssessment {
  if (
    action.type === "trash_accessed_card" &&
    typeof action.payload?.cyberpunkBreachTrashSource === "number" &&
    input.legalActions.some(
      (other) =>
        other.type === "trash_accessed_card" &&
        other.source === action.source &&
        other.actionId !== action.actionId &&
        other.payload?.cyberpunkBreachTrashSource === undefined &&
        other.payload?.hiddenResourceCurrentAccessTrash !== true &&
        other.payload?.proteusRunnerVirusFreeTrashCounterType === undefined &&
        other.costs.every(
          (c) =>
            Object.keys(c).every((k) => k === "credits") &&
            (c.credits ?? 0) === 0,
        ),
    )
  )
    return {
      admissible: false,
      evidenceCodes: ["preserve_solo_grant_when_current_trash_is_already_free"],
    };
  if (action.payload?.runnerAbility === "license_break_encounter") {
    const quote = currentRunnerLicenseEncounterEffect(input, action);
    if (quote && !quote.terminal)
      return {
        admissible: true,
        value: 520,
        binding: "current_window",
        evidenceCodes: [
          "runner_license_break_debt_for_witnessed_agenda_progress",
        ],
      };
  }
  const stealthTrash = assessStealthTrash(input, action);
  if (stealthTrash) return stealthTrash;
  const drainingBreak = assessDrainingBreak(input, action);
  if (drainingBreak) return drainingBreak;
  const prevention = assessHiddenSubroutinePrevention(input, action);
  if (prevention) return prevention;
  const sacrificePass = assessResourceSacrificePass(input, action);
  if (sacrificePass) return sacrificePass;
  const strengthBypass = assessStrengthBoundBypass(input, action);
  if (strengthBypass) return strengthBypass;
  const strengthSupport = assessRunnerStrengthAlternatives(
    input,
    action,
    (after, payment) => {
      if (runOrigin?.runRiskContract)
        return (
          runnerRunRiskContractReassessment(after, runOrigin, payment)
            ?.decision === "preserve_continuation"
        );
      // A manually initiated run has no earlier AI reserve contract. Its current
      // window can still certify a fully visible, completely funded continuation.
      const remainder = currentRunRemainingIce(after);
      const server = after.playerView.servers.find(
        (s) => s.id === after.playerView.run?.attackedServerId,
      );
      return (
        !!server &&
        remainder.every(
          (ice) => ice.known && ice.rezzed && ice.effectiveRunQuote,
        ) &&
        assessKnownRezzedIcePath(
          remainder,
          payment.rig,
          payment.budget,
          visibleInstalledRoot(server),
          after.playerView.opponent.credits,
          currentRunPathContext(after),
        ).canReachAccess
      );
    },
  );
  if (strengthSupport) return strengthSupport;
  const privateLook = runnerPrivateLookReplacementAssessment(input, candidate);
  if (privateLook) return privateLook;
  const preEncounterInstall = runnerPreEncounterInstallAssessment(
    input,
    action,
    runOrigin,
    (payment, afterInstall, completePath) =>
      runnerRunRiskContractReassessment(
        afterInstall,
        runOrigin,
        payment,
        completePath,
      )?.decision === "preserve_continuation",
  );
  if (preEncounterInstall) return preEncounterInstall;
  if (action.payload?.approachIceExposeViewDecision === "finish") {
    const binding = runOrigin?.exposeViewingContinuation;
    return {
      admissible:
        binding?.actionId === action.actionId &&
        binding.stateVersion === input.playerView.stateVersion &&
        binding.runId === input.playerView.run?.runId &&
        binding.serverId === input.playerView.run?.attackedServerId,
      value: 100,
      binding: "current_window",
      evidenceCodes: [
        "runner_run_window_action_plan_admissible",
        "runner_expose_viewing_continuation_bound_to_selected_information",
      ],
    };
  }
  const paymentSupport = runnerRunPaymentSupportAction(input, candidate);
  if (paymentSupport)
    return runnerRunPaymentSupportAssessment(input, paymentSupport, runOrigin);
  if (runnerRunPaymentContinuationAction(input, candidate))
    return {
      admissible: true,
      value: 0,
      binding: "current_window",
      evidenceCodes: ["runner_run_payment_current_continuation"],
    };
  const programSearch = runnerRunProgramSearchAssessment(
    input,
    candidate,
    action,
    runOrigin,
    (payment) =>
      runnerRunRiskContractReassessment(input, runOrigin, payment)?.decision ===
      "preserve_continuation",
  );
  if (programSearch) return programSearch;
  const redirectedAccess = currentRedirectedAccessStart(input);
  const additionalAccessAssessment =
    assessRunnerAdditionalAccessRunWindowAction({
      candidate,
      activeServerId: redirectedAccess?.abilities.some(
        (offer) => offer.actionId === action.actionId,
      )
        ? redirectedAccess.serverId
        : input.playerView.run?.attackedServerId,
      runOriginPurpose: runOrigin?.purpose,
    });
  if (additionalAccessAssessment) return additionalAccessAssessment;
  const accessAction = candidate.semanticActionType.startsWith("access.");
  const restrictedRunSequenceAction = runnerRestrictedRunSequenceAction(
    input,
    candidate,
  );
  const optionalBonusRunDeclineAction = runnerOptionalBonusRunDeclineAction(
    input,
    candidate,
  );
  if (!input.playerView.run) {
    if (optionalBonusRunDeclineAction) {
      return {
        admissible: true,
        value: 0,
        binding: "current_window",
        evidenceCodes: [
          ...(optionalBonusRunDeclineAction.payload?.requiredInstallRun ===
          "unavailable"
            ? ["runner_required_install_run_impossible"]
            : [
                "runner_optional_bonus_run_decline",
                "runner_optional_bonus_run_decline_preserves_ordinary_actions",
              ]),
        ],
      };
    }
    if (restrictedRunSequenceAction) {
      const serverId = restrictedRunSequenceAction.payload?.serverId;
      const costProfile =
        restrictedRunSequenceAction.payload?.restrictedActionGrantCostProfile;
      const costFree =
        costProfile === "no_click" &&
        restrictedRunSequenceAction.costs.every(
          (cost) => (cost.clicks ?? 0) === 0,
        );
      const targetEvaluation = runTargets.find(
        (evaluation) =>
          evaluation.actionId === restrictedRunSequenceAction.actionId,
      );
      const optionalBonusRun =
        restrictedRunSequenceAction.payload?.optionalBonusRun === true;
      const knownAccessDamageAmbush =
        optionalBonusRun && typeof serverId === "string"
          ? runnerKnownRemoteAccessDamageAmbushAssessment(input, serverId)
          : undefined;
      const optionalBonusRunHasValue =
        !optionalBonusRun ||
        runnerRunTargetHasOptionalBonusRunValue(targetEvaluation);
      const compulsoryInstallRun =
        runnerRequiredInstallRunWithOnlyReservationAlternatives(
          input,
          restrictedRunSequenceAction,
        );
      const hasOrdinaryActionAlternative = input.legalActions.some(
        (legalAction) =>
          legalAction.actionId !== restrictedRunSequenceAction.actionId &&
          legalAction.type !== "start_run" &&
          !(
            compulsoryInstallRun &&
            legalAction.type === "set_hosted_credit_reservation"
          ),
      );
      const optionalRestrictedRunIsSafe =
        !hasOrdinaryActionAlternative ||
        (targetEvaluation?.pathPassability === "reachable" &&
          (targetEvaluation.recommendation === "run_now" ||
            targetEvaluation.recommendation === "run_if_free"));
      return {
        admissible:
          typeof serverId === "string" &&
          serverId.length > 0 &&
          !knownAccessDamageAmbush &&
          optionalBonusRunHasValue &&
          optionalRestrictedRunIsSafe,
        binding: "engine_restricted_run_sequence",
        ...(costFree
          ? { value: targetEvaluation?.score ?? 250 }
          : targetEvaluation
            ? { value: targetEvaluation.score }
            : {}),
        evidenceCodes: [
          "runner_engine_restricted_run_sequence_continuation",
          `runner_restricted_run_sequence_action:${restrictedRunSequenceAction.actionId}`,
          `runner_restricted_run_sequence_target:${typeof serverId === "string" ? serverId : "unknown"}`,
          `runner_restricted_run_sequence_remaining:${Number(restrictedRunSequenceAction.payload?.restrictedActionGrantRemainingActions)}`,
          ...(knownAccessDamageAmbush
            ? [knownAccessDamageAmbush.evidenceCode]
            : []),
          ...(targetEvaluation
            ? [
                `runner_restricted_run_sequence_target_score:${targetEvaluation.score}`,
                `runner_restricted_run_sequence_target_recommendation:${targetEvaluation.recommendation}`,
                `runner_restricted_run_sequence_known_access_state:${targetEvaluation.knownAccessState}`,
              ]
            : ["runner_restricted_run_sequence_target_evaluation_unavailable"]),
          ...(costFree
            ? [
                "runner_restricted_run_sequence_cost_profile:no_click",
                "runner_restricted_run_sequence_cost_free_route_preferred",
              ]
            : []),
          ...(optionalBonusRun
            ? [
                "runner_optional_bonus_run",
                `runner_optional_bonus_run_value:${optionalBonusRunHasValue}`,
              ]
            : []),
          ...(hasOrdinaryActionAlternative
            ? [
                "runner_restricted_run_sequence_ordinary_action_alternative:true",
                `runner_restricted_run_sequence_optional_route_safe:${optionalRestrictedRunIsSafe}`,
              ]
            : []),
        ],
      };
    }
    return accessAction
      ? {
          admissible: true,
          evidenceCodes: [
            "runner_access_window_legal_without_run_snapshot",
            `runner_access_window_action:${action.type}`,
          ],
        }
      : {
          admissible: false,
          evidenceCodes: [
            "runner_run_window_action_requires_visible_active_run",
            `runner_run_window_action:${action.type}`,
          ],
        };
  }
  if (
    action.type === "trigger_ability" &&
    candidate.sourceKind === "card" &&
    typeof action.payload?.sourceDefinitionId === "number" &&
    candidate.abilityBindingMethod === "unresolved"
  ) {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map(
        (legalAction) => legalAction.type,
      ),
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind each card-sourced run-window trigger to its exact CardSpec capability before a run plan may assess it.",
    });
  }
  const subtypeChangeAssessment = runnerEncounterSubtypeChangeAssessment(
    input,
    action,
  );
  if (subtypeChangeAssessment) return subtypeChangeAssessment;
  const postPassTrash = runnerPostPassTrashAction(input, candidate);
  if (postPassTrash) {
    const commitment = runOrigin?.postBreakTrashCommitment;
    const run = input.playerView.run;
    const target = input.playerView.servers
      .find((s) => s.id === run.attackedServerId)
      ?.ice.find(
        (ice) => ice.instanceId === postPassTrash.payload?.targetIceId,
      );
    const bound =
      !!commitment &&
      commitment.serverId === run.attackedServerId &&
      commitment.sourceCardInstanceId === postPassTrash.source &&
      commitment.targetIceInstanceId === target?.instanceId &&
      commitment.observedAtStateVersion <= input.playerView.stateVersion &&
      nonNegativeActionCreditCost(postPassTrash) <= commitment.trashCredits &&
      nonNegativeActionCreditCost(postPassTrash) <=
        input.playerView.own.credits &&
      input.playerView.timingPoint === "run.jack_out_window" &&
      run.phase === "movement" &&
      target?.known === true &&
      target.rezzed === true;
    return {
      admissible: bound,
      evidenceCodes: [
        bound
          ? "runner_post_break_trash_bound_preparation_completion"
          : "runner_post_break_trash_requires_current_target_and_funded_parent",
      ],
    };
  }
  const successfulRunBeforeAccessEffect =
    runnerSuccessfulRunBeforeAccessEffectAction(input, candidate);
  if (successfulRunBeforeAccessEffect) {
    return runnerSuccessfulRunBeforeAccessEffectAssessment(
      successfulRunBeforeAccessEffect,
    );
  }
  const counterAction = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  );
  if (counterAction?.payload?.strengthCounterTransfer === true)
    return strengthCounterTransferAssessment(input, counterAction);
  if (counterAction && currentPostPassCounterFacts(input, counterAction))
    return postPassCounterAssessment(
      input,
      counterAction,
      runOrigin,
      runRiskReassessment,
      (after) => runnerRunRiskContractReassessment(after, runOrigin),
    );
  const continuingDerez = runnerPostPassDerezContinuingAction(input, candidate);
  if (continuingDerez)
    return continuingPostPassDerezAssessment(
      input,
      continuingDerez,
      runOrigin,
      runRiskReassessment,
      (after) => runnerRunRiskContractReassessment(after, runOrigin),
    );
  const postPassDerezAndEndRun = runnerPostPassDerezAndEndRunAction(
    input,
    candidate,
  );
  const claimsPostPassDerezAndEndRun =
    (action.payload?.abilityId ?? action.payload?.runnerUtilityAbility) ===
    "derez_fully_broken_passed_ice_and_end_run";
  if (claimsPostPassDerezAndEndRun && !postPassDerezAndEndRun) {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map(
        (legalAction) => legalAction.type,
      ),
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the post-pass derez action to its exact CardSpec capability and both action-bound functional effects.",
    });
  }
  if (postPassDerezAndEndRun) {
    return runnerPostPassDerezAndEndRunAssessment(
      input,
      postPassDerezAndEndRun,
      runOrigin,
      runRiskReassessment,
    );
  }
  if (
    (action.type === "pump_breaker" || action.type === "break_subroutine") &&
    input.playerView.run.phase !== "encounter_ice"
  ) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_encounter_action_requires_encounter_phase",
        `runner_run_phase:${input.playerView.run.phase}`,
      ],
    };
  }
  const preparedProgramPayment = runOrigin?.runRiskContract
    ? preparedProgramEncounterPayment(input, action)
    : undefined;
  const currentReduction = currentRunnerEncounterIceStrengthFacts(
    input,
    action,
  );
  const currentReductionPayment =
    currentReduction && completeEncounterBreakerPayment(input, action);
  if (currentReduction && !currentReductionPayment)
    return {
      admissible: false,
      evidenceCodes: [
        "runner_current_ice_reduction_has_no_proven_payment_improvement",
      ],
    };
  const supportedRunAction =
    preparedProgramPayment !== undefined ||
    accessAction ||
    restrictedRunSequenceAction !== undefined ||
    candidate.semanticActionType === "run.continue" ||
    candidate.semanticActionType === "run.jack_out" ||
    candidate.semanticActionType === "breaker.boost_strength" ||
    candidate.semanticActionType === "breaker.break_subroutine" ||
    postPassDerezAndEndRun !== undefined ||
    currentReductionPayment !== undefined ||
    runnerRunRemainderStrengthBoostAction(input, candidate) !== undefined;
  if (!supportedRunAction) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_run_window_action_has_no_plan_local_assessment",
        `runner_run_window_semantic:${candidate.semanticActionType}`,
      ],
    };
  }
  const encounterExclusion = paidBreakPrecedesHarmlessResolution(input, action)
    ? {
        key: "paid_break_precedes_engine_certified_harmless_resolution",
        label:
          "Harmlose Subroutine vor der nächsten Zahlungsentscheidung auflösen",
        reason:
          "next_resolution_group_zero_damage_no_secondary_effect|later_break_requires_fresh_engine_payment_quote",
      }
    : action.type === "pump_breaker" || action.type === "break_subroutine"
      ? dependencies.runnerEncounterActionExclusion(
          input,
          action,
          runnerRunWindowEncounterRequiredHandFloor(runOrigin, input),
        )
      : undefined;
  const fullPathCommitmentPreserved = runnerFullPathCommitmentIsPreserved(
    input,
    runOrigin,
    runRiskReassessment,
  );
  const planStepExclusion = runnerRunWindowPlanStepExclusion(
    input,
    action,
    dependencies,
    runOrigin,
    preparedProgramPayment,
  );
  const encounterPayment = !planStepExclusion
    ? (preparedProgramPayment ??
      pureEndRunEncounterPayment(input, action) ??
      nextEncounterDamageMarkerPayment(input, action) ??
      (currentRunRemainingIce(input).some(
        (ice) => ice.runnerFutureEncounterAugmentation,
      )
        ? completeEncounterBreakerPayment(input, action)
        : undefined))
    : undefined;
  const optionalQuote =
    !planStepExclusion && !encounterExclusion && runOrigin?.runRiskContract
      ? optionalDamageBreakContinuationQuote(
          input,
          action,
          runnerRunWindowEncounterRequiredHandFloor(runOrigin, input),
        )
      : undefined;
  const optionalPayments = optionalQuote?.payments ?? [];
  const optionalPaidRisks = optionalPayments.map((payment) =>
    runnerRunRiskContractReassessment(input, runOrigin, payment),
  );
  const optionalReserveViolation =
    (optionalQuote !== undefined && optionalQuote.fundingGap > 0) ||
    (optionalPaidRisks.length > 0 &&
      optionalPaidRisks.every((risk) => risk?.decision === "prefer_jack_out"));
  const paidRunRisk =
    encounterPayment && runOrigin?.runRiskContract
      ? runnerRunRiskContractReassessment(input, runOrigin, encounterPayment)
      : undefined;
  // The root's current, fully paid run reserve owns continuation. A generic
  // turn reserve must not charge a second unrelated floor for the same run.
  const boundRunReservePreserved =
    encounterExclusion?.key === "encounter_reserve_would_break" &&
    paidRunRisk?.decision === "preserve_continuation";
  const terminalRandomBreakRescue =
    encounterExclusion?.key === "random_break_damage_self_damage_risk" &&
    boundTerminalRandomBreakRescueBreak(input, runOrigin, action);
  // The encounter projection prices individual roots. Only the run owner
  // has the funded objective for a combination of scoring sources.
  const paidScoringDenial =
    encounterExclusion?.key === "encounter_remote_single_target_value" &&
    runnerPreservesScoringDenial(input, runOrigin, paidRunRisk);
  const overriddenEncounterExclusion =
    encounterExclusion &&
    ((fullPathCommitmentPreserved &&
      runnerFullPathCommitmentCanOverrideEncounterExclusion(
        encounterExclusion,
      )) ||
      paidScoringDenial ||
      boundRunReservePreserved ||
      terminalRandomBreakRescue)
      ? encounterExclusion
      : undefined;
  const effectiveEncounterExclusion = overriddenEncounterExclusion
    ? undefined
    : encounterExclusion;
  const reserveExclusion =
    paidRunRisk?.decision === "prefer_jack_out"
      ? {
          key: "run_plan_encounter_payment_degrades_bound_reserve",
          label: "Encounter-Ausgabe lässt keinen fortsetzbaren Run übrig",
          reason: [
            `run_plan_encounter_payment:${encounterPayment!.cost}`,
            ...paidRunRisk.evidenceCodes,
          ].join("|"),
        }
      : optionalReserveViolation
        ? {
            key: "run_plan_optional_damage_payment_degrades_bound_reserve",
            label:
              "Optionale Schadensabwehr lässt Pflichtbreaks und Runreserve nicht gemeinsam zu",
            reason: [
              "optional_damage_and_current_mandatory_breaks_quoted",
              `run_plan_optional_current_encounter_funding_gap:${optionalQuote!.fundingGap}`,
              ...optionalPayments.map(
                (payment) =>
                  "run_plan_optional_and_mandatory_payment:" + payment.cost,
              ),
              ...optionalPaidRisks.flatMap((risk) => risk?.evidenceCodes ?? []),
            ].join("|"),
          }
        : undefined;
  const programPayment = !planStepExclusion
    ? programProtectionEncounterPayment(input, action)
    : undefined;
  const programPaymentRisk =
    programPayment && runOrigin?.runRiskContract
      ? runnerRunRiskContractReassessment(input, runOrigin, programPayment)
      : undefined;
  const preservingProgramBreakAvailable =
    programPaymentRisk?.decision === "prefer_jack_out" &&
    input.legalActions.some((alternative) => {
      const payment = completeEncounterBreakerPayment(input, alternative);
      if (
        !payment ||
        runnerRunWindowPlanStepExclusion(
          input,
          alternative,
          dependencies,
          runOrigin,
        )
      )
        return false;
      if (
        (alternative.type === "pump_breaker" ||
          alternative.type === "break_subroutine") &&
        dependencies.runnerEncounterActionExclusion(
          input,
          alternative,
          runnerRunWindowEncounterRequiredHandFloor(runOrigin, input),
        )
      )
        return false;
      return (
        runnerRunRiskContractReassessment(input, runOrigin, payment)
          ?.decision === "preserve_continuation"
      );
    });
  const programPaymentExclusion = preservingProgramBreakAvailable
    ? {
        key: "program_payment_degrades_reserve_with_preserving_complete_break",
        reason:
          "exact_current_program_break_preserves_bound_run_reserve|cash_program_payment_would_force_exit",
      }
    : undefined;
  const exclusion =
    effectiveEncounterExclusion ??
    planStepExclusion ??
    reserveExclusion ??
    programPaymentExclusion;
  const mitigation = !exclusion
    ? currentEncounterMitigationForAction(
        input,
        action,
        runnerRunWindowEncounterRequiredHandFloor(runOrigin, input),
      )
    : undefined;
  const programPreservation = programPreservationAssessment(input, action);
  if (programPreservation?.admissible === false) return programPreservation;
  const strengthPumpSavings = runnerRunStrengthCurrentPumpSavings(
    input,
    candidate,
  );
  const accessedDefinitionId = input.playerView.run.accessedCard?.definitionId;
  const exactParentTrashTarget =
    accessedDefinitionId !== undefined &&
    runOrigin?.accessCommitment?.knownTargetDefinitionIds.includes(
      accessedDefinitionId,
    ) === true;
  const accessTrashAction =
    action.type === "trash_accessed_card"
      ? action
      : input.legalActions.find(
          (candidateAction) => candidateAction.type === "trash_accessed_card",
        );
  const accessTrashImpact =
    (action.type === "trash_accessed_card" ||
      action.type === "decline_trash") &&
    accessTrashAction
      ? assessRunnerAccessTrashImpact({
          input,
          trashAction: accessTrashAction,
          economyReserve: economy.desiredCreditReserve,
          minimumCreditFloor: economy.minimumCreditFloor,
          parentReservedCredits: exactParentTrashTarget
            ? 0
            : reservedAccessTrashCredits(input, runOrigin?.accessCommitment),
        })
      : undefined;
  const fortTrashObjective = runOrigin?.accessCommitment?.fortIceTrashObjective;
  const activeFortTrash = input.playerView.run?.successfulRunFortIceTrashQuote;
  const boundFortTrash =
    fortTrashObjective !== undefined &&
    activeFortTrash !== undefined &&
    activeFortTrash.serverId === fortTrashObjective.serverId &&
    activeFortTrash.sourceCardInstanceId ===
      fortTrashObjective.sourceCardInstanceId &&
    activeFortTrash.tagsAdded === fortTrashObjective.tagsAdded &&
    activeFortTrash.stateVersion > fortTrashObjective.observedAtStateVersion;
  const endsRun =
    runnerRunExitAction(action) ||
    (action.type === "continue_run" &&
      action.payload?.encounterWillEndRun === true);
  const committedParentPayoff =
    !endsRun && (!fortTrashObjective || boundFortTrash)
      ? runnerRunOriginCommittedPayoff(runOrigin)
      : undefined;
  const currentEncounterPayment = !exclusion
    ? (encounterPayment ??
      programPayment ??
      completeEncounterBreakerPayment(input, action) ??
      completeCancellableEncounterPayment(input, action))
    : undefined;
  const currentPaidRisk =
    currentEncounterPayment && runOrigin?.runRiskContract
      ? runnerRunRiskContractReassessment(
          input,
          runOrigin,
          currentEncounterPayment,
        )
      : undefined;
  if (
    (action.type === "pump_breaker" || action.type === "break_subroutine") &&
    currentPaidRisk?.paymentLosesKnownTerminalPath
  )
    return { admissible: false, evidenceCodes: currentPaidRisk.evidenceCodes };
  // A cheap current encounter is not equivalent to keeping the rig usable
  // at an unresolved inner ICE. Compare only current, admitted complete
  // payments under this same root's reserve; never assume the hidden ICE type.
  if (
    currentEncounterPayment &&
    encounterPaymentLosesUnknownIceCoverage(input, currentEncounterPayment) &&
    input.legalActions.some((alternative) => {
      if (
        alternative.actionId === action.actionId ||
        runnerRunWindowPlanStepExclusion(
          input,
          alternative,
          dependencies,
          runOrigin,
        ) ||
        dependencies.runnerEncounterActionExclusion(
          input,
          alternative,
          runnerRunWindowEncounterRequiredHandFloor(runOrigin, input),
        )
      )
        return false;
      const payment = completeEncounterBreakerPayment(input, alternative);
      return (
        payment !== undefined &&
        !encounterPaymentLosesUnknownIceCoverage(input, payment) &&
        runnerRunRiskContractReassessment(input, runOrigin, payment)
          ?.decision === "preserve_continuation"
      );
    })
  )
    return {
      admissible: false,
      evidenceCodes: [
        "runner_preserve_breaker_coverage_before_unknown_inner_ice",
      ],
    };
  const currentEncounterEconomics =
    currentEncounterPayment &&
    (currentPaidRisk?.decision === "preserve_continuation" ||
      (programPayment && !preservingProgramBreakAvailable))
      ? currentRunRemainingIce(input).length > 0 &&
        currentRunRemainderSupportsExactEtrPricing(input)
        ? pureEndRunEncounterEconomics(input, currentEncounterPayment)
        : completeCurrentEncounterEconomics(input, currentEncounterPayment)
      : undefined;
  const pureEncounterEconomics = encounterPayment
    ? pureEndRunEncounterEconomics(input, encounterPayment)
    : undefined;
  const run = input.playerView.run;
  if (
    run.successfulRunSpendCreditsToDeny === true &&
    input.playerView.own.clicks === 0 &&
    run.followupRunOpportunity === undefined &&
    !run.pendingSequenceRunCount &&
    !run.unpreventableCoreDamageAtRunEnd &&
    !runOrigin?.postBreakTrashCommitment &&
    !runnerRigHasSuccessfulRunCreditReward(input) &&
    pureEncounterEconomics &&
    pureEncounterEconomics.cashCost > 0 &&
    canResolveFreeHardEndRun(input)
  ) {
    const maximumDenial = Math.min(
      input.playerView.opponent.credits,
      pureEncounterEconomics.liquidCreditsAfterPath,
    );
    if (pureEncounterEconomics.cashCost >= maximumDenial)
      return {
        admissible: false,
        evidenceCodes: [
          "runner_credit_denial_does_not_cover_remaining_break_cost",
          `runner_credit_denial_complete_cash_cost:${pureEncounterEconomics.cashCost}`,
          `runner_credit_denial_payoff_upper_bound:${maximumDenial}`,
        ],
      };
  }
  const encounterEconomics =
    pureEncounterEconomics ?? currentEncounterEconomics;
  if (
    preparedProgramPayment &&
    !exclusion &&
    (!pureEncounterEconomics ||
      paidRunRisk?.decision !== "preserve_continuation")
  )
    return {
      admissible: false,
      evidenceCodes: ["runner_prepared_program_requires_bound_payable_access"],
    };
  return exclusion
    ? {
        admissible: false,
        evidenceCodes: [
          `runner_run_window_action_excluded:${exclusion.key}`,
          ...exclusion.reason
            .split("|")
            .map((entry) => entry.trim())
            .filter(Boolean),
        ],
      }
    : {
        admissible: true,
        binding: "current_window",
        ...(encounterEconomics !== undefined
          ? { value: encounterEconomics.value }
          : strengthPumpSavings !== undefined
            ? { value: 350 + Math.min(80, strengthPumpSavings * 10) }
            : accessTrashImpact
              ? {
                  value:
                    action.type === "trash_accessed_card"
                      ? accessTrashImpact.margin
                      : -accessTrashImpact.margin,
                }
              : {}),
        evidenceCodes: [
          accessAction
            ? "runner_access_window_action_plan_admissible"
            : action.type === "pump_breaker" ||
                action.type === "break_subroutine"
              ? "runner_encounter_action_plan_admissible"
              : "runner_run_window_action_plan_admissible",
          `runner_run_window_action:${action.type}`,
          ...(preparedProgramPayment
            ? ["runner_prepared_program_complete_etr"]
            : []),
          ...(pureEncounterEconomics
            ? [
                `runner_pure_etr_complete_path_cost:${pureEncounterEconomics.totalCost}`,
                `runner_pure_etr_complete_path_cash_cost:${pureEncounterEconomics.cashCost}`,
                `runner_pure_etr_new_run_end_trash_sources:${pureEncounterEconomics.newRunEndTrashSourceCount}`,
              ]
            : []),
          ...(currentEncounterEconomics
            ? [
                `runner_current_encounter_complete_cost:${currentEncounterEconomics.totalCost}`,
                `runner_current_encounter_complete_cash_cost:${currentEncounterEconomics.cashCost}`,
                "runner_current_encounter_paid_root_reserve_preserved",
              ]
            : []),
          ...(strengthPumpSavings !== undefined
            ? [`runner_run_strength_current_pump_saving:${strengthPumpSavings}`]
            : []),
          ...(mitigation
            ? encounterMitigationEvidence(mitigation, mitigation.pumpCost)
            : []),
          ...(committedParentPayoff
            ? [`runner_run_parent_payoff_preserved:${committedParentPayoff}`]
            : []),
          ...(boundFortTrash && !endsRun
            ? ["runner_run_parent_effect_preserved:fort_ice_trash"]
            : []),
          ...(paidScoringDenial
            ? ["runner_paid_scoring_trash_reserve_preserved"]
            : []),
          ...(fullPathCommitmentPreserved && !endsRun
            ? ["runner_full_path_commitment_preserved"]
            : []),
          ...(terminalRandomBreakRescue
            ? ["runner_bound_terminal_random_break_last_chance"]
            : []),
          ...(overriddenEncounterExclusion
            ? [
                `${terminalRandomBreakRescue ? "runner_bound_terminal_random_break_rescue" : boundRunReservePreserved ? "runner_bound_paid_reserve" : "runner_full_path_commitment"}_overrode_encounter_exclusion:${overriddenEncounterExclusion.key}`,
                ...overriddenEncounterExclusion.reason
                  .split("|")
                  .map((entry) => entry.trim())
                  .filter(Boolean),
              ]
            : []),
          ...(accessTrashImpact?.evidenceCodes ?? []),
          ...(runOrigin?.informationBoundaryReassessment?.evidenceCodes ?? []),
        ],
      };
}

function runnerEncounterSubtypeChangeAssessment(
  input: AiDecisionInput,
  action: LegalAction,
): RunnerRunWindowActionAssessment | undefined {
  if (
    action.type !== "trigger_ability" ||
    action.payload?.runnerAbility !== "change_icebreaker_subtype"
  ) {
    return undefined;
  }
  const selectedSubtype = action.payload.selectedSubtype;
  const run = input.playerView.run;
  if (
    run?.phase !== "encounter_ice" ||
    input.playerView.timingPoint !== "run.encounter_ice"
  ) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_encounter_subtype_change_requires_exact_visible_encounter",
      ],
    };
  }
  if (typeof selectedSubtype !== "string" || selectedSubtype.length === 0) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_encounter_subtype_change_requires_exact_selected_subtype",
      ],
    };
  }
  const encounteredIce = currentEncounteredIceCard(input);
  if (
    !encounteredIce ||
    encounteredIce.known !== true ||
    encounteredIce.rezzed !== true ||
    !encounteredIce.effectiveRunQuote
  ) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_encounter_subtype_change_requires_engine_quoted_visible_ice",
      ],
    };
  }
  if (!encounteredIce.subtypes?.includes(selectedSubtype)) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_encounter_subtype_change_does_not_match_current_ice",
        `runner_encounter_selected_subtype:${selectedSubtype}`,
      ],
    };
  }
  const sourceCardId = action.payload.cardId;
  const rig = input.playerView.own.rig ?? [];
  if (typeof sourceCardId !== "string") {
    return {
      admissible: false,
      evidenceCodes: ["runner_encounter_subtype_change_source_card_missing"],
    };
  }
  const sourceCard = rig.find((card) => card.instanceId === sourceCardId);
  if (!sourceCard) {
    return {
      admissible: false,
      evidenceCodes: ["runner_encounter_subtype_change_source_not_in_own_rig"],
    };
  }
  const path = assessKnownRezzedIcePath(
    [encounteredIce],
    rig.map((card) =>
      card.instanceId === sourceCard.instanceId
        ? { ...card, selectedSubtype }
        : card,
    ),
    runnerRunWindowCreditBudget(input),
    [],
    input.playerView.opponent.credits,
    currentRunPathContext(input),
  );
  if (!path.canReachAccess || path.blocked) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_encounter_subtype_change_has_no_payable_break_continuation",
        `runner_encounter_selected_subtype:${selectedSubtype}`,
        ...(path.noAccessReason
          ? [`runner_encounter_subtype_path:${path.noAccessReason}`]
          : []),
      ],
    };
  }
  return {
    admissible: true,
    value: 500,
    binding: "current_window",
    evidenceCodes: [
      "runner_run_window_action_plan_admissible",
      "runner_encounter_subtype_change_enables_payable_break_continuation",
      `runner_encounter_selected_subtype:${selectedSubtype}`,
      ...(path.visibleBreakCost !== undefined
        ? [`runner_encounter_subtype_break_cost:${path.visibleBreakCost}`]
        : []),
    ],
  };
}

function runnerPostPassDerezAndEndRunAssessment(
  input: AiDecisionInput,
  action: LegalAction,
  runOrigin: RunnerRunOrigin | undefined,
  runRiskReassessment: RunnerRunRiskReassessmentSignal | undefined,
): RunnerRunWindowActionAssessment {
  const run = input.playerView.run;
  const targetIceId = action.payload?.targetIceId;
  const targetMatches =
    typeof targetIceId === "string"
      ? input.playerView.servers.flatMap((server) =>
          server.ice
            .filter((ice) => ice.instanceId === targetIceId)
            .map((ice) => ({ serverId: server.id, ice })),
        )
      : [];
  if (
    !run ||
    run.phase !== "movement" ||
    input.playerView.timingPoint !== "run.jack_out_window" ||
    targetMatches.length !== 1 ||
    targetMatches[0]!.serverId !== run.attackedServerId ||
    targetMatches[0]!.ice.rezzed !== true
  ) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_post_pass_derez_and_end_run_target_not_exactly_visible",
        `runner_post_pass_target:${typeof targetIceId === "string" ? targetIceId : "missing"}`,
      ],
    };
  }
  const committedPayoff = runOrigin?.accessCommitment?.payoff;
  if (
    visibleKnownAgendaOnServer(input, run.attackedServerId) ||
    committedPayoff === "agenda" ||
    committedPayoff === "score_threat"
  ) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_post_pass_derez_and_end_run_would_abandon_known_agenda",
        `runner_run_target:${run.attackedServerId}`,
      ],
    };
  }
  if (
    runnerRunOriginCommittedPayoff(runOrigin) === "access_bonus" &&
    runnerFullPathCommitmentIsPreserved(
      input,
      runOrigin,
      runRiskReassessment,
    ) &&
    !currentRunAbortAssessment(input, runOrigin, runRiskReassessment)
  ) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_post_pass_derez_would_abandon_preserved_access_bonus",
        `runner_run_target:${run.attackedServerId}`,
      ],
    };
  }
  const targetDefinition = targetMatches[0]!.ice.definitionId
    ? planningCardFactsByDefinitionId(targetMatches[0]!.ice.definitionId!)
    : undefined;
  const rezCost =
    targetDefinition?.type === "ice" &&
    Number.isFinite(targetDefinition.rezCost)
      ? Math.max(0, targetDefinition.rezCost ?? 0)
      : 0;
  const paidCredits = nonNegativeActionCreditCost(action);
  if (rezCost === 0) {
    return {
      admissible: false,
      evidenceCodes: [
        "runner_post_pass_derez_and_end_run_has_no_rez_denial_value",
        `runner_post_pass_target:${targetIceId}`,
        `runner_post_pass_target_rez_cost:${rezCost}`,
        `runner_run_target:${run.attackedServerId}`,
      ],
    };
  }
  return {
    admissible: true,
    value: 140 + Math.min(8, rezCost) * 40 - paidCredits * 60,
    binding: "current_window",
    evidenceCodes: [
      "runner_post_pass_derez_and_end_run_plan_admissible",
      `runner_post_pass_target:${targetIceId}`,
      `runner_post_pass_target_rez_cost:${rezCost}`,
      `runner_post_pass_paid_credits:${paidCredits}`,
      `runner_run_target:${run.attackedServerId}`,
    ],
  };
}

export function runnerExactRunWindowPhaseActionIds(
  input: AiDecisionInput,
  windowCandidates: readonly ActionSemanticCandidate[],
  actionsById: ReadonlyMap<string, LegalAction>,
  assessments: Readonly<Record<string, RunnerRunWindowActionAssessment>>,
  safetyRequiresJackOut: boolean,
  encounterRequiresTargetPreservingBreak: boolean,
): string[] {
  const run = input.playerView.run;
  if (!run) return [];
  const admissibleRunWindowCandidates = windowCandidates.filter(
    (candidate) => assessments[candidate.actionId]?.admissible === true,
  );
  if (
    run.phase === "approach_ice" &&
    input.legalActions.some(
      (action) => action.payload?.preEncounterInstallContinue === true,
    )
  )
    return admissibleRunWindowCandidates.map((candidate) => candidate.actionId);
  const fortToll = runnerFortPassTollWindow(input);
  if (fortToll) {
    const selected =
      safetyRequiresJackOut || !fortToll.pay ? fortToll.end : fortToll.pay;
    if (assessments[selected.actionId]?.admissible !== true) {
      throw new PlanResolutionFailure("no_current_route_head", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        unresolvedActionIds: [selected.actionId],
        owner: "plan_module",
        removalCondition:
          "Resolve the current fort-pass continuation or safety exit inside runner.convert_run_window.",
      });
    }
    return [selected.actionId];
  }
  if (safetyRequiresJackOut) {
    return admissibleRunWindowCandidates
      .filter((candidate) => candidate.actionType === "jack_out")
      .map((candidate) => candidate.actionId);
  }
  const viewingFinish = admissibleRunWindowCandidates.filter(
    (candidate) =>
      actionsById.get(candidate.actionId)?.payload
        ?.approachIceExposeViewDecision === "finish",
  );
  if (viewingFinish.length > 0)
    return viewingFinish.map((candidate) => candidate.actionId);
  const paymentSupport = admissibleRunWindowCandidates.filter(
    (candidate) =>
      runnerRunPaymentSupportAction(input, candidate, actionsById) !==
      undefined,
  );
  if (paymentSupport.length > 0)
    return paymentSupport.map((candidate) => candidate.actionId);
  const exactPayOrEndRunRouteActionIds =
    runnerExactPayOrEndRunAccessRouteActionIds(
      input,
      admissibleRunWindowCandidates,
    );
  if (exactPayOrEndRunRouteActionIds.length > 0) {
    return exactPayOrEndRunRouteActionIds;
  }
  if (run.phase === "encounter_ice") {
    const boundEncounterHeads = admissibleRunWindowCandidates.filter(
      (candidate) => {
        const action = actionsById.get(candidate.actionId);
        return (
          action &&
          (assessHiddenSubroutinePrevention(input, action)?.admissible ||
           assessResourceSacrificePass(input, action)?.admissible ||
            assessStrengthBoundBypass(input, action)?.admissible ||
            assessDrainingBreak(input, action)?.admissible ||
            assessStealthTrash(input, action)?.admissible)
        );
      },
    );
    if (boundEncounterHeads.length > 0) {
      const hasUncertainBoundHead = boundEncounterHeads.some((candidate) =>
        String(actionsById.get(candidate.actionId)?.payload?.runnerAbility ?? "")
          .startsWith("paid_strength_bound_die_"),
      );
      const visibleAgendaContest = hasUncertainBoundHead && input.playerView.servers
        .find((server) => server.id === run.attackedServerId)
        ?.root.some((card) => card.known && card.type === "agenda") === true;
      // A gamble never displaces the safe jack-out alternative. In a visible
      // agenda contest, do not rank certain failure as an access route.
      return admissibleRunWindowCandidates
        .filter(
          (candidate) =>
            boundEncounterHeads.includes(candidate) ||
            candidate.actionType === "pump_breaker" ||
            candidate.actionType === "break_subroutine" ||
            (candidate.actionType === "continue_run" &&
              (!visibleAgendaContest ||
                actionsById.get(candidate.actionId)?.payload?.encounterWillEndRun !== true)) ||
            (hasUncertainBoundHead && candidate.actionType === "jack_out"),
        )
        .map((candidate) => candidate.actionId);
    }
  }
  if (encounterRequiresTargetPreservingBreak) {
    // Keep paid preparation already assessed for this mandatory break.
    const directEncounterActionIds = admissibleRunWindowCandidates
      .filter(
        (candidate) =>
          candidate.actionType === "pump_breaker" ||
          candidate.actionType === "break_subroutine" ||
          (actionsById.get(candidate.actionId) !== undefined &&
            currentRunnerEncounterIceStrengthFacts(
              input,
              actionsById.get(candidate.actionId)!,
            ) !== undefined) ||
          actionsById.get(candidate.actionId)?.payload
            ?.delayedInstallCompletesPlainBreaker === true ||
          runnerRunRemainderStrengthBoostAction(
            input,
            candidate,
            actionsById,
          ) !== undefined,
      )
      .map((candidate) => candidate.actionId);
    if (directEncounterActionIds.length > 0) {
      return directEncounterActionIds;
    }
  }
  const accessStartAvailable =
    currentRedirectedAccessStart(input) !== undefined ||
    input.legalActions.some(
      (action) =>
        action.type === "continue_run" &&
        action.payload?.serverId === run.attackedServerId &&
        action.payload?.encounterContinue !== true,
    );
  if (accessStartAvailable) {
    const privateLookRoutes = admissibleRunWindowCandidates.filter(
      (candidate) =>
        runnerPrivateLookReplacement(input, candidate) !== undefined,
    );
    if (privateLookRoutes.length > 0)
      return privateLookRoutes.map((candidate) => candidate.actionId);
    const additionalAccessRoutes = admissibleRunWindowCandidates.filter(
      runnerCandidateHasVisibleAdditionalAccessEffect,
    );
    if (additionalAccessRoutes.length > 0) {
      return additionalAccessRoutes.map((candidate) => candidate.actionId);
    }
  }
  if (currentRunHasPendingAutoPassIce(input)) {
    return admissibleRunWindowCandidates
      .filter((candidate) => candidate.actionType === "continue_run")
      .map((candidate) => candidate.actionId);
  }
  if (run.phase === "movement" && run.position?.kind === "server") {
    const preparedTrash = admissibleRunWindowCandidates.filter(
      (candidate) =>
        runnerPostPassTrashAction(input, candidate, actionsById) !== undefined,
    );
    if (preparedTrash.length > 0)
      return preparedTrash.map((candidate) => candidate.actionId);
    return admissibleRunWindowCandidates
      .filter(
        (candidate) =>
          candidate.actionType === "continue_run" ||
          (() => {
            const action = actionsById.get(candidate.actionId);
            return (
              action && currentPostPassCounterFacts(input, action) !== undefined
            );
          })() ||
          runnerPostPassDerezContinuingAction(input, candidate, actionsById) !==
            undefined ||
          runnerPostPassDerezAndEndRunAction(input, candidate, actionsById) !==
            undefined,
      )
      .map((candidate) => candidate.actionId);
  }
  return [];
}

function runnerExactPayOrEndRunAccessRouteActionIds(
  input: AiDecisionInput,
  admissibleRunWindowCandidates: readonly ActionSemanticCandidate[],
): string[] {
  if (
    input.playerView.run?.phase !== "encounter_ice" ||
    input.playerView.timingPoint !== "run.encounter_ice"
  ) {
    return [];
  }
  const encounteredIce = currentEncounteredIceCard(input);
  const subroutines = encounteredIce?.effectiveRunQuote?.subroutines;
  if (!subroutines) return [];
  const admissibleActionIds = new Set(
    admissibleRunWindowCandidates.map((candidate) => candidate.actionId),
  );
  const paidContinuation = input.legalActions
    .filter(
      (action) =>
        action.type === "continue_run" &&
        action.payload?.encounterContinue === true &&
        action.payload?.encounterWillEndRun === false &&
        Number(action.payload?.payOrEndRunSubroutinePayment ?? 0) > 0 &&
        admissibleActionIds.has(action.actionId),
    )
    .map((action) => ({
      action,
      indexes: parseSubroutineIndexes(action.payOrEndRunSubroutineIndexes),
      unbrokenSubroutineCount: Number(
        action.payload?.unbrokenSubroutineCount ?? 0,
      ),
    }))
    .find(
      ({ indexes, unbrokenSubroutineCount }) =>
        indexes.size > 0 &&
        indexes.size === unbrokenSubroutineCount &&
        [...indexes].every(
          (index) =>
            subroutines[index]?.type === "end_the_run_unless_runner_pays",
        ),
    );
  if (!paidContinuation) return [];

  // A random attempt is not a guaranteed free break. Keep it available
  // when the admitted toll does not certify the full remaining path.
  const paid = pureEndRunEncounterPayment(input, paidContinuation.action);
  const guaranteed = paid && pureEndRunEncounterEconomics(input, paid);
  const completeAccessRoutes = input.legalActions.filter((action) => {
    if (!admissibleActionIds.has(action.actionId)) return false;
    if (action.actionId === paidContinuation.action.actionId) return true;
    if (
      guaranteed &&
      action.type === "break_subroutine" &&
      randomBreakOrDamageRiskProfileForDefinitionId(
        input.playerView.own.rig?.find(
          (card) => card.known && card.instanceId === action.source,
        )?.definitionId,
      )
    )
      return false;
    if (
      (action.type === "pump_breaker" || action.type === "break_subroutine") &&
      pureEndRunEncounterPayment(input, action) !== undefined
    )
      return true;
    if (action.type !== "break_subroutine") return false;
    const brokenIndexes = breakSubroutineIndexesForAction(action);
    return [...paidContinuation.indexes].every((index) =>
      brokenIndexes.has(index),
    );
  });
  // Phase admission must preserve the owner's complete payment comparison.
  // A first pump and one immediate payment are not equivalent total prices.
  return completeAccessRoutes.map((action) => action.actionId);
}

export function runnerBindExactRunWindowPhaseRoute(
  assessments: NonNullable<
    RunnerPlanDomain["runWindows"][number]["actionAssessments"]
  >,
  exactPhaseActionIds: readonly string[],
): NonNullable<RunnerPlanDomain["runWindows"][number]["actionAssessments"]> {
  if (exactPhaseActionIds.length === 0) return assessments;
  const exactRoute = new Set(exactPhaseActionIds);
  return Object.fromEntries(
    Object.entries(assessments).map(([actionId, assessment]) => {
      if (exactRoute.has(actionId) || assessment.admissible === false) {
        return [actionId, assessment];
      }
      return [
        actionId,
        {
          admissible: false,
          evidenceCodes: [
            "run_window_action_outside_exact_phase_route",
            ...assessment.evidenceCodes,
          ],
        },
      ];
    }),
  );
}

function completeInformationLockPumpCost(
  input: AiDecisionInput,
  action: LegalAction,
): number | undefined {
  if (action.payload?.runnerCostPenaltySupportContinuation === true)
    return undefined;
  const remaining = currentEncounterCompleteSubroutineIndexes(input);
  const quote = currentEncounteredIceCard(input)?.effectiveRunQuote;
  if (
    remaining?.size !== 1 ||
    !quote ||
    quote.conditionalEncounterEffects?.length
  )
    return undefined;
  const lock = quote.subroutines.find((_, index) => remaining.has(index));
  if (
    lock?.type !== "set_next_encounter_lock" ||
    lock.unbrokenRunEffect?.preventsFutureBreaking !== true ||
    lock.unbrokenRunEffect?.preventsJackOut !== true
  )
    return undefined;
  const canContinueWithoutPaying = input.legalActions.some(
    (candidate) =>
      candidate.type === "continue_run" &&
      candidate.payload?.encounterContinue === true &&
      candidate.payload.encounterWillEndRun === false &&
      candidate.payload.sourceDefinitionId === quote.iceDefinitionId &&
      candidate.payload.encounterFullBreakDamage === 0 &&
      !candidate.choiceRequirements?.length &&
      nonNegativeActionCreditCost(candidate) === 0,
  );
  if (!canContinueWithoutPaying) return undefined;
  // The first pump only has value if its complete, current-lock break route
  // fits the same budget. Persistent strength still uses whole-path pricing.
  const payment = completeEncounterBreakerPayment(input, action);
  return payment
    ? completeCurrentEncounterEconomics(input, payment)?.totalCost
    : undefined;
}

function cashOnlyExitDominatesPayment(
  input: AiDecisionInput,
  action: LegalAction,
  origin: RunnerRunOrigin | undefined,
): boolean {
  const payment = completeEncounterBreakerPayment(input, action);
  if (!payment) return true;
  if (
    runnerRunRiskContractReassessment(input, origin, payment)?.decision ===
      "prefer_jack_out" ||
    origin?.informationBoundaryReassessment?.knownPathReachable === false ||
    (origin?.purpose === "information" &&
      origin.encounterCreditSpendLimit !== undefined &&
      payment.cashCost > origin.encounterCreditSpendLimit)
  )
    return true;
  const remainder = currentRunRemainingIce(input);
  if (
    remainder.length === 0 ||
    !remainder.every((ice) => ice.known && ice.rezzed && ice.effectiveRunQuote)
  )
    return false;
  const server = input.playerView.servers.find(
    (s) => s.id === input.playerView.run?.attackedServerId,
  );
  return Boolean(
    server &&
    !assessKnownRezzedIcePath(
      remainder,
      payment.rig,
      payment.budget,
      visibleInstalledRoot(server),
      input.playerView.opponent.credits,
      currentRunPathContext(input),
    ).canReachAccess,
  );
}

function runnerRunWindowPlanStepExclusion(
  input: AiDecisionInput,
  action: AiDecisionInput["legalActions"][number],
  dependencies: RunWindowAssessmentServices,
  runOrigin: RunnerRunOrigin | undefined,
  preparedProgramPayment?: RunnerRunContinuationPayment,
): SemanticRuntimeExclusion | undefined {
  const run = input.playerView.run;
  if (!run) return undefined;
  if (returningBreakAgainstInactivePacket(input, action))
    return {
      key: "returning_break_against_inactive_packet",
      label:
        "Installierten Breaker bei wirkungslosen Runende-Bedingungen behalten",
      reason: "all_remaining_counter_end_run_conditions_unmet",
    };
  if (oneShotBreakWastesTerminalAccess(input, action))
    return {
      key: "one_shot_break_would_waste_terminal_access",
      label: "Einmaligen Bruch für den spielentscheidenden Zugriff erhalten",
      reason: "same_source_beats_end_the_run_on_bound_terminal_access",
    };

  if (
    action.type === "trash_accessed_card" &&
    action.source === run.accessedCard?.instanceId
  ) {
    const freeSteal = runnerFreeAgendaStealForCurrentAccess(input);
    if (freeSteal)
      return {
        key: "free_agenda_steal_dominates_current_trash",
        label: "Kostenloser Agendasteal erhält den eigenen Agendaertrag",
        reason: [
          `run_plan_free_steal_action:${freeSteal.actionId}`,
          `run_plan_accessed_agenda:${freeSteal.source}`,
          "run_plan_same_corp_agenda_removed_without_trash",
        ].join("|"),
      };
  }

  const currentMitigation = currentEncounterMitigationForAction(
    input,
    action,
    runnerRunWindowEncounterRequiredHandFloor(runOrigin, input),
  );
  const cashOnlyExitLoss =
    action.type === "pump_breaker" || action.type === "break_subroutine"
      ? currentCashOnlyRunEndLoss(input)
      : undefined;
  if (cashOnlyExitLoss !== undefined) {
    const cashCost = runnerEncounterPaymentForAction(input, action).cashCost;
    if (
      cashCost > 0 &&
      cashCost >= cashOnlyExitLoss &&
      cashOnlyExitDominatesPayment(input, action, runOrigin)
    ) {
      return {
        key: "run_end_cash_loss_cheaper_than_partial_payment",
        label: "Das Run-Ende kostet höchstens so viel wie der Break-Schritt",
        reason: "forced_end_run_cash_loss_without_funded_continuation",
      };
    }
  }
  const informationReassessment = runOrigin?.informationBoundaryReassessment;
  const spendsOnEncounter =
    action.type === "pump_breaker" ||
    action.type === "break_subroutine" ||
    preparedProgramPayment !== undefined;
  if (
    spendsOnEncounter &&
    informationReassessment?.decision === "retain_information" &&
    !runnerInformationProbeRequiresEncounterBreak(input, runOrigin) &&
    !runnerCurrentEncounterRequiresDamagePreservingBreak(input, runOrigin) &&
    !runnerCurrentEncounterRequiresProgramPreservingBreak(input) &&
    !currentMitigation?.supportsCurrentAction &&
    (!informationReassessment.knownPathReachable ||
      informationReassessment.fundingGap > 0 ||
      informationReassessment.unavoidableHazardCount > 0)
  ) {
    return {
      key: "run_plan_information_reassessment_not_convertible",
      label: "Die neu quotierte Informationsroute trägt keine Fortsetzung",
      reason: [
        "run_plan_step:information_probe_reassessment",
        `run_plan_target:${run.attackedServerId}`,
        `run_plan_known_path_reachable:${informationReassessment.knownPathReachable}`,
        `run_plan_known_path_cost:${informationReassessment.knownPathCost}`,
        `run_plan_funding_gap:${informationReassessment.fundingGap}`,
        `run_plan_unavoidable_hazards:${informationReassessment.unavoidableHazardCount}`,
      ].join("|"),
    };
  }

  if (
    spendsOnEncounter &&
    runOrigin?.purpose === "information" &&
    runOrigin.encounterCreditSpendLimit !== undefined &&
    !runnerCurrentEncounterRequiresDamagePreservingBreak(input, runOrigin) &&
    !runnerCurrentEncounterRequiresProgramPreservingBreak(input) &&
    !currentMitigation?.supportsCurrentAction
  ) {
    const actionCost = nonNegativeActionCreditCost(action);
    const completePayment =
      preparedProgramPayment?.cost ??
      (action.type === "pump_breaker" &&
      informationReassessment?.decision === "retain_information"
        ? completeInformationLockPumpCost(input, action)
        : undefined);
    if ((completePayment ?? actionCost) > runOrigin.encounterCreditSpendLimit) {
      return {
        key: "run_plan_information_budget_exceeded",
        label: "Informationsplan erlaubt diese Encounter-Ausgabe nicht",
        reason: [
          "run_plan_step:information_probe",
          `run_plan_target:${run.attackedServerId}`,
          `run_plan_encounter_spend_limit:${runOrigin.encounterCreditSpendLimit}`,
          `run_plan_action_credit_cost:${actionCost}`,
          ...(completePayment !== undefined
            ? [`run_plan_complete_encounter_payment:${completePayment}`]
            : []),
        ].join("|"),
      };
    }
  }

  if (
    spendsOnEncounter &&
    currentActiveRunHasKnownNoPayoff(input) &&
    !runnerCurrentEncounterRequiresDamagePreservingBreak(input, runOrigin) &&
    !runnerCurrentEncounterRequiresProgramPreservingBreak(input) &&
    !currentMitigation?.supportsCurrentAction &&
    !runnerRunOriginCommittedPayoff(runOrigin)
  ) {
    return {
      key: "run_plan_known_no_payoff",
      label: "Kein bekannter Zugriffsertrag",
      reason: [
        "run_plan_step:encounter_resource_spend",
        `run_plan_target:${run.attackedServerId}`,
        "run_plan_known_no_current_payoff:true",
      ].join("|"),
    };
  }

  // The exact redirect quote is compared across independently admitted
  // actions after this plan has enforced its current action and budget rules.
  if (run.phase === "encounter_ice" && run.classicDeflectionQuote)
    return undefined;

  if (
    action.type !== "continue_run" ||
    action.payload?.encounterContinue !== true ||
    !currentEncounterHasUnbrokenResolvableDeflector(input)
  ) {
    return undefined;
  }

  const affordableBreakerRoute = input.legalActions.some((candidate) => {
    if (
      candidate.type !== "pump_breaker" &&
      candidate.type !== "break_subroutine"
    ) {
      return false;
    }
    return (
      dependencies.runnerEncounterActionExclusion(
        input,
        candidate,
        runnerRunWindowEncounterRequiredHandFloor(runOrigin, input),
      ) === undefined &&
      runnerRunWindowPlanStepExclusion(
        input,
        candidate,
        dependencies,
        runOrigin,
      ) === undefined
    );
  });
  if (!affordableBreakerRoute) return undefined;
  return {
    key: "run_plan_target_preserving_break_available",
    label: "Aktuelles Run-Ziel kann erhalten werden",
    reason: [
      "run_plan_step:deflector_choice",
      `run_plan_target:${run.attackedServerId}`,
      "run_plan_unbroken_deflector:true",
      "run_plan_target_preserving_break_available:true",
    ].join("|"),
  };
}

export function runnerInformationProbeRequiresEncounterBreak(
  input: AiDecisionInput,
  runOrigin: RunnerRunOrigin | undefined,
): boolean {
  const reassessment = runOrigin?.informationBoundaryReassessment;
  if (
    reassessment?.decision !== "retain_information" ||
    reassessment.unknownIceCount <= 0 ||
    reassessment.fundingGap > 0 ||
    reassessment.unavoidableHazardCount > 0
  ) {
    return false;
  }
  const encounterWouldEndRun = input.legalActions.some(
    (action) =>
      action.type === "continue_run" &&
      action.payload?.encounterContinue === true &&
      action.payload?.encounterWillEndRun === true,
  );
  const encounterBreakAvailable = input.legalActions.some(
    (action) =>
      action.type === "pump_breaker" || action.type === "break_subroutine",
  );
  return encounterWouldEndRun && encounterBreakAvailable;
}

export function runnerCurrentEncounterRequiresProgramPreservingBreak(
  input: AiDecisionInput,
): boolean {
  if (
    input.playerView.run?.phase !== "encounter_ice" ||
    !input.playerView.own.rig?.some((card) => card.type === "program")
  ) {
    return false;
  }
  const subroutines =
    currentEncounteredIceCard(input)?.effectiveRunQuote?.subroutines;
  if (
    !subroutines?.some(
      (subroutine) => subroutine.type === "trash_installed_program",
    )
  ) {
    return false;
  }
  return input.legalActions.some((action) => {
    if (
      action.type !== "continue_run" ||
      action.payload?.encounterContinue !== true
    ) {
      return false;
    }
    const ids = action.encounterSubroutineIds;
    if (
      !Array.isArray(ids) ||
      new Set(ids).size !== ids.length ||
      ids.length !== action.payload.unbrokenSubroutineCount ||
      ids.some((id) => !subroutines.some((subroutine) => subroutine.id === id))
    ) {
      throw new PlanResolutionFailure("missing_action_semantics", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((candidate) => candidate.type),
        unresolvedActionIds: [action.actionId],
        owner: "rules_contract",
        removalCondition:
          "Program-preserving encounter admission requires the Engine's exact remaining subroutine IDs and count.",
      });
    }
    const remaining = new Set(ids);
    return (
      subroutines.some(
        (subroutine) =>
          remaining.has(subroutine.id) &&
          subroutine.type === "trash_installed_program",
      ) === true
    );
  });
}

export function runnerCurrentEncounterRequiresDamagePreservingBreak(
  input: AiDecisionInput,
  runOrigin: RunnerRunOrigin | undefined,
): boolean {
  return currentEncounterRequiresDamagePreservingBreak(
    input,
    // The bound information-run reserve remains an additional requirement.
    runnerRunWindowEncounterRequiredHandFloor(runOrigin, input) ??
      Math.max(
        runnerConfirmedDamageRequiredHandFloor(input),
        runOrigin?.purpose === "information"
          ? (runOrigin.runRiskContract?.reserveQuote.requiredHandBuffer ?? 0)
          : 0,
      ),
  );
}

function runnerRunOriginCommittedPayoff(
  runOrigin: RunnerRunOrigin | undefined,
): RunnerRunAccessCommitmentSignal["payoff"] | undefined {
  const commitment = runOrigin?.accessCommitment;
  if (!commitment || commitment.intendedAction === "decline") return undefined;
  const committed =
    commitment.payoff === "agenda" ||
    commitment.payoff === "score_threat" ||
    commitment.payoff === "trash_affordable" ||
    commitment.payoff === "access_bonus";
  return committed ? commitment.payoff : undefined;
}

function runnerFullPathCommitmentIsPreserved(
  input: AiDecisionInput,
  runOrigin: RunnerRunOrigin | undefined,
  reassessment: RunnerRunRiskReassessmentSignal | undefined,
): boolean {
  const run = input.playerView.run;
  const contract = runOrigin?.runRiskContract;
  return (
    run !== undefined &&
    contract !== undefined &&
    contract.serverId === run.attackedServerId &&
    contract.runCommitment === "full_path" &&
    contract.reserveQuote.unknownIceCount === 0 &&
    reassessment?.decision === "preserve_continuation" &&
    reassessment.currentReserveQuote?.unknownIceCount === 0
  );
}

function runnerPreservesScoringDenial(
  input: AiDecisionInput,
  origin: RunnerRunOrigin | undefined,
  paid: RunnerRunRiskReassessmentSignal | undefined,
): boolean {
  const objective = origin?.accessCommitment;
  const reserve = paid?.currentReserveQuote;
  const run = input.playerView.run;
  if (
    !run ||
    !paid ||
    !runnerFullPathCommitmentIsPreserved(input, origin, paid) ||
    objective?.intendedAction !== "trash" ||
    objective.payoff !== "trash_affordable" ||
    reserve?.status !== "satisfied" ||
    !reserve.scoringRemoteTrashCredits ||
    (run.accessServerOverride ?? run.attackedServerId) !== paid.serverId
  )
    return false;
  const server = input.playerView.servers.find((s) => s.id === paid.serverId);
  return !!server?.root.some(
    (card) =>
      card.known &&
      !card.maintenance &&
      card.definitionId !== undefined &&
      objective.knownTargetDefinitionIds.includes(card.definitionId) &&
      planningCardByDefinitionId(card.definitionId)?.engine.normalAdvanceReward,
  );
}

function runnerFullPathCommitmentCanOverrideEncounterExclusion(
  exclusion: SemanticRuntimeExclusion,
): boolean {
  return (
    exclusion.key === "encounter_remote_payoff_reserve_would_break" ||
    exclusion.key === "encounter_reserve_would_break"
  );
}

export function runnerFullPathCommitmentRequiresEncounterBreak(
  input: AiDecisionInput,
  assessments: Readonly<Record<string, { admissible: boolean }>>,
  runOrigin: RunnerRunOrigin | undefined,
  reassessment: RunnerRunRiskReassessmentSignal | undefined,
): boolean {
  if (!runnerFullPathCommitmentIsPreserved(input, runOrigin, reassessment)) {
    return false;
  }
  const encounterWouldEndRun = input.legalActions.some(
    (action) =>
      action.type === "continue_run" &&
      action.payload?.encounterContinue === true &&
      action.payload?.encounterWillEndRun === true,
  );
  if (!encounterWouldEndRun) return false;
  return input.legalActions.some(
    (action) =>
      (action.type === "pump_breaker" || action.type === "break_subroutine") &&
      assessments[action.actionId]?.admissible === true,
  );
}

export function currentEncounterHasUnbrokenResolvableDeflector(
  input: AiDecisionInput,
): boolean {
  const quote = currentEncounteredIceCard(input)?.effectiveRunQuote;
  if (!quote) return false;
  const continueAction = input.legalActions.find(
    (action) =>
      action.type === "continue_run" &&
      action.payload?.encounterContinue === true,
  );
  const unbrokenSubroutineCount = Number(
    continueAction?.payload?.unbrokenSubroutineCount ?? 0,
  );
  if (unbrokenSubroutineCount !== quote.subroutines.length) return false;
  const deflectorContext = {
    visibleRemoteServerCount: input.playerView.servers.filter((server) =>
      isRemoteServerId(server.id),
    ).length,
    visibleCorpCredits:
      input.playerView.opponent.credits -
      (input.playerView.opponent.installRezOnlyCredits ?? 0),
  };
  return quote.subroutines.some(
    (subroutine) =>
      visibleDeflectorSubroutineCanResolve(subroutine, deflectorContext) ||
      visibleCorpPaidRunSubroutineCanResolve(
        subroutine,
        deflectorContext.visibleCorpCredits,
      ),
  );
}

function currentActiveRunHasKnownNoPayoff(input: AiDecisionInput): boolean {
  const serverId = input.playerView.run?.attackedServerId;
  if (!isRemoteServerId(serverId)) return false;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  return (
    server?.root.length === 0 ||
    runnerRemoteHasKnownNoCurrentPayoff(input, serverId)
  );
}
