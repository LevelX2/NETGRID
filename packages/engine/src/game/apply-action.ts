import { corpArchivesRecoveryBindingError } from "./hidden-zone/corp-archives-recovery-origin";
import { temporaryProgramInstallBindingError } from "./hidden-zone/temporary-program-install-origin";
import { recordRestrictedInstallPaidOption } from "../mechanics/restricted-install-paid-window";
import { directStackInstallBindingError } from "./hidden-zone/direct-stack-install-chronicle";
import { revealedStackInstallBindingError } from "./hidden-zone/revealed-stack-install-chronicle";
import { createChronicleOutputContext, type ChronicleOutputContext } from "../mechanics/chronicle-output-context";
import { publicityBindingError, publicityProgress } from "../mechanics/runner-bad-publicity";
import { departureBindingError, departureProgress } from "./install/runner-sale";
import { damageExecutionBindingError } from "./damage/damage-execution-binding";
import { concealedReferenceProjection } from "./view/concealed-references";
import { settleRunEndBonusDecision } from "./run/bonus-run-decision";
import { settleActingSide } from "../mechanics/acting-side";
import { bindChoiceSource, readChoiceBindings } from "@netgrid/shared";
import {
  beginTrashedProgramReserveJournal,
  endTrashedProgramReserveJournal,
  openTrashedProgramReserveChoice,
} from "./install/trashed-program-reserve";
import { resumeRunnerDeckHostSwitchChoice } from "./install/runner-deck-host-switch";
import { advanceRunnerBadPublicityResponse } from "./choices/runner-bad-publicity-prevention";
import { appendResourceControlDrawReceipts } from "./corp/resource-control-draw";
import {
  capturePotentialMurphyProgramPayment,
  recordCompletedMurphyProgramPayment,
  resumePaidMurphyProgramChecks,
} from "../mechanics/murphy-program-markers";
import { resumeCorpProgramInstallMarker } from "./install/corp-program-install-marker";
import { resumeCorpHqInstallSequence } from "./install/corp-hq-install-sequence";
import { openNextDamageControlReaction } from "./corp/damage-control-reactions";
import { advanceCorpRootDepartures } from "./install/corp-root-departure";
import {
  beginRunnerDepartureJournal,
  endRunnerDepartureJournal,
} from "./install/runner-departure-journal";
import { resumeRunnerOwnDepartureDamage } from "./install/runner-own-departure-damage";
import { appendRunnerOwnDepartureDamageReceipts } from "./damage/runner-own-departure-damage-receipts";
import { resolveRunnerDepartureReactions } from "./install/runner-departure-reactions";
import { resumeHackCounterDecayAfterRun } from "./run/hack-counter-run-end";
import { resumeCorpMaintenanceRewards } from "./turn/corp-maintenance-rewards";
import {
  configureActionQuoteProjector,
  withDamageCaptureForQuote,
  withActionQuoteTransition,
} from "./action-quote-projection";
import { withDeferredTagDamageQuote } from "./damage/tag-damage-reactions";
import { resumeRunnerDrawInstall } from "./install/runner-draw-install";
import { invalidateEngineFactFrame } from "./engine-fact-frame";
import { archivesRootRezOriginMatches } from "./install/corp-archives-root-install";
import { iceRedistributionRezOriginMatches } from "./play/corp-ice-redistribution";
import { finishPreEncounterInstallation } from "./run/pre-encounter-install-window";
import { appendDeferredDamageReceipts } from "./damage/turn-end-deferred-damage";
import type {
  ApplyActionOptions,
  EngineError,
  EngineResult,
  GameState,
  LegalAction,
  MatchActionSubmission,
  PlayerAction,
} from "@netgrid/shared";
import {
  MissingChoiceResolverError,
  selectedChoiceIds,
  validateChoiceAction,
} from "./choices/choice-validation";
import { buildEvent } from "./events/build-event";
import { findCurrentLegalAction } from "./legal-actions";
import { cloneGameStateForAction } from "./apply-action-state";
import {
  settlePublicInstallations,
  withPublicInstallations,
} from "./state/public-installation";
import { hashState } from "./hash";
import { bindMatchActionOffer } from "./player-offer";
import { toPublicEvent } from "./view/public-event-view";
import { checkWinConditions } from "./win-conditions";

import { cleanupUninstalledMaintenance } from "./state/maintenance-state";
import { trashEmptyRunnerCreditSources } from "./payment/runner-hosted-credit-lifecycle";
import { resolveMaintenanceEntryCreditRewards } from "./economy/maintenance-entry-credit-rewards";
import {
  resolveRunEndCreditRewards,
  runEndCreditProgress,
  runEndCreditBindingError,
} from "./economy/run-end-credit-rewards";
import { resumeNormalMaintenanceRewards } from "./turn/normal-maintenance-rewards";
import { resumeNormalMaintenanceFollowup } from "./turn/normal-maintenance-followup";
import { reportFirstDamageOffer, resumeFirstDamageRewards } from "./damage/first-damage-rewards";
import { resumeNormalAdvanceRewards } from "./turn/normal-advance-rewards";
import { refreshPrintedSubroutinePaymentChoice } from "./run/printed-subroutine-modes";
import { configureCorpRepairOperationQuoteExecutor } from "./corp-repair-operation-quote-projection";

export type ApplyActionCoreHost = {
  actions: {
    performAction: (
      state: GameState,
      legalAction: LegalAction,
      playerAction: PlayerAction,
      output: ChronicleOutputContext,
    ) => void;
    afterPerformAction?: (state: GameState, legalAction: LegalAction, output: ChronicleOutputContext) => void;
    afterRunEndCheckpoints?: (
      state: GameState,
      legalAction: LegalAction,
      output: ChronicleOutputContext,
    ) => boolean;
    resolveDeparturePayment?: import("./install/runner-departure-order").ResolveDeparturePayment;
    afterRunnerDepartureReactions?: (
      state: GameState,
      legalAction: LegalAction,
      output: ChronicleOutputContext,
    ) => void;
    quoteRunnerInstallPoolCost?: (
      state: GameState,
      action: LegalAction,
    ) => number;
  };
};

let defaultApplyActionCoreHost: ApplyActionCoreHost | undefined;

export function configureApplyActionCoreHost(
  host: ApplyActionCoreHost | undefined,
): ApplyActionCoreHost | undefined {
  const previous = defaultApplyActionCoreHost;
  defaultApplyActionCoreHost = host;
  invalidateEngineFactFrame();
  configureCorpRepairOperationQuoteExecutor(host
    ? (state, action, playerAction) => host.actions.performAction(
        state, action, playerAction, createChronicleOutputContext(state),
      )
    : undefined);
  configureActionQuoteProjector(
    host
      ? (state, action, choices, options) => {
          const submission: PlayerAction = {
            matchId: state.matchId,
            side: action.side,
            actionId: action.actionId,
            clientKnownStateVersion: state.stateVersion,
            ...(choices ? { selectedChoices: choices } : {}),
          };
          const scopeError = validateActionScope(state, submission);
          if (scopeError && !scopeError.ok)
            throw Error(`action_quote_scope_invalid:${scopeError.error.code}`);
          const choiceError = validateChoiceAction(
            state.pendingChoice,
            action,
            submission,
          );
          if (choiceError)
            throw Error(`action_quote_choice_invalid:${choiceError}`);
          const next = options?.mutateOwnedProjection
            ? state
            : cloneGameStateForAction(state);
          const projectedAction = structuredClone(action);
          const transition = () =>
            performLegalActionTransition(
              host,
              next,
              projectedAction,
              confirmedPlayerAction(submission),
              true,
            );
          const project = () =>
            options?.deferTagDamage
              ? withDeferredTagDamageQuote(next, transition)
              : transition();
          withActionQuoteTransition(next, () => {
            if (options?.captureDamage)
              withDamageCaptureForQuote(next, options.captureDamage, project);
            else project();
          });
          return { state: next, action: projectedAction };
        }
      : undefined,
  );
  return previous;
}

export function applyAction(
  state: GameState,
  playerAction: PlayerAction,
  options: ApplyActionOptions = {},
): EngineResult {
  if (!defaultApplyActionCoreHost)
    throw new Error("ApplyActionCore-Host ist nicht initialisiert.");
  return buildApplyAction(
    defaultApplyActionCoreHost,
    state,
    playerAction,
    options,
  );
}

export function buildApplyAction(
  host: ApplyActionCoreHost,
  state: GameState,
  playerAction: PlayerAction,
  options: ApplyActionOptions = {},
): EngineResult {
  const scopeError = validateActionScope(state, playerAction);
  if (scopeError) return scopeError;
  const recoveryError=corpArchivesRecoveryBindingError(state);
  if(recoveryError)return fail(state,"ERR_INVALID_TARGET",recoveryError);
  const temporaryError=temporaryProgramInstallBindingError(state);
  if(temporaryError)return fail(state,"ERR_INVALID_TARGET",temporaryError);
  const directStackError=directStackInstallBindingError(state);
  if(directStackError)return fail(state,"ERR_INVALID_TARGET",directStackError);
  const revealedStackError = revealedStackInstallBindingError(state);
  if (revealedStackError) return fail(state, "ERR_INVALID_TARGET", revealedStackError);

  const legalAction = findCurrentLegalAction(
    state,
    playerAction.side,
    playerAction.actionId,
  );
  if (!legalAction) {
    return fail(
      state,
      playerAction.side === state.activeSide
        ? "ERR_UNKNOWN_ACTION"
        : "ERR_WRONG_SIDE",
      "Diese Aktion ist im aktuellen Fenster nicht legal.",
    );
  }
  const selection = playerAction.selectedChoices;
  const choice = state.pendingChoice;
  if (
    legalAction.type === "resolve_choice" &&
    choice &&
    selection &&
    (selection.choiceId !== choice.choiceId ||
      selectedChoiceIds(selection).some(
        (id) => !choice.options.some((o) => o.id === id),
      ))
  ) {
    // Web offers already bind by ordinal. AI choices use the current view's
    // references. Bind only the exact offered answer, then validate as usual.
    const project = concealedReferenceProjection(state, playerAction.side);
    if (selection.choiceId === project(choice.choiceId)) {
      const byId = new Map(choice.options.map((o) => [project(o.id), o.id]));
      if (byId.size !== choice.options.length)
        return fail(
          state,
          "ERR_INVALID_CHOICE",
          "Die Auswahl ist nicht eindeutig.",
        );
      const bound = { ...selection };
      for (const key of [
        "selectedOptionIds",
        "optionIds",
        "options",
        "selectedOptions",
      ] as const) {
        const ids = selection[key];
        if (!Array.isArray(ids)) continue;
        if (ids.some((id) => !byId.has(id)))
          return fail(
            state,
            "ERR_INVALID_CHOICE",
            "Diese Auswahl ist nicht legal.",
          );
        bound[key] = ids.map((id) => byId.get(id)!);
      }
      playerAction = {
        ...playerAction,
        selectedChoices: { ...bound, choiceId: choice.choiceId },
      };
    }
  }
  return applyLegalAction(host, state, legalAction, playerAction, options);
}

export function applyMatchActionOffer(
  state: GameState,
  input: MatchActionSubmission,
  options: ApplyActionOptions = {},
): EngineResult {
  if (!defaultApplyActionCoreHost)
    throw new Error("ApplyActionCore-Host ist nicht initialisiert.");
  const scopeError = validateActionScope(state, input);
  if (scopeError) return scopeError;
  const recoveryError=corpArchivesRecoveryBindingError(state);
  if(recoveryError)return fail(state,"ERR_INVALID_TARGET",recoveryError);
  const temporaryError=temporaryProgramInstallBindingError(state);
  if(temporaryError)return fail(state,"ERR_INVALID_TARGET",temporaryError);
  const directStackError=directStackInstallBindingError(state);
  if(directStackError)return fail(state,"ERR_INVALID_TARGET",directStackError);
  const revealedStackError = revealedStackInstallBindingError(state);
  if (revealedStackError) return fail(state, "ERR_INVALID_TARGET", revealedStackError);

  const bound = bindMatchActionOffer(state, input);
  if ("errorCode" in bound)
    return fail(state, bound.errorCode, "Diese Aktion ist nicht legal.");

  return applyLegalAction(
    defaultApplyActionCoreHost,
    state,
    bound.legalAction,
    bound.action,
    options,
  );
}

function validateActionScope(
  state: GameState,
  action: Pick<PlayerAction, "matchId" | "clientKnownStateVersion" | "side">,
): EngineResult | undefined {
  if (action.matchId !== state.matchId)
    return fail(
      state,
      "ERR_INVALID_TARGET",
      "Diese Aktion gehört nicht zu diesem Spiel.",
    );
  if (action.clientKnownStateVersion !== state.stateVersion)
    return fail(
      state,
      "ERR_STALE_STATE",
      "Der Spielzustand ist veraltet. Bitte aktualisiere die Ansicht.",
    );
  if (action.side !== "corp" && action.side !== "runner")
    return fail(state, "ERR_WRONG_SIDE", "Die Spielerseite ist ungültig.");
}

function performLegalActionTransition(
  host: ApplyActionCoreHost,
  next: GameState,
  legalAction: LegalAction,
  playerAction: PlayerAction,
  quoteOnly = false,
): ChronicleOutputContext {
  const before = next.stateVersion;
  const output = createChronicleOutputContext(next);
  // Counterfactual rule projections do not simulate a human's pacing policy.
  if (quoteOnly) delete next.reinforcedWindowHold;
  beginRunnerDepartureJournal(next);
  if (!quoteOnly) beginTrashedProgramReserveJournal(next);
  try {
    recordRestrictedInstallPaidOption(next,legalAction);
    // A missing choice must not turn a suspended return into a main action.
    if (legalAction.type !== "resolve_choice" &&
        (next.run?.startDamage || next.pendingFirstDamageRewards || next.pendingTagDamageReactions || next.executionStack)) {
      const error = damageExecutionBindingError(next);
      if (error) throw Error(error);
    }
    if (legalAction.type === "set_hosted_credit_reservation") {
      host.actions.performAction(next, legalAction, playerAction, output);
    } else {
      if (legalAction.side === "runner" && next.run?.phase === "encounter_ice")
        delete next.run.encounterStartSources;
      const murphyPayment = capturePotentialMurphyProgramPayment(
        next,
        legalAction,
      );
      host.actions.performAction(next, legalAction, playerAction, output);
      recordCompletedMurphyProgramPayment(next, legalAction, murphyPayment);
      const resumedChoice = resolveMaintenanceEntryCreditRewards(
        next,
        legalAction,
      );
      if (resumedChoice?.source === "printed_subroutine.payment")
        refreshPrintedSubroutinePaymentChoice(next);
      // A paid Prep must wait for the actual award (or prevention) before
      // its next effect. Rez alone does not consume an attempted point.
      if (next.pendingRunnerOnPlay && next.runnerBadPublicityAttempts)
        advanceRunnerBadPublicityResponse(next, legalAction);
      host.actions.afterPerformAction?.(next, legalAction, output);
      // Resumed ordered effects can start another draw in the post-action hook.
      if (next.runnerDrawSequence?.originActionId.length === 0) {
        next.runnerDrawSequence.originActionId = legalAction.actionId;
      }
      trashEmptyRunnerCreditSources(next, legalAction);
      resumeFirstDamageRewards(next, legalAction);
      resumeCorpMaintenanceRewards(next);
      resumeNormalMaintenanceRewards(next, legalAction);
      resumeNormalAdvanceRewards(next, legalAction);
      resolveRunnerDepartureReactions(next, legalAction);
      resumeRunnerOwnDepartureDamage(next, legalAction, host.actions.resolveDeparturePayment);
      resumeRunnerDrawInstall(
        next,
        legalAction,
        host.actions.quoteRunnerInstallPoolCost,
      );
      cleanupUninstalledMaintenance(next);
      finishPreEncounterInstallation(next);
      resolveRunEndCreditRewards(next, legalAction);
      if (!quoteOnly) resumePaidMurphyProgramChecks(next, legalAction);
      resolveRunnerDepartureReactions(next, legalAction);
      resumeRunnerOwnDepartureDamage(next, legalAction, host.actions.resolveDeparturePayment);
      host.actions.afterRunnerDepartureReactions?.(next, legalAction, output);
      resumeRunnerDeckHostSwitchChoice(next, legalAction);
      appendResourceControlDrawReceipts(next, legalAction);
    }
  } finally {
    endRunnerDepartureJournal(next);
    endTrashedProgramReserveJournal(next);
  }
  advanceRunnerBadPublicityResponse(next, legalAction);
  checkWinConditions(next, legalAction);
  if (next.winner) {
    delete next.pendingRunnerOwnDepartureDamage;
    delete next.pendingRunnerSale;
    delete next.pendingResourceSacrificeRun;
    delete next.pendingRunnerDeparturePayments;
  }
  resumeHackCounterDecayAfterRun(next, legalAction);
  advanceCorpRootDepartures(next, legalAction);
  openNextDamageControlReaction(next);
  resumeCorpHqInstallSequence(next);
  resumeCorpProgramInstallMarker(next, legalAction);
  // A completed trash at run end belongs to this turn, before a rule
  // automatically ends the turn. Opening the bound response pauses that
  // existing close in the same way as other pending choices.
  if (!quoteOnly) openTrashedProgramReserveChoice(next, legalAction);
  if (
    next.runnerTurnFlags?.runnerEndRunPair &&
    host.actions.afterRunEndCheckpoints
  ) {
    // An automatic turn close can itself return cards and open end-of-turn
    // reactions. Give the continuation the same departure tracking as an
    // explicit End Turn, separate from the finished run's journal.
    beginRunnerDepartureJournal(next);
    if (!quoteOnly) beginTrashedProgramReserveJournal(next);
    let ended = false;
    try {
      ended = host.actions.afterRunEndCheckpoints(next, legalAction, output);
      if (ended) {
        trashEmptyRunnerCreditSources(next, legalAction);
        resumeFirstDamageRewards(next, legalAction);
        resolveRunnerDepartureReactions(next, legalAction);
        resumeRunnerOwnDepartureDamage(next, legalAction, host.actions.resolveDeparturePayment);
        host.actions.afterRunnerDepartureReactions?.(next, legalAction, output);
        cleanupUninstalledMaintenance(next);
        appendResourceControlDrawReceipts(next, legalAction);
      }
    } finally {
      endRunnerDepartureJournal(next);
      endTrashedProgramReserveJournal(next);
    }
    if (ended) {
      advanceRunnerBadPublicityResponse(next, legalAction);
      checkWinConditions(next, legalAction);
      if (next.winner) {
        delete next.pendingRunnerOwnDepartureDamage;
        delete next.pendingRunnerSale;
        delete next.pendingResourceSacrificeRun;
        delete next.pendingRunnerDeparturePayments;
      }
      advanceCorpRootDepartures(next, legalAction);
      openNextDamageControlReaction(next);
    }
  }

  if (!quoteOnly) openTrashedProgramReserveChoice(next, legalAction);
  // A paid wear choice can cause mandatory installed-card departures. Let
  // their ordinary journal, prevention and damage continuations finish before
  // presenting another optional maintenance choice.
  resumeNormalMaintenanceFollowup(next, legalAction);
  settleActingSide(next);
  settlePublicInstallations(next);
  reportFirstDamageOffer(next, legalAction);
  next.stateVersion = before + 1;
  if (next.runnerTurnFlags?.runEndBonusRun) settleRunEndBonusDecision(next);
  const choiceOrigin = next.choiceContinuationOriginAction ?? legalAction;
  delete next.choiceContinuationOriginAction;
  if (next.pendingChoice) {
    next.pendingChoice.stateVersion = next.stateVersion;
    const continuation = choiceContinuation(
      next.pendingChoice,
      choiceOrigin,
      next,
    );
    if (continuation) next.pendingChoice.continuation = continuation;
    else delete next.pendingChoice.continuation;
  }
  return output;
}

/** Keep the accepted selection, the replay command and the actor's receipt
 * independent of mutable input. Called only after offer and choice binding. */
function confirmedPlayerAction(input: PlayerAction): PlayerAction {
  const command: PlayerAction = {
    matchId: input.matchId,
    side: input.side,
    actionId: input.actionId,
    clientKnownStateVersion: input.clientKnownStateVersion,
  };
  if (input.idempotencyKey !== undefined)
    command.idempotencyKey = input.idempotencyKey;
  if (input.selectedTargets)
    command.selectedTargets = { serverId: input.selectedTargets.serverId! };
  const selection = input.selectedChoices;
  if (selection) {
    const amounts = selection.selectedOptionAmounts;
    command.selectedChoices = {
      choiceId: selection.choiceId,
      selectedOptionIds: selectedChoiceIds(selection),
      ...(Array.isArray(amounts) ? { selectedOptionAmounts: [...amounts] } : {}),
    };
  }
  return command;
}

function applyLegalAction(
  host: ApplyActionCoreHost,
  state: GameState,
  legalAction: LegalAction,
  playerAction: PlayerAction,
  options: ApplyActionOptions,
): EngineResult {
  // Targets are already bound by the offer. A run can also carry its
  // explicit server witness. It must identify that same public fort.
  const targets = playerAction.selectedTargets;
  if (
    targets !== undefined &&
    (legalAction.type !== "start_run" ||
      !targets ||
      typeof targets !== "object" ||
      Array.isArray(targets) ||
      Object.keys(targets).length !== 1 ||
      !Object.hasOwn(targets, "serverId") ||
      typeof targets.serverId !== "string" ||
      targets.serverId !== legalAction.payload?.serverId)
  )
    return fail(state, "ERR_INVALID_TARGET", "Das Ziel gehört nicht zum Angebot.");
  const choiceError = validateChoiceAction(
    state.pendingChoice,
    legalAction,
    playerAction,
  );
  if (choiceError) return fail(state, "ERR_INVALID_CHOICE", choiceError);

  const publicityError = publicityBindingError(state);
  if (publicityError) return fail(state, "ERR_INVALID_TARGET", publicityError);
  const departureError = departureBindingError(state);
  if (departureError) return fail(state, "ERR_INVALID_TARGET", departureError);
  const creditError = runEndCreditBindingError(state);
  if (creditError) return fail(state, "ERR_INVALID_TARGET", creditError);
  playerAction = confirmedPlayerAction(playerAction);
  const previous = withPublicInstallations(state);
  const next = cloneGameStateForAction(previous);
  if (options.reinforcedWindowHold !== undefined) {
    if (
      options.reinforcedWindowHold.corp ||
      options.reinforcedWindowHold.runner
    )
      next.reinforcedWindowHold = { ...options.reinforcedWindowHold };
    else delete next.reinforcedWindowHold;
  }
  const before = state.stateVersion;

  let output: ChronicleOutputContext;
  try {
    output = performLegalActionTransition(host, next, legalAction, playerAction);
  } catch (error) {
    if (error instanceof MissingChoiceResolverError)
      return fail(state, "ERR_INVALID_CHOICE", error.message);
    return fail(
      state,
      "ERR_INVALID_TARGET",
      error instanceof Error
        ? error.message
        : "Die Aktion konnte nicht ausgeführt werden.",
    );
  }

  appendDeferredDamageReceipts(next, legalAction);
  appendRunnerOwnDepartureDamageReceipts(next, legalAction);
  const stateHash = hashState(next);
  const event = buildEvent(
    before,
    next.stateVersion,
    stateHash,
    previous,
    next,
    legalAction,
    playerAction,
    output.stackInspectionReports,
  );
  const reward = next.pendingFirstDamageRewards;
  if (reward?.resumeTurn !== undefined) {
    event.firstDamageTurnReturn = {
      damageId: reward.damageId,
      turnSerial: reward.turnSerial,
      resumeTurn: reward.resumeTurn,
    };
  }
  const publicity = publicityProgress(next);
  if (publicity !== undefined) event.publicityProgress = publicity;
  const progress = departureProgress(next);
  if (progress !== undefined) event.departureProgress = progress;
  const runCredits = runEndCreditProgress(next);
  if (runCredits !== undefined) event.runEndCreditProgress = runCredits;
  next.eventLog.push(event);
  if (
    options.reinforcedWindowHold !== undefined &&
    (previous.reinforcedWindowHold !== undefined ||
      next.reinforcedWindowHold !== undefined)
  )
    event.reinforcedWindowHold = { ...options.reinforcedWindowHold };

  return {
    ok: true,
    state: next,
    event,
    publicEvents:
      options.publicEventsMode === "latest"
        ? [toPublicEvent(event)]
        : next.eventLog.map(toPublicEvent),
    stateHash,
  };
}

function choiceContinuation(
  choice: NonNullable<GameState["pendingChoice"]>,
  legalAction: LegalAction,
  state: GameState,
): NonNullable<GameState["pendingChoice"]>["continuation"] | undefined {
  const archives = choice.continuation;
  if (choice.source === "card_effect.optional_trace") {
    if (
      archives?.family !== "optional_trace" ||
      archives.originActionId !== legalAction.actionId ||
      archives.createdAtStateVersion !== choice.stateVersion ||
      archives.sourceCardInstanceId !== choice.sourceCardInstanceId ||
      archives.sourceCardDefinitionId !== choice.sourceCardDefinitionId ||
      state.cardInstances[archives.sourceCardInstanceId]?.definitionId !==
        archives.sourceCardDefinitionId ||
      choice.side !== "corp" ||
      choice.kind !== "select_option" ||
      choice.visibility !== "public"
    )
      throw Error("optional_trace_continuation_invalid");
    return archives;
  }
  if (choice.source === "corp.rez_ice_subtype") {
    const instance =
      choice.sourceCardInstanceId &&
      state.cardInstances[choice.sourceCardInstanceId];
    if (
      archives?.family !== "corp_rez_subtype" ||
      archives.sourceCardInstanceId !== choice.sourceCardInstanceId ||
      archives.originActionId !== legalAction.actionId ||
      archives.createdAtStateVersion !== choice.stateVersion ||
      choice.side !== "corp" ||
      choice.kind !== "select_option" ||
      choice.visibility !== "public" ||
      !instance ||
      instance.definitionId !== choice.sourceCardDefinitionId ||
      instance.zone.side !== "corp" ||
      instance.zone.zone !== "serverRoot" ||
      !instance.rezzed ||
      !instance.faceup ||
      instance.selectedSubtype !== undefined ||
      !["complete", "hq_install_rez", "run_root_rez"].includes(archives.after)
    )
      throw Error("corp_rez_subtype_continuation_invalid");
    return archives;
  }
  if (archives?.family === "temporary_named_ice_rez") {
    if (
      choice.source !== "corp.archives_ice_host_rez" ||
      choice.kind !== "select_cards" ||
      choice.side !== "corp" ||
      choice.visibility !== "hidden_info_barrier" ||
      archives.originActionId !== legalAction.actionId ||
      archives.createdAtStateVersion !== choice.stateVersion ||
      archives.sourceCardInstanceId !== choice.sourceCardInstanceId ||
      archives.sourceCardDefinitionId !== choice.sourceCardDefinitionId ||
      legalAction.payload?.namedIceRezResolved !== true ||
      legalAction.payload.namedIceRezCreditsPaid !== 0 ||
      legalAction.payload.namedIceRezResolvedServerId !==
        archives.targetServerId ||
      legalAction.payload.namedIceRezResolvedPosition !==
        archives.targetIcePosition
    )
      throw Error("temporary_named_ice_rez_continuation_invalid");
    return archives;
  }
  if (archives?.family === "corp_ice_rez_payment") {
    const quote = choice.corpIceRezPayment;
    if (
      choice.source !== "corp.ice_rez_payment" ||
      choice.side !== "corp" ||
      choice.kind !== "select_option" ||
      choice.visibility !== "private_to_side" ||
      archives.createdAtStateVersion !== choice.stateVersion ||
      archives.originActionId !== legalAction.actionId ||
      legalAction.side !== "corp" ||
      !quote ||
      quote.actionId !== archives.rezAction.actionId ||
      quote.originActionId !== legalAction.actionId ||
      quote.stateVersion !== choice.stateVersion ||
      (legalAction.type === "rez_ice"
        ? quote.targetCardInstanceId !== legalAction.source ||
          quote.actionId !== legalAction.actionId
        : legalAction.type === "play_operation"
          ? legalAction.payload?.operationRezEffect !== true ||
            legalAction.payload.operationRezActionId !== quote.actionId ||
            legalAction.payload.targetCardId !== quote.targetCardInstanceId
          : !iceRedistributionRezOriginMatches(
              state,
              legalAction,
              archives.rezAction,
              quote.targetCardInstanceId,
            ) &&
            (legalAction.type !== "resolve_choice" ||
              legalAction.payload?.corpDecision !== "rez_ice" ||
              typeof legalAction.payload.corpIceRezOriginChoiceSource !==
                "string" ||
              readChoiceBindings(
                legalAction.payload.corpIceRezOriginChoiceSource,
                "card_implementation.corp_choice_rez_or_trash_ice_decision",
              )?.targetIceId !== quote.targetCardInstanceId ||
              legalAction.payload.cardId !== quote.targetCardInstanceId)) ||
      quote.targetDefinitionId !== choice.sourceCardDefinitionId ||
      quote.targetCardInstanceId !== choice.sourceCardInstanceId
    )
      throw new Error("corp_ice_rez_payment_origin_binding_invalid");
    return archives;
  }
  if (archives?.family === "corp_archives_root_install_rez") {
    if (
      choice.source !== "corp.archives_root_install_rez" ||
      choice.side !== "corp" ||
      choice.kind !== "select_option" ||
      choice.visibility !== "private_to_side" ||
      choice.minSelections !== 1 ||
      choice.maxSelections !== 1 ||
      archives.createdAtStateVersion !== choice.stateVersion ||
      !archivesRootRezOriginMatches(state, legalAction, archives) ||
      choice.sourceCardInstanceId !== archives.sourceCardInstanceId ||
      choice.sourceCardDefinitionId !== archives.sourceCardDefinitionId
    )
      throw new Error(
        "ARCHIVES_REZ_CONTINUATION_BINDING: Die Installation ist nicht an ihre Fortsetzung gebunden.",
      );
    return archives;
  }
  if (choice.side === "runner") {
    const continuation = choice.continuation;
    if (continuation?.family === "card_effect_discard_from_grip") {
      const paid = state.pendingCardEffectDiscardContinuation;
      if (
        choice.source !== "card_effect.discard_from_grip" ||
        choice.kind !== "select_cards" ||
        choice.visibility !== "hidden_info_barrier" ||
        continuation.originActionId !== legalAction.actionId ||
        continuation.createdAtStateVersion !== choice.stateVersion ||
        continuation.sourceCardInstanceId !== choice.sourceCardInstanceId ||
        continuation.sourceCardDefinitionId !== choice.sourceCardDefinitionId ||
        paid?.sourceCardId !== choice.sourceCardInstanceId ||
        paid?.sourceDefinitionId !== choice.sourceCardDefinitionId
      )
        throw Error("hand_discard_continuation_origin_invalid");
      return continuation;
    }
    if (
      continuation?.family === "runner_hidden_draw_keep_or_top_replacement" &&
      (continuation.originActionId.length > 0 ||
        (legalAction.actionId.length > 0 &&
          (legalAction.side === "runner" ||
            (legalAction.payload?.crashEverettChoiceOpened === true &&
              legalAction.payload.drawReplacementSourceDefinitionId ===
                continuation.sourceCardDefinitionId)))) &&
      continuation.createdAtStateVersion === choice.stateVersion &&
      choice.sourceCardInstanceId === continuation.sourceCardInstanceId &&
      choice.sourceCardDefinitionId === continuation.sourceCardDefinitionId &&
      continuation.sourceCardInstanceId.length > 0 &&
      Number.isSafeInteger(continuation.sourceCardDefinitionId) &&
      continuation.sourceCardDefinitionId > 0 &&
      continuation.drawnCardInstanceIds.length > 0 &&
      new Set(continuation.drawnCardInstanceIds).size ===
        continuation.drawnCardInstanceIds.length &&
      choice.kind === "select_option" &&
      choice.visibility === "hidden_info_barrier" &&
      choice.minSelections === 1 &&
      choice.maxSelections === 1 &&
      exactHiddenDrawChoiceOptions(
        choice.options,
        continuation.drawnCardInstanceIds,
      )
    ) {
      return {
        ...continuation,
        originActionId:
          continuation.originActionId.length > 0
            ? continuation.originActionId
            : legalAction.actionId,
      };
    }
    if (
      continuation?.family === "runner_grip_install_with_temporary_credits" &&
      legalAction.side === "runner" &&
      legalAction.type === "play_event" &&
      legalAction.payload?.cardId === continuation.sourceCardInstanceId &&
      continuation.originActionId === legalAction.actionId &&
      continuation.createdAtStateVersion === choice.stateVersion &&
      continuation.sourceCardInstanceId.length > 0 &&
      Number.isSafeInteger(continuation.sourceCardDefinitionId) &&
      continuation.sourceCardDefinitionId > 0 &&
      continuation.sourceCapabilityKey.length > 0 &&
      Number.isSafeInteger(continuation.temporaryCredits) &&
      continuation.temporaryCredits > 0 &&
      continuation.allowedTypes.length > 0 &&
      new Set(continuation.allowedTypes).size ===
        continuation.allowedTypes.length
    )
      return continuation;
    const grant =
      state.pendingRunnerDrawInstall ?? state.pendingRunnerReserveTrade;
    if (
      continuation?.family === "runner_program_trash_before_install" &&
      grant?.stage === "installing" &&
      grant.installAction &&
      continuation.originActionId === grant.installAction.actionId &&
      continuation.sourceCardInstanceId ===
        grant.installAction.payload?.cardId &&
      grant.installAction.payload.hostOnCardId === continuation.hostOnCardId &&
      continuation.sourceCardDefinitionId ===
        state.cardInstances[continuation.sourceCardInstanceId]?.definitionId &&
      choice.sourceCardInstanceId === continuation.sourceCardInstanceId &&
      continuation.createdAtStateVersion === choice.stateVersion &&
      legalAction.side === "runner" &&
      (legalAction.payload?.gripInstallOriginActionId ??
        legalAction.payload?.reserveTradeOriginActionId) ===
        grant.originActionId &&
      choice.kind === "select_cards" &&
      choice.visibility === "hidden_info_barrier"
    )
      return continuation;
    const swap = state.pendingRunnerProgramSwap;
    if (
      continuation?.family === "runner_program_trash_before_install" &&
      swap &&
      continuation.programSwapOriginActionId === swap.originActionId &&
      continuation.originActionId === swap.installAction.actionId &&
      continuation.sourceCardInstanceId === swap.programCardId &&
      continuation.sourceCardDefinitionId ===
        state.cardInstances[swap.programCardId]?.definitionId &&
      choice.sourceCardInstanceId === swap.programCardId &&
      choice.sourceCardDefinitionId === continuation.sourceCardDefinitionId &&
      continuation.createdAtStateVersion === choice.stateVersion &&
      legalAction.side === "runner" &&
      legalAction.payload?.runnerProgramTrashBeforeInstall === true &&
      (((legalAction.type === "play_event" ||
        legalAction.type === "activated_card_ability") &&
        legalAction.actionId === swap.originActionId &&
        legalAction.source === swap.sourceCardId &&
        legalAction.payload.secondTargetCardId === swap.programCardId &&
        legalAction.abilityRef?.sourceAbilityId === swap.capabilityId) ||
        (legalAction.type === "install_card" &&
          legalAction.actionId === swap.installAction.actionId &&
          legalAction.payload.cardId === swap.programCardId &&
          legalAction.payload.runnerProgramSwapOriginActionId ===
            swap.originActionId)) &&
      legalAction.payload.selectedCardId === continuation.selectedCardId &&
      legalAction.payload.selectedSubtype === continuation.selectedSubtype &&
      legalAction.payload.hostOnCardId === continuation.hostOnCardId &&
      choice.kind === "select_cards" &&
      choice.visibility === "hidden_info_barrier" &&
      choice.minSelections === 1 &&
      choice.maxSelections === choice.options.length
    )
      return continuation;
    if (
      continuation?.family === "runner_program_trash_before_install" &&
      legalAction.side === "runner" &&
      legalAction.type === "install_card" &&
      legalAction.payload?.runnerProgramTrashBeforeInstall === true &&
      legalAction.payload.cardId === continuation.sourceCardInstanceId &&
      continuation.originActionId === legalAction.actionId &&
      continuation.createdAtStateVersion === choice.stateVersion &&
      choice.sourceCardInstanceId === continuation.sourceCardInstanceId &&
      choice.sourceCardDefinitionId === continuation.sourceCardDefinitionId &&
      legalAction.payload.selectedCardId === continuation.selectedCardId &&
      legalAction.payload.selectedSubtype === continuation.selectedSubtype &&
      legalAction.payload.hostOnCardId === continuation.hostOnCardId &&
      choice.kind === "select_cards" &&
      choice.visibility === "hidden_info_barrier" &&
      choice.minSelections === 0 &&
      choice.maxSelections === choice.options.length &&
      continuation.sourceCardInstanceId.length > 0 &&
      Number.isSafeInteger(continuation.sourceCardDefinitionId) &&
      continuation.sourceCardDefinitionId > 0
    )
      return continuation;
    if (
      continuation?.family === "runner_post_break_stealth_loss" &&
      legalAction.side === "runner" &&
      legalAction.type === "break_subroutine" &&
      continuation.originActionId === legalAction.actionId &&
      continuation.createdAtStateVersion === choice.stateVersion &&
      continuation.breakerInstanceId.length > 0 &&
      (legalAction.payload?.breakerId === continuation.breakerInstanceId ||
        legalAction.source === continuation.breakerInstanceId) &&
      Number.isSafeInteger(continuation.requiredLoss) &&
      continuation.requiredLoss > 0 &&
      (continuation.sourceMode === "single_stealth_card" ||
        continuation.sourceMode === "any_stealth_cards") &&
      choice.source ===
        bindChoiceSource("v1922.post_break_stealth_loss", {
          sourceMode: continuation.sourceMode,
          requiredLoss: continuation.requiredLoss,
          breakerId: continuation.breakerInstanceId,
          stateVersion: choice.stateVersion,
        }) &&
      choice.kind === "select_cards" &&
      choice.visibility === "hidden_info_barrier" &&
      choice.minSelections ===
        (continuation.sourceMode === "single_stealth_card"
          ? 1
          : continuation.requiredLoss) &&
      choice.maxSelections === choice.minSelections &&
      choice.options.length >= choice.minSelections &&
      new Set(choice.options.map((option) => option.id)).size ===
        choice.options.length
    )
      return continuation;
    return undefined;
  }
  if (choice.side !== "corp") return undefined;
  const continuation = choice.continuation;
  if (
    choice.source === "card_implementation.fort_capacity_cleanup" &&
    continuation?.family === "corp_fort_capacity_cleanup" &&
    continuation.originActionId === legalAction.actionId &&
    continuation.createdAtStateVersion === choice.stateVersion &&
    Number.isSafeInteger(continuation.sourceCardDefinitionId) &&
    continuation.sourceCardDefinitionId > 0 &&
    choice.sourceCardDefinitionId === continuation.sourceCardDefinitionId &&
    continuation.candidateCardInstanceIds.length > 1 &&
    new Set(continuation.candidateCardInstanceIds).size ===
      continuation.candidateCardInstanceIds.length &&
    choice.kind === "select_cards" &&
    choice.visibility === "hidden_info_barrier" &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    (continuation.paidActivatedAbility
      ? choice.options.length > 0 &&
        choice.options.every((option) =>
          continuation.candidateCardInstanceIds.includes(String(option.value)),
        )
      : choice.options.length ===
          continuation.candidateCardInstanceIds.length &&
        choice.options.every(
          (option, index) =>
            option.value === continuation.candidateCardInstanceIds[index],
        ))
  )
    return continuation;
  if (
    continuation?.family === "corp_hq_agenda_reveal_credits" &&
    (continuation.originActionId.length > 0 ||
      legalAction.actionId.length > 0) &&
    continuation.createdAtStateVersion === choice.stateVersion &&
    choice.sourceCardInstanceId === continuation.sourceCardInstanceId &&
    choice.sourceCardDefinitionId === continuation.sourceCardDefinitionId &&
    Number.isSafeInteger(continuation.creditPerRevealedAgenda) &&
    continuation.creditPerRevealedAgenda > 0
  )
    return {
      ...continuation,
      originActionId:
        continuation.originActionId.length > 0
          ? continuation.originActionId
          : legalAction.actionId,
    };
  if (
    continuation?.family === "corp_scored_agenda_hq_shuffle" &&
    (continuation.originActionId.length > 0 ||
      legalAction.actionId.length > 0) &&
    continuation.createdAtStateVersion === choice.stateVersion &&
    choice.sourceCardInstanceId === continuation.agendaInstanceId &&
    Number.isSafeInteger(continuation.creditPerAgendaPoint) &&
    continuation.creditPerAgendaPoint > 0
  )
    return {
      ...continuation,
      originActionId:
        continuation.originActionId.length > 0
          ? continuation.originActionId
          : legalAction.actionId,
    };
  if (choice.source === "corp.normal_root_advance_reward") {
    const pending = state.pendingNormalAdvanceRewards;
    if (
      !pending ||
      choice.continuation?.family !== "corp_advancement_counter" ||
      choice.continuation.originActionId !== pending.originActionId
    )
      throw Error("normal_advance_origin_binding_invalid");
    return {
      ...choice.continuation,
      createdAtStateVersion: choice.stateVersion,
    };
  }
  if (choice.source === "corp.start_turn_tag_roll") {
    const continuation = choice.continuation;
    if (
      continuation?.family !== "corp_start_turn_tag_roll" ||
      continuation.originActionId !== legalAction.actionId ||
      continuation.createdAtStateVersion !== choice.stateVersion
    )
      throw Error("corp_start_turn_tag_roll_origin_invalid");
    return continuation;
  }
  if (
    choice.continuation?.family === "corp_advancement_counter" &&
    choice.continuation.mode === "place"
  ) {
    if (!choice.advancementDistribution)
      throw Error("advancement_distribution_receipt_missing");
    return {
      family: "corp_advancement_counter",
      mode: "place",
      sourceCapabilityId: choice.advancementDistribution.sourceAbilityId,
      originActionId: choice.advancementDistribution.originActionId,
      ...(choice.advancementDistribution.sourceServerId
        ? { sourceServerId: choice.advancementDistribution.sourceServerId }
        : {}),
      createdAtStateVersion: choice.stateVersion,
    };
  }
  if (
    choice.continuation?.family === "corp_advancement_counter" &&
    choice.continuation.mode === "move"
  ) {
    if (
      choice.continuation.originActionId !== legalAction.actionId ||
      choice.continuation.createdAtStateVersion !== choice.stateVersion
    )
      throw Error("advancement_move_origin_invalid");
    return choice.continuation;
  }

  return undefined;
}

function exactHiddenDrawChoiceOptions(
  options: NonNullable<GameState["pendingChoice"]>["options"],
  drawnCardInstanceIds: readonly string[],
): boolean {
  if (options.length !== drawnCardInstanceIds.length * 2) return false;
  const expected = new Set(
    drawnCardInstanceIds.flatMap((cardId) => [
      `${cardId}:trash`,
      `${cardId}:top`,
    ]),
  );
  const values = options.map((option) => option.value);
  return (
    values.every((value): value is string => typeof value === "string") &&
    new Set(values).size === values.length &&
    values.every((value) => expected.has(value))
  );
}

function fail(
  state: GameState,
  code: EngineError["code"],
  message: string,
): EngineResult {
  return { ok: false, error: { code, message }, state };
}
