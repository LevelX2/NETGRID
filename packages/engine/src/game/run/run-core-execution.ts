import type { RunPaymentAction } from "../payment/run-credit-receipt";
import { finishRunStart } from "./run-start-damage";
import { openRunnerRunCounterBypassAllocation } from "./runner-run-counter-bypass";
import { beginRunStartRootSupport } from "../install/corp-sysop-root-support";
import { rollRunnerCyberPsychosis } from "../turn/runner-cyber-psychosis";
import { applyInstalledRunnerCreditAdvances } from "./run-start-credit-advance";
import { beginCorpRunStartCounterRez } from "./corp-run-start-counter-rez";
import { openScoredRunStartTagToll } from "./scored-run-start-tag-toll";
import { openSparePartChoice } from "./successful-run-spare-part";
import { bindPreparedIceEncountersToRun } from "../../ability-engine/prepared-ice-encounters";
import {
  captureRunnerRunStartExposure,
  advanceRunnerRunStartExposure,
} from "./run-start-exposure";
import { captureRunStartOtherFortIceMoves } from "./run-start-other-fort-ice-move";
import { captureRunStartIceStrength } from "./run-start-ice-strength";
import type {
  CorpServer,
  GameState,
  LegalAction,
  RunState,
  ServerId,
} from "@netgrid/shared";
import {
  installedAccessBonusForServer,
  installedAccessBonusSourceDefinitionIdsForServer,
  type BreachStateHost,
} from "../access/breach-state";
import {
  enterAccessFromSuccessfulRun,
  type RunAccessTransitionHost,
} from "./run-access-transition";
import { approachOrEncounterIce, type RunMovementHost } from "./run-movement";
import { assertRunStartEligible } from "./run-start-eligibility";
import { loadRunScopedHostedCredits } from "../payment/run-scoped-hosted-credits";

export type StartRunOptions = Pick<
  RunState,
  | "freeTrashAccessZones"
  | "accessedIceInstallation"
  | "accessedCardTrashProhibitedBy"
  | "storedAccessTrashRunGrant"
  | "nontraceDamageBreakRestriction"
  | "cyberpunkBreach"
  | "grantBonusRunOnFinish"
  | "accessServerOverride"
  | "successfulRunEffectTargetServerId"
  | "successfulAttackedFortAccessBonus"
  | "successfulRunAllowedServers"
  | "encounterIceStrengthDelta"
  | "encounterIceBaseStrengthZeroSubtype"
  | "ignoreApSubroutinesAndNetCoreDamage"
  | "successfulRunServerOverride"
  | "successfulRunAccessReplacement"
  | "runnerCreditRepaymentsAtRunEnd"
  | "successfulRunFortIceStrengthReduction"
  | "conditionalAccessBonus"
  | "corpRezCostSurcharge"
  | "crewOccurrencePayout"
  | "successfulRunCreditLoss"
  | "successfulRunRunnerTagGain"
  | "successfulRunCorpDraw"
  | "successfulRunRunnerCreditGain"
  | "successfulRunArchiveService"
  | "successfulRunBeforeAccessCreditGain"
  | "successfulRunHardwareInstallMaxCost"
  | "lockSparePartOnRun"
  | "successfulRunReturnSparePart"
  | "successfulRunRequiresCorpCredits"
  | "successfulRunPrivateLookCount"
  | "successfulRunRdTopReorderCount"
  | "successfulRunArchivesMoveCount"
  | "successfulRunSourceCardId"
  | "successfulRunSourceDefinitionId"
  | "successfulRunSourceTitle"
  | "bypassFirstIceRemaining"
  | "rezLockedIceId"
  | "runTraceLinkBonus"
  | "runTraceLinkBonusSourceDefinitionId"
  | "runnerRunTemporaryCredits"
  | "testSpinTemporaryInstall"
  | "unpreventableCoreDamageAtRunEnd"
  | "secretSpendGuessRunAutoPassIceId"
  | "prohibitNoisyIcebreakers"
  | "eventApproachIceExposeBeforeRez"
  | "runnerCreditGainOnCorpRez"
  | "damagePreventionPool"
  | "badPublicityRunAftermath"
  | "activeSequence"
>;

export type RunCoreExecutionHost = {
  state: GameState;
  servers: {
    mustServer: (serverId: Exclude<ServerId, "new_remote">) => CorpServer;
  };
  turn: {
    ensureRunnerTurnFlags: () => NonNullable<GameState["runnerTurnFlags"]>;
  };
  access: {
    breachStateHost: () => BreachStateHost;
    runAccessTransitionHost: () => RunAccessTransitionHost;
  };
  run: {
    movementHost: () => RunMovementHost;
    startRunIceRepositionActionsAvailable: () => boolean;
    corpDuringRunCardImplementationLegalActions?: (
      state: GameState,
    ) => LegalAction[];
  };
  callbacks: {
    exposeRunStartTarget?: (
      state: GameState,
      action: LegalAction,
      sourceId: string,
      sourceDefinitionId: number,
      targetId: string,
    ) => void;
    beginRunnerRunStartOrdering: (
      state: GameState,
      legalAction?: LegalAction,
    ) => boolean;
    applyRunnerTraceCounterRunStartEffects: (
      state: GameState,
      legalAction?: LegalAction,
    ) => boolean;
    applyRunStartRandomStrengthBonus: (
      state: GameState,
      legalAction?: LegalAction,
    ) => void;
    openStartOfRunFortUtilityWindow: (
      state: GameState,
      legalAction?: LegalAction,
    ) => boolean;
  };
};

export function startRun(
  host: RunCoreExecutionHost,
  serverId: Exclude<ServerId, "new_remote">,
  pendingSuccessBonusCredits?: number,
  accessCount = 1,
  options?: StartRunOptions,
  legalAction?: RunPaymentAction,
): void {
  assertRequiredHostGroups(host);
  const { state } = host;
  assertRunStartEligible(state, serverId);
  const cyber = rollRunnerCyberPsychosis(state, serverId, legalAction);
  const server = host.servers.mustServer(cyber.actualServerId);
  const flags = host.turn.ensureRunnerTurnFlags();
  flags.runAttemptsThisTurn = (flags.runAttemptsThisTurn ?? 0) + 1;
  flags.runAttemptsThisGame = (flags.runAttemptsThisGame ?? 0) + 1;
  const breachHost = host.access.breachStateHost();
  const accessServerId = options?.accessServerOverride ?? server.id;
  const installedAccessBonus = installedAccessBonusForServer(
    breachHost,
    accessServerId,
  );
  const installedAccessBonusSourceDefinitionIds =
    installedAccessBonusSourceDefinitionIdsForServer(
      breachHost,
      accessServerId,
    );
  const baseAccessCount = Math.max(1, Math.floor(accessCount));
  const effectiveAccessCount = baseAccessCount + installedAccessBonus;
  state.phase = "run";
  state.activeSide = "runner";
  state.run = {
    runId: state.stateVersion + 1,
    ...(flags.currentRunnerActionOrdinal
      ? { runnerActionOrdinal: flags.currentRunnerActionOrdinal }
      : {}),
    attackedServerId: server.id,
    ...(cyber.quoteBoundary
      ? { cyberPsychosisQuoteBoundary: true as const }
      : {}),
    ...(options?.successfulRunAllowedServers
      ? {
          successfulRunAllowedServers:
            options.successfulRunAllowedServers.slice(),
        }
      : {}),
    ...(options?.ignoreApSubroutinesAndNetCoreDamage
      ? { ignoreApSubroutinesAndNetCoreDamage: true as const }
      : {}),
    ...(options?.encounterIceBaseStrengthZeroSubtype
      ? {
          encounterIceBaseStrengthZeroSubtype:
            options.encounterIceBaseStrengthZeroSubtype,
        }
      : {}),
    ...(options?.encounterIceStrengthDelta !== undefined
      ? { encounterIceStrengthDelta: options.encounterIceStrengthDelta }
      : {}),
    ...(options?.successfulRunEffectTargetServerId
      ? {
          successfulRunEffectTargetServerId:
            options.successfulRunEffectTargetServerId,
        }
      : {}),
    phase: "approach_ice",
    startOfRunIceRepositionOpen: true,
    ...(server.id === serverId && server.kind === "remote" && server.ice.length === 0
      ? { unprotectedDeclarationServerId: server.id }
      : {}),
    position: runStartPosition(server),
    brokenSubroutineIndexes: [],
    resolvedSubroutineIndexes: [],
    ignoredSubroutineIndexes: [],
    bartmossUsedBreakerIdsThisEncounter: [],
    blinkUsedSubroutinesByBreakerThisEncounter: {},
    successful: false,
    accessCount: effectiveAccessCount,
    ...(options?.successfulAttackedFortAccessBonus
      ? {
          successfulAttackedFortAccessBonus:
            options.successfulAttackedFortAccessBonus,
          successfulAttackedFortInitialInstalledBonus: installedAccessBonus,
        }
      : {}),
    ...(options?.cyberpunkBreach
      ? { cyberpunkBreach: { ...options.cyberpunkBreach } }
      : {}),
    ...(options?.accessedCardTrashProhibitedBy !== undefined
      ? { accessedCardTrashProhibitedBy: options.accessedCardTrashProhibitedBy }
      : {}),
    ...(options?.storedAccessTrashRunGrant
      ? { storedAccessTrashRunGrant: { ...options.storedAccessTrashRunGrant } }
      : {}),
    ...(options?.nontraceDamageBreakRestriction
      ? {
          nontraceDamageBreakRestriction: {
            ...options.nontraceDamageBreakRestriction,
          },
        }
      : {}),
    ...(options?.accessedIceInstallation
      ? { accessedIceInstallation: { ...options.accessedIceInstallation } }
      : {}),
    ...(options?.freeTrashAccessZones?.length
      ? { freeTrashAccessZones: options.freeTrashAccessZones.slice() }
      : {}),
    ...(options?.grantBonusRunOnFinish ? { grantBonusRunOnFinish: true } : {}),
    ...(options?.accessServerOverride
      ? { accessServerOverride: options.accessServerOverride }
      : {}),
    ...(options?.successfulRunServerOverride
      ? { successfulRunServerOverride: options.successfulRunServerOverride }
      : {}),
    ...(options?.runnerCreditRepaymentsAtRunEnd
      ? {
          runnerCreditRepaymentsAtRunEnd:
            options.runnerCreditRepaymentsAtRunEnd.map((entry) => ({
              ...entry,
            })),
        }
      : {}),
    ...(options?.successfulRunFortIceStrengthReduction
      ? {
          successfulRunFortIceStrengthReduction: {
            ...options.successfulRunFortIceStrengthReduction,
          },
        }
      : {}),
    ...(options?.successfulRunAccessReplacement
      ? {
          successfulRunAccessReplacement:
            options.successfulRunAccessReplacement,
        }
      : {}),
    ...(options?.conditionalAccessBonus
      ? {
          conditionalAccessBonus: {
            ...options.conditionalAccessBonus,
          },
        }
      : {}),
    ...(options?.crewOccurrencePayout
      ? { crewOccurrencePayout: { ...options.crewOccurrencePayout } }
      : {}),
    ...(options?.corpRezCostSurcharge
      ? {
          corpRezCostSurcharge: {
            ...options.corpRezCostSurcharge,
          },
        }
      : {}),
    ...(options?.successfulRunCreditLoss && options.successfulRunCreditLoss > 0
      ? { successfulRunCreditLoss: options.successfulRunCreditLoss }
      : {}),
    ...(options?.successfulRunRunnerTagGain &&
    options.successfulRunRunnerTagGain > 0
      ? { successfulRunRunnerTagGain: options.successfulRunRunnerTagGain }
      : {}),
    ...(options?.successfulRunCorpDraw && options.successfulRunCorpDraw > 0
      ? { successfulRunCorpDraw: options.successfulRunCorpDraw }
      : {}),
    ...(options?.successfulRunRunnerCreditGain &&
    options.successfulRunRunnerCreditGain > 0
      ? { successfulRunRunnerCreditGain: options.successfulRunRunnerCreditGain }
      : {}),
    ...(options?.successfulRunArchiveService
      ? {
          successfulRunArchiveService: {
            ...options.successfulRunArchiveService,
          },
        }
      : {}),
    ...(options?.successfulRunBeforeAccessCreditGain !== undefined
      ? {
          successfulRunBeforeAccessCreditGain:
            options.successfulRunBeforeAccessCreditGain,
        }
      : {}),
    ...(options?.successfulRunHardwareInstallMaxCost !== undefined
      ? {
          successfulRunHardwareInstallMaxCost:
            options.successfulRunHardwareInstallMaxCost,
        }
      : {}),
    ...(options?.lockSparePartOnRun
      ? { lockSparePartOnRun: true as const }
      : {}),
    ...(options?.successfulRunReturnSparePart !== undefined
      ? { successfulRunReturnSparePart: options.successfulRunReturnSparePart }
      : {}),
    ...(options?.successfulRunRequiresCorpCredits
      ? { successfulRunRequiresCorpCredits: true }
      : {}),
    ...(options?.successfulRunPrivateLookCount &&
    options.successfulRunPrivateLookCount > 0
      ? { successfulRunPrivateLookCount: options.successfulRunPrivateLookCount }
      : {}),
    ...(options?.successfulRunRdTopReorderCount !== undefined
      ? {
          successfulRunRdTopReorderCount:
            options.successfulRunRdTopReorderCount,
        }
      : {}),
    ...(options?.successfulRunArchivesMoveCount &&
    options.successfulRunArchivesMoveCount > 0
      ? {
          successfulRunArchivesMoveCount:
            options.successfulRunArchivesMoveCount,
        }
      : {}),
    ...(options?.successfulRunSourceCardId
      ? { successfulRunSourceCardId: options.successfulRunSourceCardId }
      : {}),
    ...(options?.successfulRunSourceDefinitionId
      ? {
          successfulRunSourceDefinitionId:
            options.successfulRunSourceDefinitionId,
        }
      : {}),
    ...(options?.successfulRunSourceTitle
      ? { successfulRunSourceTitle: options.successfulRunSourceTitle }
      : {}),
    ...(options?.rezLockedIceId
      ? { rezLockedIceId: options.rezLockedIceId }
      : {}),
    ...(options?.bypassFirstIceRemaining
      ? { bypassFirstIceRemaining: true }
      : {}),
    ...(options?.runTraceLinkBonus && options.runTraceLinkBonus > 0
      ? { runTraceLinkBonus: options.runTraceLinkBonus }
      : {}),
    ...(options?.runTraceLinkBonusSourceDefinitionId
      ? {
          runTraceLinkBonusSourceDefinitionId:
            options.runTraceLinkBonusSourceDefinitionId,
        }
      : {}),
    badPublicityCredits: state.corp.badPublicity,
    ...(options?.runnerRunTemporaryCredits
      ? {
          runnerRunTemporaryCredits: {
            ...options.runnerRunTemporaryCredits,
          },
        }
      : {}),
    ...(options?.testSpinTemporaryInstall
      ? {
          testSpinTemporaryInstall: {
            ...options.testSpinTemporaryInstall,
          },
        }
      : {}),
    ...(options?.unpreventableCoreDamageAtRunEnd
      ? {
          unpreventableCoreDamageAtRunEnd: {
            ...options.unpreventableCoreDamageAtRunEnd,
          },
        }
      : {}),
    ...(options?.secretSpendGuessRunAutoPassIceId
      ? {
          secretSpendGuessRunAutoPassIceId:
            options.secretSpendGuessRunAutoPassIceId,
        }
      : {}),
    ...(options?.prohibitNoisyIcebreakers
      ? { prohibitNoisyIcebreakers: true }
      : {}),
    ...(options?.eventApproachIceExposeBeforeRez
      ? { eventApproachIceExposeBeforeRez: true }
      : {}),
    ...(options?.runnerCreditGainOnCorpRez &&
    options.runnerCreditGainOnCorpRez > 0
      ? { runnerCreditGainOnCorpRez: options.runnerCreditGainOnCorpRez }
      : {}),
    ...(options?.damagePreventionPool
      ? { damagePreventionPool: { ...options.damagePreventionPool } }
      : {}),
    ...(options?.badPublicityRunAftermath
      ? { badPublicityRunAftermath: { ...options.badPublicityRunAftermath } }
      : {}),
    ...(options?.activeSequence
      ? {
          activeSequence: { ...options.activeSequence },
          ...(serverId !== server.id
            ? { activeSequenceRedirectedFromServerId: serverId }
            : {}),
        }
      : {}),
    ...(pendingSuccessBonusCredits ? { pendingSuccessBonusCredits } : {}),
  };
  if (legalAction) {
    const sequence = options?.activeSequence;
    if (sequence)
      legalAction.fortSequenceStart = {
        sourceDefinitionId: sequence.sourceDefinitionId,
        runId: state.run.runId,
        attemptedServerId: serverId,
        first: legalAction.type === "play_event",
        remaining: sequence.pendingServerIds.filter((id) => id !== serverId).length,
      };
    if (
      sequence ||
      (legalAction.type === "activated_card_ability" &&
        (legalAction.runEncounterProjectionQuote || legalAction.runnerPrepaidRunQuote)) ||
      (legalAction.type === "play_event" && legalAction.payload?.runnerEventRun === true) ||
      (legalAction.type === "resolve_choice" && legalAction.payload?.autoPassChosenIce === true) ||
      legalAction.resumedResourceRun ||
      legalAction.type === "start_run"
    )
      legalAction.cardRunStart = {
        runId: state.run.runId,
        declaredServerId: serverId,
        attackedServerId: server.id,
        accessServerOverride: accessServerId,
      };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      serverId: server.id,
      ...(cyber.abort ? { runnerJackedOut: true } : {}),
      baseAccessCount,
      installedAccessBonus,
      effectiveAccessCount,
      ...(installedAccessBonusSourceDefinitionIds.length > 0
        ? {
            installedAccessBonusSourceDefinitionIds:
              installedAccessBonusSourceDefinitionIds.join(","),
          }
        : {}),
    };
  }

  if (cyber.abort || cyber.quoteBoundary) {
    state.timingPoint = "run.approach_ice";
    if (cyber.abort)
      host.run.movementHost().cleanup.finishRun(false, legalAction);
    return;
  }
  applyInstalledRunnerCreditAdvances(
    state,
    flags.runAttemptsThisTurn,
    legalAction,
  );

  if (state.run.lockSparePartOnRun) {
    if (openSparePartChoice(state, true)) return;
    delete state.run.lockSparePartOnRun;
  }
  continueRunStart(host, legalAction);
}

export function continueRunStart(
  host: RunCoreExecutionHost,
  legalAction?: LegalAction,
) {
  const { state } = host;
  bindPreparedIceEncountersToRun(state);
  loadRunScopedHostedCredits(state, legalAction);
  if (beginCorpRunStartCounterRez(state, legalAction)) return;
  continueRunStartAfterScoredToll(host, legalAction);
}

export function continueRunStartAfterScoredToll(
  host: RunCoreExecutionHost,
  legalAction?: LegalAction,
): void {
  const { state } = host;
  if (beginRunStartRootSupport(state, legalAction)) return;
  if (openScoredRunStartTagToll(state, legalAction)) return;
  captureRunStartOtherFortIceMoves(state);
  captureRunStartIceStrength(state);
  captureRunnerRunStartExposure(state);
  if (host.callbacks.beginRunnerRunStartOrdering(state, legalAction)) return;
  const runStartDamageSuspended =
    host.callbacks.applyRunnerTraceCounterRunStartEffects(state, legalAction);
  finishRunStart(state,runStartDamageSuspended,()=>resumeRunAfterStartEffects(host, legalAction));
}

export function resumeRunAfterStartEffects(
  host: RunCoreExecutionHost,
  legalAction?: LegalAction,
): void {
  if (
    advanceRunnerRunStartExposure(
      host.state,
      legalAction,
      host.callbacks.exposeRunStartTarget,
    )
  )
    return;
  if (host.callbacks.openStartOfRunFortUtilityWindow(host.state, legalAction))
    return;
  enterRunStartApproach(host, legalAction);
}

export function enterRunStartApproach(
  host: RunCoreExecutionHost,
  legalAction?: LegalAction,
): void {
  const { state } = host;
  const run = state.run;
  if (!run) throw new Error("Die Run-Start-Fortsetzung hat keinen Run.");
  if (openRunnerRunCounterBypassAllocation(state, legalAction)) return;
  const server = host.servers.mustServer(run.attackedServerId);
  delete run.runStartInterventions;
  delete run.runStartIceMoveWindow;
  delete run.runStartIceStrengthWindow;
  run.position = runStartPosition(server);
  state.activeSide = "runner";
  // Start-window action producers must observe the approach timing before
  // availability is queried, including an already-rezzed first ICE.
  state.timingPoint = "run.approach_ice";
  if (run.position.kind === "ice") {
    const approachedIceId = mustArrayValue(
      server.ice,
      run.position.iceIndex,
      "Server has no approached ice.",
    );
    run.approachedIceId = approachedIceId;
    approachOrEncounterIce(
      host.run.movementHost(),
      approachedIceId,
      legalAction,
    );
  } else if (
    holdsEmptyWindows(state, "corp") ||
    host.run.startRunIceRepositionActionsAvailable()
  ) {
    run.startOfRunIceRepositionOpen = true;
    state.activeSide = "corp";
    return;
  } else if (openServerMovementWindowBeforeAccess(host, server.id)) {
    return;
  } else {
    delete run.startOfRunIceRepositionOpen;
    delete run.unprotectedDeclarationServerId;
    enterAccessFromSuccessfulRun(
      host.access.runAccessTransitionHost(),
      legalAction,
    );
  }
}

function openServerMovementWindowBeforeAccess(
  host: RunCoreExecutionHost,
  serverId: Exclude<ServerId, "new_remote">,
): boolean {
  const movementHost = host.run.movementHost();
  const hasCorpWindowActions =
    movementHost.rules.corpRunRootRezActionsAvailable() ||
    (host.run.corpDuringRunCardImplementationLegalActions?.(host.state)
      .length ?? 0) > 0;
  if (!hasCorpWindowActions) return false;
  const run = host.state.run;
  if (!run) return false;
  host.state.run = {
    ...run,
    phase: "movement",
    position: { kind: "server", serverId },
  };
  host.state.timingPoint = "run.jack_out_window";
  host.state.activeSide = "runner";
  return true;
}

function assertRequiredHostGroups(host: RunCoreExecutionHost): void {
  for (const group of [
    "state",
    "servers",
    "turn",
    "access",
    "run",
    "callbacks",
  ] as const) {
    if (!host[group])
      throw new Error(`RunCoreExecutionHost missing group: ${group}`);
  }
}

function runStartPosition(server: CorpServer): RunState["position"] {
  return server.ice.length > 0
    ? { kind: "ice", serverId: server.id, iceIndex: server.ice.length - 1 }
    : { kind: "server", serverId: server.id };
}

function mustArrayValue<T>(values: T[], index: number, message: string): T {
  const value = values[index];
  if (value === undefined) throw new Error(message);
  return value;
}
import { holdsEmptyWindows } from "../window-hold";
