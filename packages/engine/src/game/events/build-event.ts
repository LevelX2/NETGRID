import { applyPostPassPaymentDecision } from "./public-run-context";
import { actionCreditCost } from "../../mechanics/action-cost";
import { takeDamageLosses } from "../damage/damage-losses";
import {
  isForcedGripRevealEffect,
  privateForcedGripRevealReceipt,
  type ForcedGripRevealReceipt,
} from "./private-forced-grip-reveal";
import { printedDefinitionFor as definitionForEvent } from "../state/printed-card-definition";
import { publicRevealedStackInstallPart } from "./public-revealed-stack-install-context";
import { clickCostForAction } from "../payment/cost-quote";
import type { RunPaymentAction } from "../payment/run-credit-receipt";
import { publicAccessRigTrash } from "../access/rig-trash-receipt";
import { publicHardwareTrace } from "../trace/hardware-trace";
import { publicRunEndOutcome } from "../run/run-end-damage";
import { publicRunSpendLimitReceipts } from "../run/run-spend-limit-receipt";
import { publicFortSequenceResult } from "../run/fort-sequence-result";
import { publicStackInspectionContext } from "./public-stack-inspection-context";
import type { NativeStackInspectionReport } from "../../mechanics/chronicle-output-context";
import { bindPublicEventCards } from "./public-card-bindings";
import { concealedReferenceProjection } from "../view/concealed-references";
import { SUCCESSFUL_RUN_TAG_TOLL } from "../run/successful-run-tag-toll";
import { publicResourceSacrificeRemoteRunResult } from "../run/resource-sacrifice-remote-run";
import { storedAccessTrashPublicContext } from "./public-stored-access-trash-context";
import { runnerConnectionProgrammePublicContext } from "./public-runner-connection-programme";
import { publicAccessedIceInstallationResult } from "../access/accessed-ice-installation";
import { strengthMarkerRunPublicResult } from "../run/strength-marker-central-run";
import { archiveServicePublicEvent } from "../state/archive-service";
import { publicCorpHqDiscardReceipts } from "../counters/faceup-corp-hq-discards";
import { orderedProgramDepartureEffects } from "./public-ordered-program-host";
import { publicRunnerDeckHostContext } from "./public-runner-deck-host";
import { publicMaintenanceCompletion } from "./public-maintenance-completion";
import { publicNextApproachRezDiscountChanges } from "./public-next-approach-rez-discount-context";
import { publicIceReserveChanges } from "./public-ice-reserve-context";
import { publicProgramReserveChanges } from "./public-program-reserve-context";
import { publicIceMeasurementChanges } from "./public-ice-measurement-context";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { pendingCorpDrawPublicResultContext } from "../hidden-zone/corp-draw-public-result";
import {
  ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS,
  runnerMaintenancePayment,
  isChoiceSourceOf,
  isCardDefinitionId,
  CHRONICLE_START_SLOTS,
  readPublicChroniclePart,
  isRunnerPaymentWindowId,
  type CardInstanceId,
  type EventVisibilityClass,
  type GameEvent,
  type GameState,
  type LegalAction,
  type AbilityPayloadDiscriminatorField,
  type ActorActionReferences,
  type PlayerAction,
  type PublicEventPayload,
  type PublicResolvedGameEffect,
  type StateHash,
} from "@netgrid/shared";
import type { PublicContextForActionDependencies } from "../../public-context";
import { publicInstalledPositionContext } from "./public-installed-position-context";
import { publicBreakerContinuation } from "./public-breaker-continuation";
import { publicChoiceContext } from "./public-hosted-credit-withdrawal-context";
import {
  buildPublicAbilitySchemaContext,
  abilityPayloadDiscriminatorEntries,
} from "../../mechanics/public-payload-schema";
import { publicIcebreakerStrengthChanges } from "./public-icebreaker-strength-changes";
import {
  publicCounterMutationsForEvent,
} from "../../mechanics/public-counter-event-mutations";
import { publicResolvedTurnStartOrder } from "./public-choice-context";

export type BuildEventHost = {
  publicContext: {
    publicContextForAction: (
      state: GameState,
      legalAction: LegalAction,
      deps: PublicContextForActionDependencies,
    ) => Record<string, unknown>;
    deps: PublicContextForActionDependencies;
  };
  constants: {
    badPublicityLossThreshold: number;
  };
};

let defaultBuildEventHost: BuildEventHost | undefined;

export function configureBuildEventHost(
  host: BuildEventHost | undefined,
): BuildEventHost | undefined {
  const previous = defaultBuildEventHost;
  defaultBuildEventHost = host;
  return previous;
}

export function buildEvent(
  before: number,
  after: number,
  stateHashAfter: StateHash,
  previousState: GameState,
  state: GameState,
  legalAction: LegalAction,
  playerAction: PlayerAction,
  stackInspectionReports: readonly NativeStackInspectionReport[] = [],
): GameEvent {
  if (!defaultBuildEventHost)
    throw new Error("BuildEvent-Host ist nicht initialisiert.");
  return buildEventWithHost(
    defaultBuildEventHost,
    before,
    after,
    stateHashAfter,
    previousState,
    state,
    legalAction,
    playerAction,
    stackInspectionReports,
  );
}

export function buildEventWithHost(
  host: BuildEventHost,
  before: number,
  after: number,
  stateHashAfter: StateHash,
  previousState: GameState,
  state: GameState,
  legalAction: RunPaymentAction,
  playerAction: PlayerAction,
  stackInspectionReports: readonly NativeStackInspectionReport[] = [],
): GameEvent {
  const actor = legalAction.side;
  const publicEventType = publicEventTypeForAction(state, legalAction);
  const reveal = revealForPublicEvent(state, legalAction);
  // A prepaid activation has already spent its click. Ordinary and signed
  // starts leave it unspent while the Runner can still activate a bank.
  const awaitingRunCost =
    legalAction.payload?.runnerCostPenaltySupportWindowOpened === true &&
    state.runnerCostPenaltySupportWindow?.paymentContext === "runner_run_start" &&
    legalAction.runnerPrepaidRunQuote?.stage !== "activation";
  const actionUseContext = awaitingRunCost
    ? {}
    : publicActionUseContext(previousState, legalAction);
  // Public context is constructed after action resolution from already-public
  // payload data. Event building owns final PublicPayload assembly, while
  // public-context.ts remains read-only and free of state mutation.
  const actionContext = host.publicContext.publicContextForAction(
    state,
    legalAction,
    host.publicContext.deps,
  );
  applyPostPassPaymentDecision(previousState, state, legalAction, actionContext);
  const subroutinePayments = legalAction.runCreditPayments?.filter(payment => payment.purpose === "subroutine");
  if (subroutinePayments?.length) {
    const runId = previousState.run?.runId;
    if (runId === undefined || subroutinePayments.some(payment => payment.runId !== runId))
      throw Error("public_subroutine_payment_run_unbound");
    actionContext.subroutinePaymentRunId = runId;
  }
  const runEndOutcome = publicRunEndOutcome(state, actionContext);
  const visibilityClass = eventVisibilityForAction(legalAction, runEndOutcome?.runEndDamagePosition !== undefined);
  // A later public allocation may repeat the draw receipt without drawing.
  if (
    typeof actionContext.firstDamageDrawnCount === "number" &&
    actionContext.firstDamageDrawnCount >
      (previousState.pendingFirstDamageRewards?.drawing?.drawnCount ?? 0)
  )
    actionContext.hiddenZoneBarrier = true;
  const retiredAgendaOperations = (
    previousState.specialZones?.setAside ?? []
  ).flatMap((id) => {
    const before = previousState.cardInstances[id],
      after = state.cardInstances[id];
    const hostId = before?.scoredAgendaHostedOperation
      ? before.hostedOn
      : undefined;
    const agenda = hostId ? previousState.cardInstances[hostId] : undefined;
    const currentHost = hostId ? state.cardInstances[hostId] : undefined;
    if (
      !hostId ||
      !before ||
      !agenda ||
      !after?.faceup ||
      !state.corp.archives.includes(id) ||
      (state.corp.scoreArea.includes(hostId) &&
        currentHost?.controller === "corp")
    )
      return [];
    return [
      {
        agendaDefinitionId: agenda.definitionId,
        operationDefinitionId: before.definitionId,
      },
    ];
  });
  if (retiredAgendaOperations.length)
    actionContext.retiredAgendaHostedOperations = retiredAgendaOperations;
  Object.assign(
    actionContext,
    publicRunnerDeckHostContext(state, legalAction),
  );
  const turnStartOrderResolved = publicResolvedTurnStartOrder(
    previousState,
    legalAction,
  );
  if (turnStartOrderResolved)
    actionContext.turnStartOrderResolved = turnStartOrderResolved;
  if (legalAction.type === "set_hosted_credit_reservation") {
    const source = state.cardInstances[legalAction.source];
    if (!source)
      throw new Error("public_hosted_credit_reservation_source_missing");
    actionContext.sourceCardInstanceId = source.instanceId;
    actionContext.sourceDefinitionId = source.definitionId;
    actionContext.hostedCreditsReserved = source.hostedCreditsReserved === true;
    actionContext.hostedCreditsAfter = source.counters?.bit ?? 0;
  }
  const exchange =
    legalAction.runnerProgramSwapQuote ??
    previousState.pendingRunnerProgramSwap;
  if (
    exchange &&
    (legalAction.runnerProgramSwapQuote || !state.pendingRunnerProgramSwap)
  ) {
    const source = previousState.cardInstances[exchange.sourceCardId];
    const returned = previousState.cardInstances[exchange.returnedProgramId];
    const installed = state.cardInstances[exchange.programCardId];
    if (!source || !returned || !installed)
      throw Error("public_program_swap_binding_missing");
    actionContext.programSwapSourceDefinitionId = source.definitionId;
    if (exchange.returnedProgramId === exchange.programCardId) {
      actionContext.programSwapSameProgram = true;
      if (typeof legalAction.payload?.preventedTags === "number")
        actionContext.programSwapPreventedTags =
          legalAction.payload.preventedTags;
    }
    actionContext.returnedProgramDefinitionId = returned.definitionId;
    actionContext.programSwapStatus = state.pendingRunnerProgramSwap
      ? "installation_pending"
      : legalAction.runnerProgramSwapQuote
        ? "exchanged"
        : "installed";
    if (!state.pendingRunnerProgramSwap) {
      actionContext.installedProgramDefinitionId = installed.definitionId;
      actionContext.programSwapInstallCredits =
        legalAction.runnerProgramSwapQuote
          ? legalAction.runnerProgramSwapQuote.installCredits
          : actionCreditCost(previousState.pendingRunnerProgramSwap!.installAction);
    }
  }
  const approachDiscountChanges = publicNextApproachRezDiscountChanges(
    previousState,
    state,
    legalAction,
  );
  if (approachDiscountChanges.length)
    actionContext.nextApproachRezDiscountChanges = approachDiscountChanges;
  const measurementChanges = publicIceMeasurementChanges(
    previousState,
    state,
    legalAction,
  );
  if (measurementChanges.length)
    actionContext.iceMeasurementChanges = measurementChanges;
  const maintenanceChanges = publicMaintenanceCompletion(
    previousState,
    state,
    legalAction,
  );
  if (maintenanceChanges.length)
    actionContext.maintenanceCompletionChanges = maintenanceChanges;
  const iceReserveChanges = publicIceReserveChanges(
    previousState,
    state,
    legalAction,
  );
  if (iceReserveChanges.length)
    actionContext.iceReserveChanges = iceReserveChanges;
  const reserveChanges = publicProgramReserveChanges(
    previousState,
    state,
    legalAction,
  );
  if (reserveChanges.length)
    actionContext.programReserveChanges = reserveChanges;
  Object.assign(actionContext, pendingCorpDrawPublicResultContext(state));
  const inspectionContext = publicStackInspectionContext(previousState, state, legalAction, stackInspectionReports);
  let forcedGripReveals: ForcedGripRevealReceipt[] | undefined;
  let resolvedEffects: PublicResolvedGameEffect[] | undefined =
    legalAction.resolvedEffects?.map((effect, effectId) => {
      if (isForcedGripRevealEffect(effect)) {
        (forcedGripReveals ??= []).push(
          privateForcedGripRevealReceipt(previousState, state, effect, effectId),
        );
      }
      return { ...effect, effectId };
    });
  for (const effect of orderedProgramDepartureEffects(previousState, state)) {
    resolvedEffects ??= [];
    resolvedEffects.push({ ...effect, effectId: resolvedEffects.length });
  }
  for (const change of publicIcebreakerStrengthChanges(previousState, state)) {
    resolvedEffects ??= [];
    resolvedEffects.push({ ...change, effectId: resolvedEffects.length });
  }
  // Success can precede a choice or end the run in this very transition.
  if (
    state.lastSuccessfulRunId !== undefined &&
    state.lastSuccessfulRunId !== previousState.lastSuccessfulRunId
  )
    actionContext.runBecameSuccessful = true;
  // A run started through a card can end in this same transition.
  const startedRun = legalAction.cardRunStart ??
    (state.run && state.run.runId !== previousState.run?.runId
      ? state.run
      : undefined);
  if (legalAction.fortSequenceStart) {
    actionContext.fortSequenceStart = legalAction.fortSequenceStart;
    if (legalAction.fortSequenceStart.first) actionContext.runnerEventRun = true;
  }
  const sequenceResult = publicFortSequenceResult(state);
  if (sequenceResult) actionContext.fortSequenceResult = sequenceResult;
  const offer = state.runnerTurnFlags?.runEndBonusRun;
  if (offer?.openedAtStateVersion === after)
    actionContext.runEndBonusRunOfferDefinitionId = offer.sourceDefinitionId;
  if (legalAction.type === "trigger_ability" &&
      (legalAction.payload?.runnerAbility === "decline_optional_bonus_run" ||
       legalAction.payload?.runnerAbility === "decline_successful_run_extra_run")) {
    const flags = previousState.runnerTurnFlags;
    const sourceDefinitionId = flags?.runEndBonusRun?.sourceDefinitionId ?? flags?.maintenanceBonusRunSource;
    if (sourceDefinitionId === undefined) throw Error("public_bonus_run_decline_source_missing");
    actionContext.bonusRunDecline = {
      sourceDefinitionId, afterRun: flags?.runEndBonusRun !== undefined,
    } satisfies PublicEventPayload["bonusRunDecline"];
  }
  if (startedRun) {
    actionContext.serverId = startedRun.attackedServerId;
    actionContext.abilityFamily = "run-access";
    actionContext.effectKind = "run";
    const ended = legalAction.cardRunStart && state.run?.runId !== startedRun.runId;
    if (legalAction.type === "start_run" && ended) actionContext.result = "ended";
    if (legalAction.type === "start_run" && legalAction.payload?.optionalBonusRun === true) {
      const source = legalAction.payload.bonusRunSource;
      if (!isCardDefinitionId(source)) throw Error("public_bonus_run_source_missing");
      actionContext.optionalBonusRunSourceDefinitionId = source;
    }
    if (legalAction.type !== "start_run") {
      resolvedEffects ??= [];
      resolvedEffects.push({
        effectId: resolvedEffects.length,
        kind: "start_run",
        visibility: "public",
        side: "runner",
        runId: startedRun.runId,
        ...(ended ? { endedRun: true } : {}),
        ...(legalAction.runnerPrepaidRunQuote
          ? { sourceDefinitionId: legalAction.runnerPrepaidRunQuote.sourceDefinitionId }
          : {}),
        ...(legalAction.type === "activated_card_ability" &&
        legalAction.runEncounterProjectionQuote &&
        typeof legalAction.payload?.runActivationCreditsPaid === "number"
          ? {
              sourceDefinitionId: legalAction.runEncounterProjectionQuote.sourceDefinitionId,
              paidCredits: legalAction.payload.runActivationCreditsPaid,
              ...(legalAction.payload.sourceTrashed === true
                ? { sourceTrashed: true }
                : {}),
            }
          : {}),
        serverId: startedRun.attackedServerId,
        accessServerId:
          startedRun.accessServerOverride ?? startedRun.attackedServerId,
      });
    }
  }
  if (legalAction.type === "resolve_choice" && legalAction.passIceProgramTrash && previousState.run)
    actionContext.serverId = previousState.run.attackedServerId;
  if (
    previousState.run &&
    ["access_card", "trash_accessed_card", "steal_agenda"].includes(
      legalAction.type,
    )
  ) {
    actionContext.serverId =
      previousState.run.breach?.serverId ??
      previousState.run.accessServerOverride ??
      previousState.run.attackedServerId;
  }
  if (
    legalAction.type === "jack_out" &&
    previousState.run &&
    !state.run &&
    previousState.runner.rig.programs.length
  ) {
    // The price and a pending program loss are independent subroutines.
    const run = previousState.run;
    const sources = [];
    if (run.activeIceProgramTrashPendingPassedIceId && run.activeIceProgramTrashSourceIceId)
      sources.push(previousState.cardInstances[run.activeIceProgramTrashSourceIceId]!.definitionId);
    for (const id of run.passRezzedIceProgramTrashPending?.remainingModifierIds ?? []) {
      const modifier = run.passRezzedIceProgramTrashModifiers?.find(
        (entry) => entry.modifierId === id,
      );
      if (!modifier) throw Error("jack_out_program_trash_modifier_missing");
      sources.push(modifier.sourceDefinitionId);
    }
    if (sources.length) actionContext.jackOutAvoidedProgramTrashDefinitionIds = sources;
  }
  const installedPositionContext = publicInstalledPositionContext(
    previousState,
    state,
    legalAction,
  );
  const counterMutations = publicCounterMutationsForEvent(
    previousState,
    state,
    legalAction,
  );
  const creditChanges = (["corp", "runner"] as const).flatMap((side) => {
    const before = previousState[side].credits;
    const after = state[side].credits;
    return before === after ? [] : [{ side, before, after }];
  });
  const maintenancePayment = runnerMaintenancePayment(legalAction);
  // A reserve already reports the final pool amount with the counter debit.
  // Other ordinary repairs pay the bound price even without a hosted offer.
  const poolRepair =
    legalAction.type === "repair_card" &&
    !maintenancePayment &&
    !maintenanceChanges.some((change) => change.status === "reserve");
  const normalMaintenancePayment: PublicEventPayload["normalMaintenancePayment"] =
    maintenancePayment
      ? {
          poolCredits: maintenancePayment.poolCredits,
          sources: maintenancePayment.sources.map((payment) => {
            const before = previousState.cardInstances[payment.sourceCardId]!;
            const after = state.cardInstances[payment.sourceCardId]!;
            if (
              !before?.faceup ||
              before.controller !== "runner" ||
              before.definitionId !== payment.definitionId ||
              !after
            )
              throw Error("public_maintenance_payment_source_invalid");
            return {
              ...payment,
              definitionId: before.definitionId,
              remaining: after.counters?.bit ?? 0,
              trashed:
                after.zone.side === "runner" && after.zone.zone === "heap",
            };
          }),
        }
      : poolRepair
        ? { poolCredits: legalAction.costs[0]!.credits!, sources: [] }
        : undefined;
  const publicPayload: PublicEventPayload = {
    actor,
    actionType: publicEventType,
    label: publicLabel(legalAction),
    ...actionUseContext,
    ...runnerCostPenaltySupportEventContext(previousState, state, legalAction),
    ...actionContext,
    ...(legalAction.passIceProgramTrash && { passIceProgramTrash: legalAction.passIceProgramTrash }),
    ...runnerConnectionProgrammePublicContext(legalAction),
    ...archiveServicePublicEvent(previousState, state, legalAction),
    ...publicCorpHqDiscardReceipts(state),
    ...publicRunSpendLimitReceipts(state),
    ...runEndOutcome,
    ...publicHardwareTrace(previousState, state, legalAction),
    ...publicAccessRigTrash(state),
    ...strengthMarkerRunPublicResult(legalAction),
    ...publicResourceSacrificeRemoteRunResult(legalAction),
    ...storedAccessTrashPublicContext(legalAction),
    ...publicAccessedIceInstallationResult(state, legalAction),
    ...publicChoiceContext(previousState, state, legalAction),
    ...publicBreakerContinuation(
      previousState, state, legalAction, host.publicContext.deps,
    ),
    ...installedPositionContext,
    ...publicCorpZoneObservations(
      previousState,
      state,
      legalAction,
      actionContext.serverId === "hq" &&
        installedPositionContext.installPlacement !== "root",
    ),
    ...buildPublicAbilitySchemaContext(
      legalAction.type,
      legalAction.payload,
      actionContext,
      visibilityClass,
    ),
    ...(normalMaintenancePayment ? { normalMaintenancePayment } : {}),
    ...(counterMutations.length > 0 ? { counterMutations } : {}),
    ...(creditChanges.length > 0 ? { creditChanges } : {}),
    ...(resolvedEffects ? { resolvedEffects } : {}),
    ...(legalAction.publicVisibilityTransitions?.length
      ? {
          publicVisibilityTransitions: legalAction.publicVisibilityTransitions,
        }
      : {}),
    ...reveal,
  };
  if (inspectionContext.chronicleParts && inspectionContext.stackInspectionResults) {
    publicPayload.stackInspectionResults = inspectionContext.stackInspectionResults;
    publicPayload.chronicleParts = [...(publicPayload.chronicleParts ?? []), ...inspectionContext.chronicleParts]
      .sort((left,right) => left.originStateVersion - right.originStateVersion);
  }
  const revealedStackInstallPart = publicRevealedStackInstallPart(state, legalAction);
  if (revealedStackInstallPart) publicPayload.chronicleParts = [...(publicPayload.chronicleParts ?? []), revealedStackInstallPart]
    .sort((left,right) => left.originStateVersion - right.originStateVersion || left.startId - right.startId);
  const gripReturn=legalAction.runnerGripReturnChronicle;
  if(gripReturn){
    const {cursor,receipt,sourceDefinitionId}=gripReturn;
    const part=readPublicChroniclePart({originStateVersion:cursor.originStateVersion,startId:cursor.startId,step:cursor.step,owner:"runner",sourceDefinitionId,status:"completed",receipt});
    if(!part||cursor.startId!==CHRONICLE_START_SLOTS.runnerGripReturn||cursor.step!==0||cursor.lastReportedStateVersion!==state.stateVersion||cursor.originStateVersion!==state.stateVersion)throw Error("public_runner_grip_return_invalid");
    publicPayload.runnerGripReturnLocal={sourceDefinitionId,originStateVersion:cursor.originStateVersion,step:0,turnSerial:state.turnSerial!,receipt};
    publicPayload.chronicleParts=[...(publicPayload.chronicleParts??[]),part].sort((a,b)=>a.originStateVersion-b.originStateVersion||a.startId-b.startId);
  }
  const recovery=legalAction.corpArchivesRecoveryChronicle;
  if(recovery){
    const {cursor,receipt,sourceDefinitionId}=recovery;
    const part=readPublicChroniclePart({originStateVersion:cursor.originStateVersion,startId:cursor.startId,step:cursor.step,owner:"corp",sourceDefinitionId,status:receipt.phase==="opened"?"open":"completed",receipt});
    if(!part||cursor.startId!==CHRONICLE_START_SLOTS.corpArchivesRecovery||cursor.lastReportedStateVersion!==state.stateVersion||cursor.originStateVersion+cursor.step!==state.stateVersion)throw Error("public_archives_recovery_invalid");
    publicPayload.corpArchivesRecoveryPhase=receipt.phase;
    publicPayload.corpArchivesRecoveryLocal={sourceDefinitionId,originStateVersion:cursor.originStateVersion,step:cursor.step,turnSerial:state.turnSerial!,receipt};
    publicPayload.chronicleParts=[...(publicPayload.chronicleParts??[]),part].sort((a,b)=>a.originStateVersion-b.originStateVersion||a.startId-b.startId);
  }
  const temporary=legalAction.temporaryProgramInstallChronicle;
  if(temporary){
    const {cursor,receipt,sourceDefinitionId}=temporary;
    const completed=receipt.phase==="installed"||receipt.phase==="returned";
    const part=readPublicChroniclePart({originStateVersion:cursor.originStateVersion,startId:cursor.startId,step:cursor.step,owner:"runner",sourceDefinitionId,status:completed?"completed":"open",receipt});
    if(!part||cursor.startId!==CHRONICLE_START_SLOTS.temporaryProgramInstall||cursor.lastReportedStateVersion!==state.stateVersion||cursor.originStateVersion+cursor.step!==state.stateVersion)throw Error("public_temporary_program_install_invalid");
    if(!completed && (state.pendingChoice?.temporaryProgramInstallOrigin?.sourceDefinitionId!==sourceDefinitionId||state.pendingChoice.temporaryProgramInstallChronicle?.step!==cursor.step))throw Error("public_temporary_program_install_unbound");
    publicPayload.temporaryProgramInstallPhase=receipt.phase;
    publicPayload.temporaryProgramInstallLocal={sourceDefinitionId,originStateVersion:cursor.originStateVersion,step:cursor.step,turnSerial:state.turnSerial!,receipt};
    if(receipt.phase!=="returned") publicPayload.sourceDefinitionId=sourceDefinitionId;
    publicPayload.chronicleParts=[...(publicPayload.chronicleParts??[]),part].sort((a,b)=>a.originStateVersion-b.originStateVersion||a.startId-b.startId);
  }
  const direct=legalAction.directStackInstallChronicle;
  if(direct) {
    const {cursor,receipt,sourceDefinitionId}=direct;
    const part=readPublicChroniclePart({originStateVersion:cursor.originStateVersion,startId:cursor.startId,step:cursor.step,owner:"runner",sourceDefinitionId,status:receipt.phase==="installed"||receipt.phase==="unavailable"?"completed":"open",receipt});
    if (!part || cursor.startId!==CHRONICLE_START_SLOTS.directStackInstall || cursor.lastReportedStateVersion!==state.stateVersion || cursor.originStateVersion+cursor.step!==state.stateVersion) throw Error("public_direct_stack_install_chronicle_invalid");
    if(receipt.phase==="target" && (state.pendingChoice?.kind!=="select_option" || state.pendingChoice.directStackInstallOrigin?.sourceDefinitionId!==sourceDefinitionId || !state.pendingChoice.directStackInstallSelection)) throw Error("public_direct_stack_install_target_unbound");
    if(receipt.phase==="memory" && (state.pendingChoice?.kind!=="select_cards" || state.pendingChoice.directStackInstallOrigin?.sourceDefinitionId!==sourceDefinitionId || !state.pendingChoice.directStackInstallSelection)) throw Error("public_direct_stack_install_memory_unbound");
    publicPayload.directStackInstallPhase=receipt.phase;
    // This local receipt is emitted by the same native owner that resolved
    // the action, not reconstructed from the public narrative or balance.
    publicPayload.directStackInstallLocal=receipt.installCost==="heap_discount"?{
      sourceDefinitionId,originStateVersion:cursor.originStateVersion,turnSerial:state.turnSerial!,step:cursor.step,
      installCost:receipt.installCost,phase:receipt.phase,receipt,
    }:{
      sourceDefinitionId,originStateVersion:cursor.originStateVersion,turnSerial:state.turnSerial!,step:cursor.step,
      installCost:receipt.installCost,phase:receipt.phase,
      ...(cursor.step===0&&{paidCredits:receipt.paidCredits,paidClicks:receipt.paidClicks}),
      ...(receipt.phase==="selection"&&receipt.uninstalledDefinitionIds&&{uninstalledDefinitionIds:receipt.uninstalledDefinitionIds,preShuffled:receipt.preShuffled}),
      ...(receipt.phase==="installed"&&{installCredits:receipt.creditsPaid}),
      ...((receipt.phase==="installed"||receipt.phase==="unavailable")&&receipt.reserveSpent!==undefined&&{reserveSpent:receipt.reserveSpent,reserveReturned:receipt.reserveReturned}),
    };
    if(receipt.phase==="target")publicPayload.directStackInstallTargetPending=true;
    publicPayload.sourceDefinitionId=sourceDefinitionId;
    if(cursor.step===0) {
      publicPayload.directStackInstallPaidCredits=legalAction.payload?.directStackInstallPaidCredits;
      publicPayload.directStackInstallPaidClicks=legalAction.payload?.directStackInstallPaidClicks;
    }
    publicPayload.chronicleParts=[...(publicPayload.chronicleParts??[]),part].sort((a,b)=>a.originStateVersion-b.originStateVersion||a.startId-b.startId);
  }
  const purge=legalAction.agendaPurgeChronicle;
  if (purge) {
    const {cursor,receipt,sourceDefinitionId}=purge;
    const part=readPublicChroniclePart({originStateVersion:cursor.originStateVersion,startId:cursor.startId,step:cursor.step,owner:"corp",sourceDefinitionId,status:receipt.phase==="resolved"?"completed":"open",receipt});
    if (!part || cursor.startId!==CHRONICLE_START_SLOTS.agendaPurge || cursor.lastReportedStateVersion!==state.stateVersion || cursor.originStateVersion+cursor.step!==state.stateVersion) throw Error("public_agenda_purge_chronicle_invalid");
    publicPayload.agendaPurgeChroniclePhase=receipt.phase;
    publicPayload.agendaPurgeChronicleSourceDefinitionId=sourceDefinitionId;
    publicPayload.sourceDefinitionId=sourceDefinitionId;
    if (receipt.phase==="resolved") {
      const entries=receipt.results.filter(r=>r.kind!=="trashed");
      publicPayload.agendaPurgeInstalledPositions=entries.map(r=>({revealIndex:r.revealIndex,serverId:r.serverId,...(r.kind==="installed"&&{position:r.position})}));
      publicPayload.agendaPurgePayment={installCreditsPaid:entries.reduce((n,r)=>n+r.installCreditsPaid,0),rezAdditionalCreditsPaid:entries.reduce((n,r)=>n+r.rezAdditionalCreditsPaid,0),rezAgendaPointsPaid:entries.reduce((n,r)=>n+r.rezAgendaPointsPaid,0)};
    }
    publicPayload.chronicleParts=[...(publicPayload.chronicleParts ?? []),part].sort((a,b)=>a.originStateVersion-b.originStateVersion||a.startId-b.startId);
  }
  // Execution discriminators may reach this point through actionContext so the
  // normalized ability metadata can be derived. They are not part of the
  // public contract: Chronicle, replay and AI consume `abilityId` instead.
  for (const field of ABILITY_PAYLOAD_DISCRIMINATOR_FIELDS) {
    delete publicPayload[field];
  }
  // Actor-private action quotes are never public event context.
  delete publicPayload.corpTemporaryIceStrengthPulseQuoteJson;
  delete publicPayload.runnerCostPenaltySupportOpeningCreditAmount;
  if (state.gameEndReason === "bad_publicity_7") {
    publicPayload.badPublicityThreshold =
      host.constants.badPublicityLossThreshold;
    publicPayload.corpBadPublicityBefore = previousState.corp.badPublicity;
    publicPayload.corpBadPublicityAfter = state.corp.badPublicity;
    publicPayload.sourceVisibility =
      publicPayload.sourceVisibility === "redacted" ? "redacted" : "public";
    if (publicPayload.sourceVisibility === "redacted") {
      delete publicPayload.sourceCardDefinitionId;
      delete publicPayload.sourceDefinitionId;
      delete publicPayload.sourceTitle;
      publicPayload.redactedKind = "hidden_resource_source";
    }
  }
  const priorChoice = previousState.pendingChoice;
  // These private command keys embed physical card IDs. Their public
  // receipts identify the affected sources independently.
  if (
    legalAction.type === "resolve_choice" &&
    (isChoiceSourceOf(priorChoice?.source, "trace_runner_bid_payment") ||
      isChoiceSourceOf(priorChoice?.source, "scored_agenda.start_draw_choice") ||
      publicPayload.hostedCreditWithdrawal?.resolved !== undefined)
  )
    delete publicPayload.choiceId;
  // The public toll receipt must name the same event-time source as its
  // public pending choice, not the physical card key in the native command.
  if (
    legalAction.type === "resolve_choice" &&
    priorChoice?.source === SUCCESSFUL_RUN_TAG_TOLL &&
    publicPayload.choiceId !== undefined
  ) {
    const run = previousState.run;
    const toll = run?.successfulRunTagTolls?.[0];
    const nativeSource = priorChoice.sourceCardInstanceId;
    if (
      actor !== "runner" ||
      playerAction.side !== "runner" ||
      priorChoice.side !== "runner" ||
      priorChoice.visibility !== "public" ||
      priorChoice.stateVersion !== previousState.stateVersion ||
      legalAction.expiresAtStateVersion !== previousState.stateVersion ||
      !run?.successful ||
      !toll ||
      !nativeSource ||
      toll.sourceCardId !== nativeSource ||
      toll.sourceDefinitionId !== priorChoice.sourceCardDefinitionId ||
      priorChoice.choiceId !== `${SUCCESSFUL_RUN_TAG_TOLL}:${run.runId}:${nativeSource}` ||
      legalAction.payload?.choiceId !== priorChoice.choiceId ||
      publicPayload.choiceId !== priorChoice.choiceId
    )
      throw Error("public_successful_run_tag_toll_receipt_binding_invalid");
    publicPayload.choiceId = concealedReferenceProjection(
      previousState, "runner", undefined, true,
    )(priorChoice.choiceId);
  }
  const controlledSource = legalAction.type === "activated_card_ability" &&
    previousState.cardInstances[legalAction.source]?.owner === (actor === "corp" ? "runner" : "corp")
    ? legalAction.source : undefined;
  const { owners, source } = bindPublicEventCards(
    previousState, state, publicPayload, controlledSource,
  );
  const other = actor === "corp" ? "runner" : "corp";
  const forcedGripRevealReceipt = forcedGripReveals ? { forcedGripReveals } : {};
  // A Corp reaction can open a Runner payment window. The origin belongs
  // to the paying Runner, not to the actor that opened the window.
  const runnerPaymentOrigin =
    publicPayload.runnerCostPenaltySupportWindowOpened === true
      ? state.runnerCostPenaltySupportWindow?.originalActionId
      : undefined;
  const runnerDamageLosses = takeDamageLosses(state);
  const runnerReceipts = {
    ...(runnerPaymentOrigin !== undefined ? { paymentOriginActionId: runnerPaymentOrigin } : {}),
    ...(runnerDamageLosses ? { runnerDamageLosses } : {}),
  };
  return {
    eventId: after + 1,
    type: publicEventType,
    stateVersionBefore: before,
    stateVersionAfter: after,
    turnSerial: Math.max(0, Math.floor(state.turnSerial ?? 0)),
    stateHashAfter,
    visibilityClass,
    publicPayload,
    privatePayload: {
      ...(owners[other] ||
      (other === "runner" && (runnerPaymentOrigin !== undefined || runnerDamageLosses)) || forcedGripReveals
        ? {
            [other]: {
              ...(owners[other] ? { ownerBindings: owners[other] } : {}),
              ...(other === "runner" ? runnerReceipts : {}),
              ...forcedGripRevealReceipt,
            },
          }
        : {}),
      [actor]: {
        ...(owners[actor] ? { ownerBindings: owners[actor] } : {}),
        ...(source ? { controlledSource: source } : {}),
        action: playerAction,
        legalAction,
        actorReferences: actorActionReferences(previousState, legalAction, playerAction),
        ...(actor === "runner" ? runnerReceipts : {}),
        ...forcedGripRevealReceipt,
      },
    },
  };
}

// Keep native selections for replay. A later view cannot reconstruct the
// reference of a card that left the board or the current access in this action.
function actorActionReferences(
  before: GameState,
  action: LegalAction,
  command: PlayerAction,
): ActorActionReferences {
  const { source, choiceRequirements, executionParameters } = action;
  const { selectedChoices, selectedTargets } = command;
  if (
    !choiceRequirements?.length && !executionParameters &&
    !selectedTargets && !selectedChoices &&
    (source === "game_rule" || source === "basic_action" ||
      before.cardInstances[source]?.owner === action.side)
  ) return { source };
  const project = concealedReferenceProjection(before, action.side);
  return project({
    source,
    ...(choiceRequirements?.length ? { choiceRequirements } : {}),
    ...(executionParameters ? { executionParameters } : {}),
    ...(executionParameters && action.payload ? { payload: action.payload } : {}),
    ...(selectedChoices ? { selectedChoices } : {}),
    ...(selectedTargets ? { selectedTargets } : {}),
  });
}

function publicCorpZoneObservations(
  previous: GameState,
  current: GameState,
  action: LegalAction,
  accessesHqHand: boolean,
): Pick<
  PublicEventPayload,
  | "corpHqCountBefore"
  | "corpHqCountAfter"
  | "corpRdDrawnToHqCount"
  | "corpRdDrawOrderUnresolved"
> & { amount?: number } {
  const before = previous.corp.hq.length;
  const after = current.corp.hq.length;
  const hqObservation =
    before !== after || (action.type === "access_card" && accessesHqHand)
      ? { corpHqCountBefore: before, corpHqCountAfter: after }
      : {};
  if (
    action.side !== "corp" ||
    (action.type !== "draw_card" && action.type !== "mandatory_draw")
  ) {
    return hqObservation;
  }
  const priorRd = previous.corp.rd;
  const currentRd = current.corp.rd;
  const removed = priorRd.length - currentRd.length;
  const currentHq = new Set(current.corp.hq);
  const prefixReachedHq =
    !previous.pendingCorpDraw &&
    !current.pendingCorpDraw &&
    removed >= 0 &&
    currentRd.every((cardId, index) => cardId === priorRd[removed + index]) &&
    priorRd.slice(0, removed).every((cardId) => currentHq.has(cardId));
  return prefixReachedHq
    ? {
        ...hqObservation,
        corpRdDrawnToHqCount: removed,
        ...(action.type === "draw_card" && { amount: removed }),
      }
    : { ...hqObservation, corpRdDrawOrderUnresolved: true };
}

function runnerCostPenaltySupportEventContext(
  previousState: GameState,
  state: GameState,
  legalAction: LegalAction,
): Record<string, unknown> {
  if (legalAction.payload?.runnerCostPenaltySupportWindowOpened !== true) {
    const prior = previousState.runnerCostPenaltySupportWindow;
    if (
      (prior?.paymentContext === "runner_run_start" ||
        (prior?.paymentContext === "runner_run" &&
          (legalAction.type === "jack_out" ||
            previousState.run?.pendingEncounterEntryIceId !== undefined))) &&
      legalAction.payload?.runnerCostPenaltySupportWindowClosed === true
    )
      return { runnerCostPenaltySupportWindowId: prior.windowId };
    return {};
  }
  const windowId = legalAction.payload.runnerCostPenaltySupportWindowId;
  if (!isRunnerPaymentWindowId(windowId)) {
    throw new Error(
      "Runner-Kostenfenster benötigt eine öffentliche Window-ID.",
    );
  }
  const window = state.runnerCostPenaltySupportWindow;
  if (!window || window.windowId !== windowId)
    throw new Error(
      "Das geöffnete Runner-Kostenfenster hat keine aktuelle Zustandsbindung.",
    );
  return {
    runnerCostPenaltySupportWindowOpened: true,
    runnerCostPenaltySupportWindowId: windowId,
  };
}

function publicEventTypeForAction(
  state: GameState,
  legalAction: LegalAction,
): string {
  if (
    legalAction.payload?.corpIceRezPaymentChoiceOpened === true &&
    legalAction.type === "rez_ice"
  )
    return "choice_opened";
  if (legalAction.payload?.corpIceRezPaymentCompleted === true)
    return "rez_ice";
  if (legalAction.type !== "rez_ice") return legalAction.type;
  const cardId = legalAction.payload?.cardId;
  if (typeof cardId !== "string" || !state.cardInstances[cardId])
    return legalAction.type;
  return definitionForEvent(state, cardId).type === "ice"
    ? "rez_ice"
    : "rez_card";
}

export function eventVisibilityForAction(
  legalAction: LegalAction,
  runEndDamage = false,
): EventVisibilityClass {
  if (
    legalAction.payload?.corpIceRezPaymentChoiceOpened === true &&
    legalAction.type === "rez_ice"
  )
    return "private_to_side";
  if (
    legalAction.type === "move_to_set_aside" ||
    legalAction.type === "move_to_removed_from_game" ||
    legalAction.type === "return_from_set_aside"
  ) {
    return legalAction.payload?.specialZoneVisibility === "public"
      ? "public"
      : "hidden_info_barrier";
  }
  if (legalAction.type === "change_card_control") {
    const visibility = legalAction.payload?.controlChangeVisibility;
    return visibility === "hidden_info_barrier" ||
      visibility === "private_to_side" ||
      visibility === "replay_only" ||
      visibility === "public"
      ? visibility
      : "public";
  }
  if (legalAction.type === "resolve_choice") {
    const choiceVisibility = legalAction.payload?.choiceVisibility;
    return choiceVisibility === "hidden_info_barrier" ||
      choiceVisibility === "private_to_side" ||
      choiceVisibility === "replay_only" ||
      choiceVisibility === "public"
      ? choiceVisibility
      : "private_to_side";
  }
  if (legalAction.payload?.traceStarted === true) return "public";
  if (runEndDamage || legalAction.payload?.damageResolved === true)
    return "hidden_info_barrier";
  if (legalAction.payload?.hiddenZoneBarrier === true)
    return "hidden_info_barrier";
  if (
    [
      "access_card",
      "rez_ice",
      "rez_card",
      "score_agenda",
      "steal_agenda",
      "trash_accessed_card",
      "play_operation",
    ].includes(legalAction.type)
  )
    return "hidden_info_barrier";
  if (["mandatory_draw", "draw_card"].includes(legalAction.type))
    return "private_to_side";
  if (legalAction.type === "purge_virus_counters") return "public";
  if (legalAction.type === "purge_runner_virus_counters") return "public";
  if (legalAction.type === "forgo_action") return "public";
  if (legalAction.type === "decline_rez") return "public";
  if (legalAction.type === "jack_out") return "public";
  if (legalAction.visibility === "public") return "public";
  if (legalAction.type === "play_event") return "public";
  return "private_to_side";
}

export function isHiddenInfoBarrierEvent(event: GameEvent): boolean {
  if (event.visibilityClass === "hidden_info_barrier") return true;
  if (event.publicPayload.damageResolved === true) return true;
  if (event.publicPayload.hiddenZoneBarrier === true) return true;
  if (
    event.publicPayload.specialZoneVisibility &&
    event.publicPayload.specialZoneVisibility !== "public"
  )
    return true;
  return [
    "access_card",
    "rez_ice",
    "rez_card",
    "score_agenda",
    "steal_agenda",
    "trash_accessed_card",
    "play_operation",
  ].includes(event.type);
}

function publicActionUseContext(
  state: GameState,
  legalAction: LegalAction,
): Record<string, unknown> {
  const actionCostClicks = legalAction.payload?.runnerInstallClickSpent === true
    ? 1
    : legalAction.side === "runner" && legalAction.type === "install_card"
      ? 0
      : clickCostForAction(legalAction);
  if (actionCostClicks <= 0) return {};
  const usedBefore = state.turnActionsSpent ?? 0;
  return {
    actionCostClicks,
    turnActionOrdinalStart: usedBefore + 1,
    turnActionOrdinalEnd: usedBefore + actionCostClicks,
  };
}

function publicLabel(legalAction: LegalAction): string {
  if (
    legalAction.payload?.cardImplementationEffectKind ===
    "return_installed_program_then_install_grip_program"
  )
    return "Runner tauscht ein installiertes Programm aus.";
  if (legalAction.payload?.corpIceRezPaymentChoiceOpened === true)
    return legalAction.type === "play_operation"
      ? "Korp spielt eine Operation."
      : "Korp wählt die ICE-Rezzahlung.";
  if (legalAction.payload?.corpIceRezPaymentCompleted === true)
    return "Korp rezzt ICE.";
  // Repair is a state action and may target a still-hidden derezzed source.
  // Public copy must never fall back to the actor-private card title.
  if (legalAction.type === "repair_card")
    return "Wartung an einer installierten Karte durchgeführt.";
  if (legalAction.payload?.runnerCostPenaltySupportWindowOpened === true)
    return "Kostenfenster geöffnet.";
  // The offer distinguishes trashable cards. After a hidden access this must
  // not tell the Corp which kind of card the Runner has seen.
  if (legalAction.type === "decline_trash") return "Karte nicht getrasht.";
  if (
    legalAction.type === "install_card" &&
    legalAction.payload?.hiddenRunnerResourceInstall === true
  )
    return "Runner installiert eine verdeckte Resource.";
  if (
    legalAction.type === "resolve_choice" &&
    legalAction.payload?.setupStep === "mulligan"
  )
    return "Setup-Entscheidung wurde beantwortet.";
  if (
    legalAction.type === "resolve_choice" &&
    legalAction.payload?.discardResolved === true
  )
    return "Discard wurde abgeschlossen.";
  if (
    legalAction.type === "resolve_choice" &&
    legalAction.payload?.replacementDecision
  )
    return "Replacement-Entscheidung wurde beantwortet.";
  if (
    legalAction.type === "resolve_choice" &&
    legalAction.payload?.eventModificationDecision
  )
    return "Event-Modification-Entscheidung wurde beantwortet.";
  if (legalAction.type === "resolve_choice") return "Choice wurde beantwortet.";
  if (legalAction.type === "move_to_set_aside")
    return "Eine Karte wurde in Set Aside bewegt.";
  if (legalAction.type === "move_to_removed_from_game")
    return "Eine Karte wurde aus dem Spiel entfernt.";
  if (legalAction.type === "return_from_set_aside")
    return "Eine Karte ist aus Set Aside zurückgekehrt.";
  if (legalAction.type === "change_card_control")
    return "Die Kontrolle einer Karte wurde geändert.";
  if (legalAction.side === "corp" && legalAction.type === "install_card")
    return "Korp installiert eine Karte.";
  if (legalAction.side === "corp" && legalAction.type === "advance_card")
    return "Korp advanced eine Karte.";
  if (
    legalAction.payload?.fortRunWindowAbility ===
    "add_advancement_counters_after_passing_last_ice_on_this_fort"
  )
    return "Korp legt Advancement-Counter auf eine Karte in diesem Fort.";
  return legalAction.label;
}

function revealForPublicEvent(
  state: GameState,
  legalAction: LegalAction,
): Record<string, unknown> {
  if (legalAction.type === "repair_card") {
    const source = state.cardInstances[legalAction.source];
    if (!source) throw new Error("public_maintenance_source_missing");
    if (!source.faceup && !source.rezzed)
      return { redactedKind: "maintenance_card" };
    const definition = definitionForEvent(state, source.instanceId);
    return { cardDefinitionId: definition.id, title: definition.title };
  }
  if (
    legalAction.payload?.corpIceRezPaymentChoiceOpened === true &&
    legalAction.type === "rez_ice"
  )
    return {};
  if (
    legalAction.type === "install_card" &&
    legalAction.payload?.hiddenRunnerResourceInstall === true
  )
    return {};
  if (typeof legalAction.payload?.publicRevealDefinitionId === "number") {
    const definition =
      CARD_DEFINITIONS_BY_ID[legalAction.payload.publicRevealDefinitionId];
    if (definition)
      return { cardDefinitionId: definition.id, title: definition.title };
  }
  if (
    (legalAction.type === "move_to_set_aside" ||
      legalAction.type === "move_to_removed_from_game" ||
      legalAction.type === "return_from_set_aside" ||
      legalAction.type === "change_card_control") &&
    (legalAction.payload?.specialZoneVisibility === "public" ||
      legalAction.payload?.controlChangeVisibility === "public")
  ) {
    const cardId =
      typeof legalAction.payload?.cardId === "string"
        ? legalAction.payload.cardId
        : undefined;
    if (cardId && state.cardInstances[cardId]) {
      const definition = definitionForEvent(state, cardId);
      return { cardDefinitionId: definition.id, title: definition.title };
    }
  }
  if (legalAction.type === "install_card" && legalAction.side === "corp") {
    const id = legalAction.payload?.cardId ?? legalAction.source;
    const card = typeof id === "string" ? state.cardInstances[id] : undefined;
    if (
      card?.zone.side === "corp" &&
      card.zone.zone === "serverRoot" &&
      card.faceup &&
      !card.rezzed
    ) {
      const definition = CARD_DEFINITIONS_BY_ID[card.definitionId];
      if (definition)
        return {
          cardDefinitionId: definition.id,
          title: definition.title,
          corpRootExposedOnInstall: true,
        };
    }
  }
  const revealsCard =
    [
      "access_card",
      "rez_ice",
      "rez_card",
      "score_agenda",
      "steal_agenda",
      "trash_accessed_card",
      "trash_resource",
      "play_event",
      "play_operation",
      "pump_breaker",
      "break_subroutine",
      "set_hosted_credit_reservation",
    ].includes(legalAction.type) ||
    (legalAction.type === "gain_credit" &&
      hasAbilityPayloadDiscriminator(legalAction.payload, "v1917AssetAbility", [
        "gain_credits",
      ])) ||
    (legalAction.type === "gain_credit" &&
      hasAbilityPayloadDiscriminator(
        legalAction.payload,
        "v1920AssetAbility",
      )) ||
    (legalAction.type === "gain_credit" &&
      legalAction.payload?.traceStarted === true) ||
    legalAction.type === "activated_card_ability" ||
    (legalAction.type === "gain_credit" &&
      hasAbilityPayloadDiscriminator(legalAction.payload, "agendaAbility", [
        "scored_agenda_credit_until_install_or_rez",
      ])) ||
    (legalAction.side === "runner" &&
      (legalAction.type === "gain_credit" ||
        legalAction.type === "trigger_ability" ||
        legalAction.type === "remove_tag") &&
      hasAbilityPayloadDiscriminator(legalAction.payload, "resourceAbility")) ||
    (legalAction.side === "runner" && legalAction.type === "install_card");
  if (revealsCard && typeof legalAction.source === "string") {
    const cardId =
      legalAction.type === "access_card"
        ? typeof legalAction.payload?.accessedCardId === "string"
          ? legalAction.payload.accessedCardId
          : state.run?.accessedCardId
        : (legalAction.payload?.cardId ?? legalAction.source);
    if (typeof cardId === "string" && state.cardInstances[cardId]) {
      const definition = definitionForEvent(state, cardId);
      return { cardDefinitionId: definition.id, title: definition.title };
    }
    if (typeof cardId === "number" && CARD_DEFINITIONS_BY_ID[cardId])
      return {
        cardDefinitionId: cardId,
        title: CARD_DEFINITIONS_BY_ID[cardId]?.title,
      };
  }
  return {};
}

function hasAbilityPayloadDiscriminator(
  payload: LegalAction["payload"] | undefined,
  field: AbilityPayloadDiscriminatorField,
  abilityIds?: readonly string[],
): boolean {
  return abilityPayloadDiscriminatorEntries(payload, [field]).some(
    (entry) => !abilityIds || abilityIds.includes(entry.abilityId),
  );
}
