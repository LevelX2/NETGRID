import { openRunCounterBypassApproach } from "./runner-run-counter-bypass";
import { resolveFortLastIceLoop } from "./fort-last-ice-loop";
import { uninstallCorpInstalledCardToHq } from "../state/zone-mutation";
import { expireNextApproachRezDiscounts } from "../../mechanics/next-approach-rez-discount";
import { consumeNextApproachBypass } from "./next-approach-bypass";
import { addBugCountersAfterUnrezzedIcePass } from "../counters/ice-bug-counters";
import { recordCompletedIcePassage } from "./ice-passage-history";
import {
  captureStrengthCounterTransfer,
  openStrengthCounterTransfer,
  applyStrengthCounterTransfer,
} from "./strength-counter-transfer";
import { closePreEncounterInstallWindow } from "./pre-encounter-install-window";
import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
  RunState,
  ServerId,
} from "@netgrid/shared";
import type { CardFortRunWindowImplementation } from "../../ability-engine/definition-types";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { credits } from "../state/economy-mutation";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpRunTemporaryCreditsForCurrentRunCost } from "../payment/corp-run-credit-payment";
import {
  applyPassedIceRunEndTrigger,
  type EncounterSpecialWindowHost,
} from "./encounter-special-windows";
import {
  clearFullyBrokenPassedIcePostPassMarker,
  clearFullyBrokenPassedIceTrashPostPassMarker,
  consumeForcedJackOutAfterEncounter,
  handlePostPassProgramTrashChoices,
  passedIceFollowupMarkersForCurrentIce,
  type EncounterResolutionHost,
} from "./encounter-resolution";
import {
  availableRunnerRunCredits,
  payJackOutAdditionalCost,
  runDurationPaymentHost,
  spendRunnerRunCredits,
} from "./run-duration-payment";
import { clearEncounterTemporaryTraceCredits } from "./run-end-cleanup";
import { finishCounterReserveEncounter } from "../../mechanics/ice-counter-reserve";
import { cleanupEncounterIceStrength } from "./encounter-ice-strength-cleanup";

type ActiveRun = NonNullable<GameState["run"]>;

export type RunMovementHost = {
  state: GameState;
  cards: {
    definitionFor: (cardId: CardInstanceId) => CardDefinition;
    cardInstanceFor: (cardId: CardInstanceId) => CardInstance;
  };
  servers: {
    mustServer: (
      serverId: Exclude<ServerId, "new_remote"> | string,
    ) => CorpServer;
    publicServerLabel: (
      serverId: Exclude<ServerId, "new_remote">,
    ) => string | undefined;
  };
  rules: {
    corpRunRootRezActionsAvailable: () => boolean;
    corpRunRootRezWindowOpen: () => boolean;
    approachIceExposeCanBeOfferedForCurrentIce: () => boolean;
  };
  actions?: {
    buildLegalAction: (
      side: "corp" | "runner",
      type: LegalAction["type"],
      label: string,
      source: LegalAction["source"],
      costs?: LegalAction["costs"],
      payload?: LegalAction["payload"],
      metadata?: Pick<LegalAction, "executionParameters">,
    ) => LegalAction;
  };
  encounter: {
    encounterResolutionHost: () => EncounterResolutionHost;
    encounterSpecialWindowHost: () => EncounterSpecialWindowHost;
    beginEncounter: (
      encounteredIceId: CardInstanceId,
      legalAction?: LegalAction,
    ) => void;
  };
  access: {
    startAccessFromSuccessfulRun: (legalAction?: LegalAction) => void;
    finalizeDelayedSuccessfulRunAfterPassedIce: (
      iceId: CardInstanceId,
      legalAction: LegalAction,
    ) => void;
  };
  cleanup: {
    trashInstalledIceByRule?: (
      id: CardInstanceId,
      action?: LegalAction,
    ) => void;
    trashTemporaryIceByRule?: (
      id: CardInstanceId,
      action?: LegalAction,
    ) => void;
    finishRun: (successful: boolean, legalAction?: LegalAction) => void;
  };
};

export type RunMovementResult = {
  handled: boolean;
  runContinues?: boolean;
  runEnded?: boolean;
  runnerJackedOut?: boolean;
  movedPastIceId?: CardInstanceId | undefined;
  nextIceId?: CardInstanceId;
  approachStarted?: boolean;
  accessShouldStart?: boolean;
  runShouldFinish?: boolean;
  resolvedPayload?: NonNullable<LegalAction["payload"]> | undefined;
  stateChanged?: boolean;
};

export type MovePastCurrentIceResult = RunMovementResult;
export type RunMovementActionResult = RunMovementResult;
export type PostPassIceResult = RunMovementResult & {
  postPassChoiceOpened?: boolean;
  postPassPaymentResolved?: boolean;
};

export function handleRunMovementAction(
  host: RunMovementHost,
  legalAction: LegalAction,
): RunMovementActionResult {
  if (legalAction.payload?.strengthCounterTransfer === true) {
    const sourceId = host.state.strengthCounterTransfer?.sourceCardInstanceId;
    applyStrengthCounterTransfer(host.state, legalAction);
    if (!host.state.strengthCounterTransfer && sourceId) {
      if (finishDeferredForcedJackOut(host, legalAction))
        return { handled: true, runEnded: true, stateChanged: true };
      host.access.finalizeDelayedSuccessfulRunAfterPassedIce(
        sourceId,
        legalAction,
      );
    }
    return { handled: true, stateChanged: true };
  }
  if (
    legalAction.type === "continue_run" &&
    legalAction.payload?.preEncounterInstallContinue === true
  ) {
    const iceId = closePreEncounterInstallWindow(host.state, legalAction);
    host.encounter.beginEncounter(iceId, legalAction);
    return { handled: true, runContinues: true, stateChanged: true };
  }
  if (
    legalAction.type === "continue_run" &&
    host.state.run?.pendingEncounterEntryIceId
  ) {
    const window = host.state.runnerCostPenaltySupportWindow;
    if (
      legalAction.side !== "runner" ||
      window?.originalActionId !== legalAction.actionId ||
      legalAction.payload?.runnerCostPenaltySupportContinuation !== true ||
      legalAction.payload.runnerCostPenaltySupportWindowId !== window.windowId
    )
      throw new Error(
        "Die Encounter-Fortsetzung passt nicht zum offenen Zahlungsfenster.",
      );
    host.encounter.beginEncounter(
      host.state.run.pendingEncounterEntryIceId,
      legalAction,
    );
    return { handled: true, runContinues: true, stateChanged: true };
  }
  if (
    legalAction.type === "continue_run" &&
    legalAction.payload?.hiddenRunnerResourceAccessStartContinue === true
  )
    return continueHiddenRunnerResourceAccessStart(host, legalAction);
  if (
    legalAction.type === "continue_run" &&
    host.state.run?.corpPostPassIceReturnToHq
  )
    return resolveCorpPostPassIceReturnToHq(host, legalAction);
  if (
    legalAction.type === "continue_run" &&
    host.state.run?.postPassCancellableFutureIceStrength
  )
    return resolvePostPassCancellableFutureStrength(host, legalAction);
  if (legalAction.type === "jack_out") return jackOutRunner(host, legalAction);
  if (
    legalAction.type === "continue_run" &&
    host.state.run?.phase === "movement"
  )
    return continueFromMovement(host, legalAction);
  return { handled: false };
}

function continueHiddenRunnerResourceAccessStart(
  host: RunMovementHost,
  legalAction: LegalAction,
): RunMovementActionResult {
  const run = host.state.run;
  const serverId = run?.hiddenRunnerResourceAccessStartServerId;
  if (!run || !serverId)
    throw new Error("Es ist kein Hidden-Resource-Access-Startfenster offen.");
  if (
    legalAction.side !== "runner" ||
    legalAction.payload?.serverId !== serverId
  )
    throw new Error("Die Hidden-Resource-Access-Fortsetzung ist ungueltig.");
  delete run.hiddenRunnerResourceAccessStartServerId;
  run.hiddenRunnerResourceAccessStartWindowClosed = true;
  host.access.startAccessFromSuccessfulRun(legalAction);
  return {
    handled: true,
    runContinues: true,
    accessShouldStart: true,
    stateChanged: true,
    resolvedPayload: legalAction.payload,
  };
}

export function buildCorpPostPassIceReturnToHqActions(
  host: RunMovementHost,
): LegalAction[] {
  const pending = host.state.run?.corpPostPassIceReturnToHq;
  if (!pending) return [];
  const sourceTitle = host.cards.definitionFor(
    pending.sourceCardInstanceId,
  ).title;
  const serverLabel = host.servers.publicServerLabel(pending.serverId);
  const basePayload = {
    corpPostPassIceAbility: "return_passed_ice_to_hq",
    sourceCardId: pending.sourceCardInstanceId,
    sourceDefinitionId: pending.sourceDefinitionId,
    passedIceId: pending.passedIceId,
    passedIceDefinitionId: host.cards.definitionFor(pending.passedIceId).id,
    postPassIceTrashedUnlessReturned:
      host.state.run?.delayedSuccessfulRun?.temporaryIceId ===
      pending.passedIceId,
    serverId: pending.serverId,
    ...(serverLabel ? { serverLabel } : {}),
  };
  const actions: LegalAction[] = [];
  if (!host.actions) throw new Error("Post-Pass-Action-Builder fehlt.");
  if (pending.mode === "required_pay_or_return") {
    const amount = Math.max(0, Math.floor(pending.paymentAmount ?? 0));
    if (corpGeneralCreditAvailability(host.state) >= amount) {
      actions.push(
        makePublicPostPassIceReturnAction(
          host.actions.buildLegalAction(
            "corp",
            "continue_run",
            `${sourceTitle}: ${amount} Credit zahlen`,
            `${pending.sourceCardInstanceId}.pay`,
            amount > 0 ? [{ credits: amount }] : [],
            { ...basePayload, decision: "pay", paymentAmount: amount },
          ),
        ),
      );
    }
  } else {
    actions.push(
      makePublicPostPassIceReturnAction(
        host.actions.buildLegalAction(
          "corp",
          "continue_run",
          `${sourceTitle}: liegen lassen`,
          `${pending.sourceCardInstanceId}.decline`,
          [],
          { ...basePayload, decision: "decline" },
        ),
      ),
    );
  }
  actions.push(
    makePublicPostPassIceReturnAction(
      host.actions.buildLegalAction(
        "corp",
        "continue_run",
        `${sourceTitle}: nach HQ zurücknehmen`,
        `${pending.sourceCardInstanceId}.return_to_hq`,
        [],
        {
          ...basePayload,
          decision: "return_to_hq",
          ...(pending.gainCredits ? { gainCredits: pending.gainCredits } : {}),
        },
      ),
    ),
  );
  return actions;
}

function makePublicPostPassIceReturnAction(action: LegalAction): LegalAction {
  return { ...action, visibility: "public" };
}

export function buildRunnerPostPassFutureStrengthActions(
  host: RunMovementHost,
): LegalAction[] {
  const pending = host.state.run?.postPassCancellableFutureIceStrength;
  if (!pending) return [];
  const sourceTitle = host.cards.definitionFor(
    pending.sourceCardInstanceId,
  ).title;
  const serverLabel = host.servers.publicServerLabel(pending.serverId);
  const basePayload = {
    postPassFutureStrengthAbility: "cancel_future_ice_strength_bonus",
    sourceCardId: pending.sourceCardInstanceId,
    sourceDefinitionId: pending.sourceDefinitionId,
    passedIceId: pending.passedIceId,
    passedIceDefinitionId: host.cards.definitionFor(pending.passedIceId).id,
    serverId: pending.serverId,
    ...(serverLabel ? { serverLabel } : {}),
    strengthBonusAmount: pending.amount,
  };
  const actions: LegalAction[] = [];
  if (!host.actions) throw new Error("Post-Pass-Action-Builder fehlt.");
  if (
    availableRunnerRunCredits(runDurationPaymentHost(host.state)) >=
    pending.paymentAmount
  ) {
    actions.push(
      host.actions.buildLegalAction(
        "runner",
        "continue_run",
        `${sourceTitle}: Strength-Bonus verhindern (${pending.paymentAmount} Credit)`,
        "game_rule",
        pending.paymentAmount > 0 ? [{ credits: pending.paymentAmount }] : [],
        { ...basePayload, decision: "pay", paymentAmount: pending.paymentAmount },
        { executionParameters: { decision: "pay" } },
      ),
    );
  }
  actions.push(
    host.actions.buildLegalAction(
      "runner",
      "continue_run",
      `${sourceTitle}: Strength-Bonus zulassen`,
      "game_rule",
      [],
      { ...basePayload, decision: "continue" },
      { executionParameters: { decision: "continue" } },
    ),
  );
  return actions;
}

export function jackOutRunner(
  host: RunMovementHost,
  legalAction: LegalAction,
): RunMovementActionResult {
  const run = mustRun(host.state);
  const serverLabel = host.servers.publicServerLabel(run.attackedServerId);
  const jackOutPayload = {
    ...(legalAction.payload ?? {}),
    serverId: run.attackedServerId,
    ...(serverLabel ? { serverLabel } : {}),
    ...(run.position.kind === "ice"
      ? { jackOutIcePosition: run.position.iceIndex + 1 }
      : { jackOutBeforeAccess: true }),
  };
  const payment = payJackOutAdditionalCost(
    runDurationPaymentHost(host.state),
    legalAction,
    jackOutPayload,
  );
  if (
    payment.handled &&
    payment.paid === false &&
    host.state.runnerCostPenaltySupportWindow
  ) {
    return {
      handled: true,
      resolvedPayload: payment.resolvedPayload,
      stateChanged: true,
    };
  }
  host.cleanup.finishRun(false, legalAction);
  return {
    handled: true,
    runnerJackedOut: true,
    runEnded: true,
    runShouldFinish: true,
    resolvedPayload: payment.resolvedPayload,
    stateChanged: true,
  };
}

export function passApproachedIce(
  host: RunMovementHost,
  legalAction?: LegalAction,
): RunMovementResult {
  const run = mustRun(host.state);
  if (!run.approachedIceId) {
    if (
      run.startOfRunIceRepositionOpen !== true ||
      run.position.kind !== "server"
    )
      throw new Error("Kein ICE wird approached.");
    delete run.startOfRunIceRepositionOpen;
    run.phase = "movement";
    host.state.timingPoint = "run.jack_out_window";
    host.state.activeSide = "runner";
    return { handled: true, runContinues: true, stateChanged: true };
  }
  delete run.startOfRunIceRepositionOpen;
  const ice = host.cards.cardInstanceFor(run.approachedIceId);
  if (consumeNextApproachBypass(host.state, run.approachedIceId, legalAction))
    return movePastCurrentIce(host, legalAction);
  if (ice.rezzed && run.bypassFirstIceRemaining) {
    markRunStartBypassAutoPass(host, run.approachedIceId, legalAction);
    run.bypassFirstIceRemaining = false;
    return movePastCurrentIce(host, legalAction);
  }
  if (ice.rezzed) {
    host.encounter.beginEncounter(run.approachedIceId, legalAction);
    return {
      handled: true,
      approachStarted: true,
      nextIceId: run.approachedIceId,
      stateChanged: true,
    };
  }
  return movePastCurrentIce(host, legalAction);
}

export function approachOrEncounterIce(
  host: RunMovementHost,
  approachedIceId: CardInstanceId,
  legalAction?: LegalAction,
  skipCounterBypassOffer = false,
): RunMovementResult {
  const state = host.state;
  const run = mustRun(state);
  const ice = host.cards.cardInstanceFor(approachedIceId);
  delete run.unprotectedDeclarationServerId;
  run.approachedIceId = approachedIceId;
  run.phase = "approach_ice";
  state.timingPoint = "run.approach_ice";
  if (consumeNextApproachBypass(state, approachedIceId, legalAction))
    return movePastCurrentIce(host, legalAction);
  if (!skipCounterBypassOffer && !(ice.rezzed && run.bypassFirstIceRemaining) &&
      openRunCounterBypassApproach(state, approachedIceId, legalAction))
    return { handled: true, approachStarted: true, nextIceId: approachedIceId, stateChanged: true };
  if (ice.rezzed) {
    if (host.rules.corpRunRootRezActionsAvailable()) {
      const { encounteredIceId: _encounteredIceId, ...runWithoutEncounter } =
        run;
      void _encounteredIceId;
      state.run = {
        ...runWithoutEncounter,
        phase: "approach_ice",
        approachedIceId,
      };
      state.timingPoint = "run.approach_ice";
      state.activeSide = "corp";
      return {
        handled: true,
        nextIceId: approachedIceId,
        approachStarted: true,
        stateChanged: true,
      };
    }
    if (run.bypassFirstIceRemaining) {
      markRunStartBypassAutoPass(host, approachedIceId, legalAction);
      run.bypassFirstIceRemaining = false;
      return movePastCurrentIce(host, legalAction);
    }
    host.encounter.beginEncounter(approachedIceId, legalAction);
    return {
      handled: true,
      nextIceId: approachedIceId,
      approachStarted: true,
      stateChanged: true,
    };
  }
  const { encounteredIceId: _encounteredIceId, ...runWithoutEncounter } = run;
  void _encounteredIceId;
  state.run = {
    ...runWithoutEncounter,
    phase: "approach_ice",
    approachedIceId,
  };
  state.timingPoint = "run.approach_ice";
  state.activeSide = host.rules.approachIceExposeCanBeOfferedForCurrentIce()
    ? "runner"
    : "corp";
  return {
    handled: true,
    nextIceId: approachedIceId,
    approachStarted: true,
    stateChanged: true,
  };
}

export function movePastCurrentIce(
  host: RunMovementHost,
  legalAction?: LegalAction,
): MovePastCurrentIceResult {
  const captured = captureStrengthCounterTransfer(host.state);
  const result = movePastCurrentIcePosition(
    host,
    legalAction,
    captured !== undefined,
  );
  if (captured) {
    if (!legalAction) throw Error("STRENGTH_TRANSFER_ACTION_MISSING");
    openStrengthCounterTransfer(host.state, captured, legalAction);
    if (
      !host.state.strengthCounterTransfer &&
      finishDeferredForcedJackOut(host, legalAction)
    )
      return {
        handled: true,
        runEnded: true,
        movedPastIceId: captured.sourceCardInstanceId,
        stateChanged: true,
      };
  }
  if (
    result.movedPastIceId &&
    host.state.run?.delayedSuccessfulRun &&
    !host.state.run.corpPostPassIceReturnToHq &&
    !host.state.strengthCounterTransfer
  ) {
    if (!legalAction) throw Error("DELAYED_ICE_PASS_ACTION_MISSING");
    host.access.finalizeDelayedSuccessfulRunAfterPassedIce(
      result.movedPastIceId,
      legalAction,
    );
  }
  return result;
}

function finishDeferredForcedJackOut(
  host: RunMovementHost,
  action: LegalAction,
): boolean {
  if (!host.state.run) return false;
  const forced = consumeForcedJackOutAfterEncounter(
    host.encounter.encounterResolutionHost(),
    action,
  );
  if (!forced.runShouldEnd) return false;
  host.cleanup.finishRun(false, action);
  return true;
}

/** Advance from the old encounter position, without manufacturing a pass receipt. */
export function movePastRemovedEncounterIce(
  host: RunMovementHost,
  action: LegalAction,
): MovePastCurrentIceResult {
  return movePastCurrentIcePosition(host, action, false, true);
}

function movePastCurrentIcePosition(
  host: RunMovementHost,
  legalAction?: LegalAction,
  deferForcedJackOut = false,
  removedEncounter = false,
): MovePastCurrentIceResult {
  const state = host.state;
  const run = mustRun(state);
  delete run.startOfRunIceRepositionOpen;
  if (run.position.kind !== "ice")
    throw new Error("Runner ist nicht an ICE positioniert.");
  const server = host.servers.mustServer(run.position.serverId);
  let nextIndex = run.position.iceIndex - 1;
  const passedIceId = removedEncounter
    ? undefined
    : (run.encounteredIceId ?? run.approachedIceId);
  if (passedIceId) {
    expireNextApproachRezDiscounts(state, passedIceId, legalAction);
    recordCompletedIcePassage(state, passedIceId, server);
    addBugCountersAfterUnrezzedIcePass(state, server, passedIceId, legalAction);
  }
  if (
    passedIceId &&
    host.state.cardInstances[passedIceId] &&
    (server.ice.includes(passedIceId) ||
      run.delayedSuccessfulRun?.temporaryIceId === passedIceId)
  )
    run.hasPassedIce = true;
  if (legalAction && !removedEncounter) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      passedIcePosition: run.position.iceIndex + 1,
    };
  }
  clearEncounterTemporaryTraceCredits(run, legalAction);
  cleanupEncounterIceStrength(
    state,
    legalAction,
    host.encounter.encounterResolutionHost().callbacks
      ?.trashEncounteredCorpIceForCountertrace,
  );
  const passedIceFollowups = removedEncounter
    ? {}
    : passedIceFollowupMarkersForCurrentIce(
        host.encounter.encounterResolutionHost(),
      );
  if (
    passedIceId &&
    passedIceFollowups.fullyBrokenPassedIcePendingId === passedIceId
  ) {
    const sourceDefinitionId = host.cards.definitionFor(passedIceId).id;
    const passRule =
      cardImplementationForDefinitionId(
        sourceDefinitionId,
      )?.multiSubtypeIcePass;
    if (passRule?.visibility === "public") {
      const amount = passRule.corpCreditsAfterFullyBrokenPass;
      const gain = credits(state, "corp", amount, {
        kind: "card_effect",
        sourceDefinitionId,
        sourceCardId: passedIceId,
        gainOrdinal: 1,
        reason: "fully_broken_ice_pass",
      });
      if (legalAction)
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          fullyBrokenIcePassCreditSourceDefinitionId: sourceDefinitionId,
          fullyBrokenIcePassCreditsGained: gain.creditedAmount,
        };
    }
  }
  // Only the just-completed rezzed encounter may supply a pass receipt.
  delete run.fullyBrokenPassedIcePendingId;
  delete run.fullyBrokenPassedIceTrashPendingId;
  if (
    passedIceFollowups.fullyBrokenPassedIcePendingId !==
    run.fullyBrokenByOneBreakerPending?.iceId
  )
    delete run.fullyBrokenByOneBreakerPending;
  if (
    passedIceId &&
    host.cards.cardInstanceFor(passedIceId).rezzed &&
    applyPassedIceRunEndTrigger(
      host.encounter.encounterSpecialWindowHost(),
      passedIceId,
      legalAction,
    ).runShouldEnd
  ) {
    return {
      handled: true,
      runEnded: true,
      movedPastIceId: passedIceId,
      stateChanged: true,
    };
  }
  // The already triggered transfer (including its payment) resolves in this run.
  const forcedJackOut = deferForcedJackOut
    ? { handled: false }
    : consumeForcedJackOutAfterEncounter(
        host.encounter.encounterResolutionHost(),
        legalAction,
      );
  if (forcedJackOut.runShouldEnd) {
    host.cleanup.finishRun(false, legalAction);
    return {
      handled: true,
      runEnded: true,
      movedPastIceId: passedIceId,
      stateChanged: true,
    };
  }
  // The recorded passage proves which ICE was innermost. Check that passage
  // before mandatory counter decay can remove the just-passed card.
  const loopReturnIndex =
    nextIndex < 0 && passedIceId
      ? resolveFortLastIceLoop(state, server, passedIceId, legalAction)
      : undefined;
  finishCounterReserveEncounter(
    state,
    legalAction,
    host.cleanup.trashInstalledIceByRule,
    host.cleanup.trashTemporaryIceByRule,
  );
  // A return is to the outermost ICE still installed after encounter cleanup.
  if (loopReturnIndex !== undefined) nextIndex = server.ice.length - 1;
  if (nextIndex >= 0) {
    const approachedIceId = mustArrayValue(
      server.ice,
      nextIndex,
      "Naechstes ICE fehlt.",
    );
    const { encounteredIceId: _encounteredIceId, ...runWithoutEncounter } = run;
    state.run = {
      ...runWithoutEncounter,
      phase: "movement",
      position: { kind: "ice", serverId: server.id, iceIndex: nextIndex },
      approachedIceId,
      ...passedIceFollowups,
      ...(removedEncounter
        ? {}
        : fortPassFollowupsForPassedIce(host, server, passedIceId)),
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
    };
    state.timingPoint = "run.jack_out_window";
    state.activeSide = state.run.corpPostPassIceReturnToHq ? "corp" : "runner";
    return {
      handled: true,
      runContinues: true,
      movedPastIceId: passedIceId,
      nextIceId: approachedIceId,
      stateChanged: true,
    };
  }
  const { encounteredIceId: _encounteredIceId, ...runWithoutEncounter } = run;
  if (removedEncounter) {
    delete runWithoutEncounter.approachedIceId;
    delete runWithoutEncounter.lastPassedIceId;
  }
  state.run = {
    ...runWithoutEncounter,
    position: { kind: "server", serverId: server.id },
    phase: "movement",
    ...passedIceFollowups,
    ...(removedEncounter
      ? {}
      : fortPassFollowupsForPassedIce(host, server, passedIceId)),
  };
  state.timingPoint = "run.jack_out_window";
  state.activeSide = state.run.corpPostPassIceReturnToHq ? "corp" : "runner";
  return {
    handled: true,
    runContinues: true,
    movedPastIceId: passedIceId,
    accessShouldStart: true,
    stateChanged: true,
  };
}

export function continueFromMovement(
  host: RunMovementHost,
  legalAction?: LegalAction,
): PostPassIceResult {
  const state = host.state;
  const postPassPayment = resolvePostPassPayOrEndRun(host, legalAction);
  if (postPassPayment.handled) return postPassPayment;
  if (
    handlePostPassProgramTrashChoices(
      host.encounter.encounterResolutionHost(),
      legalAction,
    ).choiceOpened
  )
    return { handled: true, postPassChoiceOpened: true, stateChanged: true };
  clearFullyBrokenPassedIceTrashPostPassMarker(
    host.encounter.encounterResolutionHost(),
  );
  clearFullyBrokenPassedIcePostPassMarker(
    host.encounter.encounterResolutionHost(),
  );
  if (state.run) delete state.run.fullyBrokenByOneBreakerPending;
  state.timingPoint = "run.movement_rez_window";
  state.activeSide = "corp";
  if (host.rules.corpRunRootRezWindowOpen())
    return { handled: true, runContinues: true, stateChanged: true };
  return continueAfterMovementRezWindow(host, legalAction);
}

export function continueAfterMovementRezWindow(
  host: RunMovementHost,
  legalAction?: LegalAction,
): PostPassIceResult {
  const state = host.state;
  const run = mustRun(state);
  if (state.timingPoint !== "run.movement_rez_window")
    throw new Error("Das Movement-Rezfenster ist nicht offen.");
  delete run.unprotectedDeclarationServerId;
  if (run.position.kind === "ice") {
    const server = host.servers.mustServer(run.position.serverId);
    const approachedIceId =
      run.approachedIceId ??
      mustArrayValue(server.ice, run.position.iceIndex, "Naechstes ICE fehlt.");
    state.run = { ...run, phase: "approach_ice", approachedIceId };
    const approach = approachOrEncounterIce(host, approachedIceId, legalAction);
    return {
      ...approach,
      nextIceId: approachedIceId,
      runContinues: true,
    };
  }
  host.access.startAccessFromSuccessfulRun(legalAction);
  return {
    handled: true,
    accessShouldStart: true,
    stateChanged: true,
  };
}

function resolvePostPassPayOrEndRun(
  host: RunMovementHost,
  legalAction: LegalAction | undefined,
): PostPassIceResult {
  const run = mustRun(host.state);
  const pending = run.postPassPayOrEndRun;
  if (!pending) return { handled: false };
  if (!legalAction)
    throw new Error("Fort-Pass-Zahlungsfenster braucht eine LegalAction.");
  if (
    legalAction.payload?.fortRunWindowAbility !==
    "runner_pay_or_end_run_after_passing_ice_on_this_fort"
  )
    throw new Error("Die Fort-Pass-Aktion passt nicht zum offenen Fenster.");
  const decision = String(legalAction.payload?.decision ?? "");
  const amount = Math.max(0, Math.floor(pending.amount));
  const actionAmount = Number(legalAction.payload?.paymentAmount ?? amount);
  if (!Number.isInteger(actionAmount) || actionAmount !== amount)
    throw new Error("Die Fort-Pass-Kosten passen nicht mehr.");
  if (String(legalAction.payload?.passedIceId ?? "") !== pending.passedIceId)
    throw new Error(
      "Das passierte ICE passt nicht mehr zum Fort-Pass-Fenster.",
    );
  if (String(legalAction.payload?.serverId ?? "") !== pending.serverId)
    throw new Error("Der Fort-Pass-Server passt nicht mehr.");
  if (decision === "pay") {
    const payment = spendRunnerRunCredits(
      runDurationPaymentHost(host.state),
      amount,
      undefined,
      legalAction,
      { action: legalAction, purpose: "postPassFortTax" },
    );
    if (payment.handled && payment.paid === false)
      return {
        handled: true,
        postPassPaymentResolved: false,
        resolvedPayload: legalAction.payload,
        stateChanged: true,
      };
    delete run.postPassPayOrEndRun;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      paidCredits: amount,
      endedRun: false,
      runnerCreditsAfter: host.state.runner.credits,
    };
    return {
      handled: true,
      postPassPaymentResolved: true,
      runContinues: true,
      resolvedPayload: legalAction.payload,
      stateChanged: true,
    };
  }
  if (decision === "end_run") {
    delete run.postPassPayOrEndRun;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      paidCredits: 0,
      endedRun: true,
    };
    host.cleanup.finishRun(false, legalAction);
    return {
      handled: true,
      postPassPaymentResolved: true,
      runEnded: true,
      resolvedPayload: legalAction.payload,
      stateChanged: true,
    };
  }
  throw new Error("Die Fort-Pass-Entscheidung ist ungueltig.");
}

function resolvePostPassCancellableFutureStrength(
  host: RunMovementHost,
  legalAction: LegalAction,
): PostPassIceResult {
  const run = mustRun(host.state);
  const pending = run.postPassCancellableFutureIceStrength;
  if (!pending) return { handled: false };
  if (legalAction.side !== "runner")
    throw new Error(
      "Nur der Runner darf dieses Post-Pass-Fenster entscheiden.",
    );
  if (
    legalAction.payload?.postPassFutureStrengthAbility !==
    "cancel_future_ice_strength_bonus"
  )
    throw new Error("Die Post-Pass-Aktion passt nicht zum Strength-Fenster.");
  if (String(legalAction.payload?.passedIceId ?? "") !== pending.passedIceId)
    throw new Error("Das passierte ICE passt nicht mehr.");
  if (
    String(legalAction.payload?.sourceCardId ?? "") !==
    pending.sourceCardInstanceId
  )
    throw new Error("Die Strength-Quelle passt nicht mehr.");
  const decision = String(legalAction.payload?.decision ?? "");
  if (decision === "pay") {
    const amount = Math.max(0, Math.floor(pending.paymentAmount));
    const paid = Number(legalAction.payload?.paymentAmount ?? amount);
    if (!Number.isInteger(paid) || paid !== amount)
      throw new Error("Die Strength-Cancel-Kosten passen nicht mehr.");
    const payment = spendRunnerRunCredits(
      runDurationPaymentHost(host.state),
      amount,
      undefined,
      legalAction,
      { action: legalAction, purpose: "postPassFutureStrength" },
    );
    if (payment.handled && payment.paid === false)
      return { handled: true, runContinues: false, stateChanged: true };
    run.futureEncounterIceStrengthBonus = Math.max(
      0,
      Math.floor(run.futureEncounterIceStrengthBonus ?? 0) -
        Math.max(0, Math.floor(pending.amount)),
    );
    delete run.postPassCancellableFutureIceStrength;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      paidCredits: amount,
      futureEncounterIceStrengthBonus: run.futureEncounterIceStrengthBonus,
      runnerCreditsAfter: host.state.runner.credits,
    };
    return { handled: true, runContinues: true, stateChanged: true };
  }
  if (decision === "continue") {
    delete run.postPassCancellableFutureIceStrength;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      futureEncounterIceStrengthBonus: run.futureEncounterIceStrengthBonus ?? 0,
    };
    return { handled: true, runContinues: true, stateChanged: true };
  }
  throw new Error("Die Strength-Fenster-Entscheidung ist ungueltig.");
}

function resolveCorpPostPassIceReturnToHq(
  host: RunMovementHost,
  legalAction: LegalAction,
): PostPassIceResult {
  const run = mustRun(host.state);
  const pending = run.corpPostPassIceReturnToHq;
  if (!pending) return { handled: false };
  if (legalAction.side !== "corp")
    throw new Error("Nur die Korp darf dieses Post-Pass-Fenster entscheiden.");
  if (legalAction.payload?.corpPostPassIceAbility !== "return_passed_ice_to_hq")
    throw new Error(
      "Die Post-Pass-Aktion passt nicht zum ICE-Lifecycle-Fenster.",
    );
  if (String(legalAction.payload?.passedIceId ?? "") !== pending.passedIceId)
    throw new Error("Das passierte ICE passt nicht mehr.");
  if (
    String(legalAction.payload?.sourceCardId ?? "") !==
    pending.sourceCardInstanceId
  )
    throw new Error("Die Lifecycle-Quelle passt nicht mehr.");
  const decision = String(legalAction.payload?.decision ?? "");
  if (decision === "pay") {
    if (pending.mode !== "required_pay_or_return")
      throw new Error(
        "Diese ICE-Lifecycle-Faehigkeit hat keine Pflichtzahlung.",
      );
    const amount = Math.max(0, Math.floor(pending.paymentAmount ?? 0));
    const paid = Number(legalAction.payload?.paymentAmount ?? amount);
    if (!Number.isInteger(paid) || paid !== amount)
      throw new Error("Die ICE-Lifecycle-Kosten passen nicht mehr.");
    spendCorpRunTemporaryCreditsForCurrentRunCost(host.state, amount);
    delete run.corpPostPassIceReturnToHq;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      paidCredits: amount,
      corpCreditsAfter: host.state.corp.credits,
    };
    host.state.activeSide = "runner";
    host.access.finalizeDelayedSuccessfulRunAfterPassedIce(
      pending.passedIceId,
      legalAction,
    );
    return { handled: true, runContinues: true, stateChanged: true };
  }
  if (decision === "decline") {
    if (pending.mode !== "optional_return_gain")
      throw new Error(
        "Diese ICE-Lifecycle-Faehigkeit darf nicht abgelehnt werden.",
      );
    delete run.corpPostPassIceReturnToHq;
    host.state.activeSide = "runner";
    host.access.finalizeDelayedSuccessfulRunAfterPassedIce(
      pending.passedIceId,
      legalAction,
    );
    return { handled: true, runContinues: true, stateChanged: true };
  }
  if (decision === "return_to_hq") {
    returnPassedIceToHq(host, pending.passedIceId);
    const gain = Math.max(0, Math.floor(pending.gainCredits ?? 0));
    const gainResult =
      gain > 0
        ? credits(host.state, "corp", gain, {
            kind: "card_effect",
            sourceDefinitionId: pending.sourceDefinitionId,
            sourceCardId: pending.passedIceId,
            gainOrdinal: 1,
            reason: "passed_ice_return_to_hq",
          })
        : undefined;
    delete run.corpPostPassIceReturnToHq;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      returnedToHq: true,
      returnedCardDefinitionId: pending.sourceDefinitionId,
      ...(gainResult ? { gainedCredits: gainResult.creditedAmount } : {}),
      corpCreditsAfter: gainResult?.creditsAfter ?? host.state.corp.credits,
    };
    host.state.activeSide = "runner";
    host.access.finalizeDelayedSuccessfulRunAfterPassedIce(
      pending.passedIceId,
      legalAction,
    );
    return { handled: true, runContinues: true, stateChanged: true };
  }
  throw new Error("Die ICE-Lifecycle-Entscheidung ist ungueltig.");
}

function returnPassedIceToHq(
  host: RunMovementHost,
  iceId: CardInstanceId,
): void {
  const instance = host.cards.cardInstanceFor(iceId);
  if (isBoundTemporaryEncounterIce(host, iceId)) {
    const setAside = host.state.specialZones!.setAside;
    setAside.splice(setAside.indexOf(iceId), 1);
  } else if (instance.zone.zone === "serverIce") {
    const server = host.servers.mustServer(instance.zone.serverId);
    const index = server.ice.indexOf(iceId);
    if (index < 0) throw new Error("Das ICE liegt nicht mehr auf diesem Fort.");
    uninstallCorpInstalledCardToHq(host.state, iceId);
    return;
  } else {
    throw new Error("Das ICE ist nicht mehr installiert.");
  }
  delete instance.publiclyKnownInstallation;
  host.state.corp.hq.push(iceId);
  host.state.cardInstances[iceId] = {
    ...instance,
    zone: { side: "corp", zone: "hq" },
    rezzed: false,
    faceup: false,
  };
}

function isBoundTemporaryEncounterIce(
  host: RunMovementHost,
  iceId: CardInstanceId,
): boolean {
  const delayed = host.state.run?.delayedSuccessfulRun;
  if (delayed?.temporaryIceId !== iceId) return false;
  const instance = host.cards.cardInstanceFor(iceId);
  if (
    delayed.pendingMode !== "temporary_hq_ice_encounter" ||
    instance.zone.side !== "special" ||
    instance.zone.zone !== "set_aside" ||
    instance.rezzed ||
    !host.state.specialZones?.setAside.includes(iceId)
  )
    throw new Error(
      "Die temporäre ICE-Pass-Bindung passt nicht zur Set-aside-Zone.",
    );
  return true;
}

function fortPassFollowupsForPassedIce(
  host: RunMovementHost,
  server: CorpServer,
  passedIceId: CardInstanceId | undefined,
): Pick<
  RunState,
  "lastPassedIceId" | "postPassPayOrEndRun" | "corpPostPassIceReturnToHq"
> {
  if (!passedIceId) return {};
  const passedIce = host.state.cardInstances[passedIceId];
  const passedIceLifecycle =
    passedIce?.rezzed === true ||
    (passedIce?.zone.side === "special" &&
      passedIce.zone.zone === "set_aside" &&
      isBoundTemporaryEncounterIce(host, passedIceId))
      ? fortRunWindowImplementationForCard(
          host,
          passedIceId,
          "corp_return_passed_ice_to_hq",
        )
      : undefined;
  const payOrEndSources = server.root
    .filter((cardId) => {
      const instance = host.state.cardInstances[cardId];
      if (instance?.rezzed !== true) return false;
      const implementation = fortRunWindowImplementationForCard(
        host,
        cardId,
        "runner_pay_or_end_run_after_passing_ice_on_this_fort",
      );
      return Boolean(implementation);
    })
    .sort();
  const lifecycleFollowup = passedIceLifecycle
    ? {
        corpPostPassIceReturnToHq: {
          sourceCardInstanceId: passedIceId,
          sourceDefinitionId: host.cards.definitionFor(passedIceId).id,
          passedIceId,
          serverId: server.id,
          mode: passedIceLifecycle.mode,
          ...(passedIceLifecycle.paymentAmount !== undefined
            ? { paymentAmount: passedIceLifecycle.paymentAmount }
            : {}),
          ...(passedIceLifecycle.gainCredits !== undefined
            ? { gainCredits: passedIceLifecycle.gainCredits }
            : {}),
        },
      }
    : {};
  if (payOrEndSources.length === 0)
    return { lastPassedIceId: passedIceId, ...lifecycleFollowup };
  const amount = payOrEndSources.reduce((sum, cardId) => {
    const implementation = fortRunWindowImplementationForCard(
      host,
      cardId,
      "runner_pay_or_end_run_after_passing_ice_on_this_fort",
    );
    return sum + Math.max(0, Math.floor(implementation?.amount ?? 0));
  }, 0);
  if (amount <= 0) return { lastPassedIceId: passedIceId };
  return {
    lastPassedIceId: passedIceId,
    ...lifecycleFollowup,
    postPassPayOrEndRun: {
      sourceCardInstanceIds: payOrEndSources,
      sourceDefinitionIds: payOrEndSources.map(
        (cardId) => host.cards.definitionFor(cardId).id,
      ),
      passedIceId,
      serverId: server.id,
      amount,
    },
  };
}

function fortRunWindowImplementationForCard<
  K extends CardFortRunWindowImplementation["kind"],
>(
  host: RunMovementHost,
  cardId: CardInstanceId,
  kind: K,
): Extract<CardFortRunWindowImplementation, { kind: K }> | undefined {
  return cardImplementationForDefinitionId(
    host.cards.definitionFor(cardId).id,
  )?.fortRunWindows?.find(
    (window): window is Extract<CardFortRunWindowImplementation, { kind: K }> =>
      window.kind === kind,
  );
}

function markRunStartBypassAutoPass(
  host: RunMovementHost,
  passedIceId: CardInstanceId,
  legalAction: LegalAction | undefined,
): void {
  const run = mustRun(host.state);
  run.bypassedCurrentIce = true;
  if (!legalAction) return;
  const serverLabel = host.servers.publicServerLabel(run.attackedServerId);
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    runStartBypassAutoPassedIce: true,
    runStartBypassPassedIceDefinitionId:
      host.cards.definitionFor(passedIceId).id,
    serverId: run.attackedServerId,
    ...(serverLabel ? { serverLabel } : {}),
  };
}

function mustRun(state: GameState): ActiveRun {
  if (!state.run) throw new Error("Es läuft kein Run.");
  return state.run;
}

function mustArrayValue<T>(values: T[], index: number, message: string): T {
  const value = values[index];
  if (value === undefined) throw new Error(message);
  return value;
}
