import { createChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import { executeCardImplementationLifecycleEffects } from "../../ability-engine/card-implementation-runtime";
import { bindChoiceSource } from "@netgrid/shared";
import { resumeResourceSacrificeRun } from "../run/start-run-action-execution";
import { resumeRunnerStartGripInstall } from "../install/runner-start-grip-install";
import { advanceFortTrashDamage } from "../run/fort-trash-damage";
import { resumeRunEndAfterPrevention } from "../run/run-end-after-prevention";
import { finalizeRunnerEndRunPair } from "../run/runner-end-run-pair";
import { sweepNegativeInstalledBreakers } from "../run/strength-marker-central-run";
import { visibleOwnCard } from "../view/card-view";
import { runnerCurrentEncounterBreakerStrength } from "../run/encounter-actions";
import { executeInstalledArchivesRecovery } from "../hidden-zone/installed-archives-recovery";
import { resumeCorpLocalInstallDie } from "../install/corp-local-install-die";
import { buildCorpHqInstallActions } from "../turn/corp-main-actions";
import { configureCorpHqInstallSequenceRuntime } from "../install/corp-hq-install-sequence";
import { cloneGameStateForAction } from "../apply-action-state";
import { trashEmptyCorpCreditSources } from "../../ability-engine/hosted-credit-checkpoint";
import { trashEmptyStrengthCounterSources } from "../counters/empty-strength-counter-sources";
import { enterAccessFromSuccessfulRun } from "../run/run-access-transition";
import { resumeAccessAfterRunnerDraw } from "../run/successful-run-followups";
import { resumeAfterHardwareSearch } from "../run/successful-run-hardware";
import { movePastCurrentIce } from "../run/run-movement";
import { rezCard } from "../rez/rez-card";
import { resumePendingCardEffectDraw } from "../card-implementation/resume-card-effect-draw";
import { executeMaintenanceAction } from "../access/maintenance-access-protection";
import { installCard } from "../install/install-card";
import { resolveQueuedRunnerLicenseTrash } from "../install/runner-license-trash";
import { resumeExactFreeProgramReinstall } from "../turn/runner-program-swap-actions";
import { handleRezActionExecution } from "../rez/rez-action-execution";
import { handleBoardStateActionExecution } from "../board/board-state-action-execution";
import { resumeDamageExecution } from "../choices/pending-choice-damage";
import { resolvePendingChoice } from "../choices/pending-choice-resolution";
import { resumeCorpHardwareTrashDamage } from "../play/corp-hardware-trash-damage";
import { resumeFirstDamageRewards } from "../damage/first-damage-rewards";
import { openFreeMaintenanceChoice } from "../choices/on-play-free-maintenance";
import { resumeGripHardwareReveal } from "../choices/on-play-hardware-reveal";
import { resumeRunnerOnPlay } from "../../ability-engine/runner-onplay-continuation";
import { resumeUpgradeExchange } from "../install/corp-upgrade-exchange";
import { resumeHqUpgradeInstall } from "../install/hq-upgrade-install-sequence";
import * as runtimePorts from "./runtime-port-bindings";
import {
  quoteCorpRootRezCost,
  rezCostForCard,
  rezCostReductionSourceDefinitionIdsFor,
} from "../payment";
import { startRunnerMemoryCheckpointChoice } from "../checkpoints/runner-memory-checkpoint";
import { startUniqueCheckpoint } from "../checkpoints/unique-checkpoint";
import {
  refreshCorpBidPaymentChoice,
  refreshCorpTraceBidChoice,
} from "../trace/trace-orchestration";
import {
  corpInstalledCardIds,
  corpRootAssetIdsInServer,
  corpRootMainCardIdsInServer,
  definitionFor,
  mustInstance,
  mustServer,
} from "../state/card-server-lookup";
import { cardCounter } from "../state/turn-flags-counters";
import {
  configureLegalActionHostComposition,
  type LegalActionHostCompositionHost,
} from "../legal-action-hosts";
import {
  buildLegalAction as action,
  makeActionId,
} from "../turn/action-builders";
import {
  createMainActionHostComposition,
  type MainActionHostCompositionHost,
} from "../turn/main-action-hosts";
import {
  buildCorpDrawAction,
  buildCorpEndTurnAction,
  buildCorpGainCreditAction,
  buildCorpPurgeVirusAction,
} from "../turn/corp-basic-actions";
import {
  buildCorpNewRemoteIceInstallAction,
  buildCorpNewRemoteRootInstallAction,
  buildCorpServerIceInstallAction,
  buildCorpServerRootInstallAction,
} from "../turn/corp-install-actions";
import {
  buildCorpTrashNewDataFortCreationLockActions,
  corpNewDataFortCreationLocked,
} from "../turn/corp-data-fort-lock";
import {
  buildRunnerEndTurnAction,
  buildRunnerGainCreditAction,
  buildRunnerRemoveTagAction,
} from "../turn/runner-basic-actions";
import { buildRunnerDrawCardActions } from "../turn/runner-draw-actions";
import {
  corpActionDebtPending,
  purgeableRunnerVirusCounterTotal,
} from "../turn/turn-basic-execution";
import {
  delayedInstallCounterCost,
  delayedInstallPreparedTargetIds,
  delayedInstallPrepareTargetIds,
} from "../abilities/runner-special-trigger-execution";
import {
  buildRunnerHardwareInstallAction,
  buildRunnerProgramInstallAction,
  buildRunnerResourceInstallAction,
} from "../turn/runner-install-actions";
import {
  buildRunnerAgendaPointInstallAction,
  buildRunnerSelectedServerInstallAction,
} from "../turn/runner-install-context-actions";
import { buildRunnerHostedProgramInstallAction } from "../turn/runner-hosted-install-actions";
import { buildRunnerProgramTrashBeforeInstallAction } from "../turn/runner-program-trash-install-actions";
import {
  buildRunnerDelayedInstallRemoveCounterAction,
  buildRunnerDelayedInstallSetAsideAction,
  buildRunnerValuPakInstallAction,
  buildRunnerValuPakSequenceEndAction,
} from "../turn/runner-special-zone-install-actions";
import { buildScoredAgendaAbilityActionsForCard } from "../corp/scored-agenda-abilities";
import { buildCorpSpecialDamageAbilityActionsForCard } from "../corp/special-damage-abilities";
import {
  activeRunActionSpendingCapSourceIds,
  availableRunnerRunStartCredits,
  runDurationPaymentHost,
} from "../run/run-duration-payment";
import {
  canPlayCorpOperation,
  cardImplementationOperationLegalActions,
  corpUtilityImplementationForDefinition,
} from "../play/corp-operation-resolution";
import { applyAction as applyActionFromGame } from "../apply-action";
import {
  configureApplyActionHostComposition,
  type ApplyActionHostCompositionHost,
} from "../apply/apply-action-hosts";
import {
  hiddenRunnerResourceSlotId,
  isConcealedRunnerResource,
} from "../view/card-view";
import {
  effectiveAgendaDifficulty,
  runnerMemoryLimit,
} from "../../ability-engine/effective-values";
import { serverChoiceDisplayLabel } from "../view/server-view";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  canPlayPrintedCostOnPlayImplementation,
  pushActivatedCardImplementationActions,
  pushCardImplementationEndOfRunnerTurnActions,
} from "../../ability-engine/card-implementation-runtime";
import type { CardInstallCapabilityImplementation } from "../../ability-engine/definition-types";

import {
  cardImplementationAgendaPointInstallCost,
  effectiveAgendaDifficultyDeps,
  finishRun,
  pickRunnerAgendaForAgendaPointCost,
} from "./runtime-bootstrap-support";
import type { RuntimeDeps } from "./runtime-shared";
import { quoteRunnerInstallPoolCost } from "../install/runner-install-payment-quote";

export function configureActionRuntimeBootstrap({
  cardImplementationRuntimeDeps,
  runFlow,
}: Pick<RuntimeDeps, "cardImplementationRuntimeDeps" | "runFlow">) {
  const mainActionHostComposition = createMainActionHostComposition({
    actions: {
      buildLegalAction: action,
      makeActionId,
      buildEndTurnAction: buildCorpEndTurnAction,
      buildForgoActionDebtAction: (state) =>
        legalActionHostComposition.buildCorpForgoActionDebtAction(state),
      buildPurgeableRunnerVirusPurgeAction: (state) =>
        legalActionHostComposition.buildPurgeableRunnerVirusPurgeAction(state),
      buildPurgeVirusAction: buildCorpPurgeVirusAction,
      buildGainCreditAction: buildCorpGainCreditAction,
      buildDrawAction: buildCorpDrawAction,
      buildTrashNewDataFortCreationLockActions:
        buildCorpTrashNewDataFortCreationLockActions,
      buildNewRemoteIceInstallAction: buildCorpNewRemoteIceInstallAction,
      buildServerIceInstallAction: buildCorpServerIceInstallAction,
      buildNewRemoteRootInstallAction: buildCorpNewRemoteRootInstallAction,
      buildServerRootInstallAction: buildCorpServerRootInstallAction,
      buildRunnerEndTurnAction,
      buildRunnerGainCreditAction,
      buildRunnerRemoveTagAction,
      buildRunnerDrawCardActions,
      buildRunnerProgramInstallAction,
      buildRunnerProgramTrashBeforeInstallAction,
      buildRunnerHostedProgramInstallAction,
      buildRunnerAgendaPointInstallAction,
      buildRunnerHardwareInstallAction,
      buildRunnerSelectedServerInstallAction,
      buildRunnerResourceInstallAction,
      buildRunnerValuPakInstallAction,
      buildRunnerValuPakSequenceEndAction,
      buildRunnerDelayedInstallSetAsideAction,
      buildRunnerDelayedInstallRemoveCounterAction,
    },
    cards: {
      definitionFor,
      mustInstance,
      isUniqueCard: runtimePorts.isUniqueCard,
      hasInstalledUniqueCardDefinition:
        runtimePorts.hasInstalledUniqueCardDefinition,
      cardImplementationForDefinitionId,
      rezzedCorpRootCardIds: runtimePorts.rezzedCorpRootCardIds,
      corpInstalledCardIds,
    },
    scored: {
      effectiveAgendaDifficulty: (state, agendaId) =>
        effectiveAgendaDifficulty(
          effectiveAgendaDifficultyDeps,
          state,
          agendaId,
        ),
      scoredAgendaKindForDefinition: runtimePorts.scoredAgendaKindForDefinition,
      serverChoiceDisplayLabel,
      bindScoredAgendaAbilityActions: (state) => {
        const host = runtimePorts.scoredAgendaAbilityHost(state);
        return (agendaId) =>
          buildScoredAgendaAbilityActionsForCard(host, agendaId);
      },
    },
    counters: {
      totalCounters: runtimePorts.totalCounters,
      purgeableRunnerVirusCounterTotal,
      spyCountersForServer: runtimePorts.spyCountersForServer,
      cardCounter,
      runnerTraceCounterEffectDefinitions:
        runtimePorts.runnerTraceCounterEffectDefinitions,
      runnerCounterDisplayName: runtimePorts.runnerCounterDisplayName,
    },
    corp: {
      corpActionDebtPending,
      activeObligationCount: runtimePorts.activeObligationCount,
      canPlayCorpOperation: (stateToRead, definition) =>
        canPlayCorpOperation(
          runtimePorts.corpOperationResolutionHost(stateToRead),
          definition,
        ),
      cardImplementationOperationLegalActions: (
        stateToRead,
        cardId,
        definition,
      ) =>
        cardImplementationOperationLegalActions(
          runtimePorts.corpOperationResolutionHost(stateToRead),
          cardId,
          definition,
        ),
      corpUtilityImplementationForDefinition,
      hardwareTrashByCounterLegalActions:
        runtimePorts.hardwareTrashByCounterLegalActions,
      corpAgendaPointTotal: runtimePorts.corpAgendaPointTotal,
      hasCorpUtilityKind: runtimePorts.hasCorpUtilityKind,
      filterActionsForRestrictedExtraActions:
        runtimePorts.filterActionsForRestrictedExtraActions,
    },
    runner: {
      isConcealedRunnerResource,
      hiddenRunnerResourceSlotId,
      availableRunnerTagRemovalCredits:
        runtimePorts.availableRunnerTagRemovalCredits,
      availableRunnerProgramInstallCredits:
        runtimePorts.availableRunnerProgramInstallCredits,
      runnerCostPenaltySupportCreditCapacity:
        runtimePorts.runnerCostPenaltySupportCreditCapacity,
      availableRunnerRunStartCredits,
      runnerDrawActionContext: runtimePorts.runnerDrawActionContext,
      runnerUtilityLongtailKindForCard:
        runtimePorts.runnerUtilityLongtailKindForCard,
      uniqueDirectLongtailImplementationForCard:
        runtimePorts.uniqueDirectLongtailImplementationForCard,
      filterActionsForRestrictedExtraActions:
        runtimePorts.filterActionsForRestrictedExtraActions,
    },
    run: {
      activeRunActionSpendingCapSourceIds,
      runDurationPaymentHost,
      runStartCreditLossForServer: runtimePorts.runStartCreditLossForServer,
      runStartTaxForCorpRootAssets: runtimePorts.runStartTaxForCorpRootAssets,
    },
    install: {
      returnInstalledProgramToGrip: (state, id) => {
        runtimePorts.returnRunnerInstalledProgramsToGripForAccess(state, [id]);
      },
      corpNewDataFortCreationLocked,
      corpIceInstallTotalCost: runtimePorts.corpIceInstallTotalCost,
      canInstallCorpRootCardInServer:
        runtimePorts.canInstallCorpRootCardInServer,
      canInstallCorpRootCardInNewRemote: (definition) =>
        !runtimePorts.requiresDataFortInstallTarget(definition) &&
        !runtimePorts
          .cardInstallCapabilitiesForDefinition(definition.id)
          .some(
            (capability: CardInstallCapabilityImplementation) =>
              capability.kind === "install_only_in_hq_or_rd" ||
              capability.kind === "install_only_in_hq",
          ) &&
        (definition.type === "agenda" ||
          definition.type === "asset" ||
          definition.type === "upgrade"),
      isRegionUpgrade: runtimePorts.isRegionUpgrade,
      corpRegionUpgradeIdsInServer: runtimePorts.corpRegionUpgradeIdsInServer,
      corpRootAgendaOrNodeCapacityInServer:
        runtimePorts.corpRootAgendaOrNodeCapacityInServer,
      corpRootAssetIdsInServer,
      corpRootMainCardIdsInServer,
      isInstalledCorpCardAdvanceable:
        runtimePorts.isInstalledCorpCardAdvanceable,
      shouldOfferRunnerProgramTrashBeforeInstall:
        runtimePorts.shouldOfferRunnerProgramTrashBeforeInstall,
      canHostProgramOnDaemon: runtimePorts.canHostProgramOnDaemon,
      cardImplementationAgendaPointInstallCost,
      pickRunnerAgendaForAgendaPointCost,
      requiresDataFortInstallTarget: runtimePorts.requiresDataFortInstallTarget,
    },
    rez: {
      rootInstallRezzesOnInstall: runtimePorts.rootInstallRezzesOnInstall,
      rezCostForCard,
      quoteCorpRootRezCost,
      rezCostReductionSourceDefinitionIdsFor,
      isObligationDebtDefinition: runtimePorts.isObligationDebtDefinition,
    },
    cardImplementation: {
      bindTraceDamageActions: (state) => {
        const host = runtimePorts.corpTraceDamageAbilityHost(state);
        return (actions, cardId) =>
          runtimePorts.pushCorpTraceDamageOrCardImplementationActions(
            state,
            actions,
            cardId,
            host,
          );
      },
      bindSpecialDamageActions: (state) => {
        const host = runtimePorts.corpSpecialDamageAbilityHost(state);
        return (cardId) =>
          buildCorpSpecialDamageAbilityActionsForCard(host, cardId);
      },
      cardImplementationForDefinitionId,
      pushEndOfRunnerTurnActions: (state, actions) =>
        pushCardImplementationEndOfRunnerTurnActions(
          cardImplementationRuntimeDeps,
          state,
          actions,
        ),
      canPlayPrintedCostOnPlayImplementation: (state, definition) =>
        canPlayPrintedCostOnPlayImplementation(
          cardImplementationRuntimeDeps,
          state,
          definition,
        ),
      runnerEventResolver: runtimePorts.cardImplementationRunnerEventResolver,
      printedCostMakeRunEffect:
        runtimePorts.printedCostCardImplementationMakeRunEffect,
      pushActivatedActions: (
        state,
        actions,
        side,
        cardId,
        definition,
        options,
      ) =>
        pushActivatedCardImplementationActions(
          cardImplementationRuntimeDeps,
          state,
          actions,
          side,
          cardId,
          definition,
          options,
        ),
    },
    specialZones: {
      specialZoneHarnessActions: runtimePorts.specialZoneHarnessActions,
      edgerunnerTempsInstallActionsRemaining:
        runtimePorts.edgerunnerTempsInstallActionsRemaining,
      valuPakProgramInstallActionsRemaining:
        runtimePorts.valuPakProgramInstallActionsRemaining,
      runnerInstallableProgramIdsForValuPak:
        runtimePorts.runnerInstallableProgramIdsForValuPak,
      delayedInstallPrepareTargetIds: (stateToRead) =>
        delayedInstallPrepareTargetIds(
          runtimePorts.runnerSpecialTriggerExecutionHost(stateToRead),
        ),
      delayedInstallCounterCost,
      delayedInstallPreparedTargetIds: (stateToRead) =>
        delayedInstallPreparedTargetIds(
          runtimePorts.runnerSpecialTriggerExecutionHost(stateToRead),
        ),
    },
    callbacks: {
      mustServer,
      serverChoiceDisplayLabel,
      runnerMemoryLimit,
    },
  } satisfies MainActionHostCompositionHost);

  const legalActionHostComposition = configureLegalActionHostComposition({
    actions: {
      buildChoiceAction: runtimePorts.choiceAction,
      cardPreparationForQuote: (state, action) => {
        const output = createChronicleOutputContext(state);
        if (action.type === "install_card")
          installCard(runtimePorts.installCardHost(state, undefined, output), action);
        else if (action.type === "rez_card")
          rezCard(
            runtimePorts.rezCardHost(state),
            action.source,
            true,
            action,
            {
              runContinuation: "none",
            },
          );
        else if (action.type === "repair_card")
          executeMaintenanceAction(state, action);
        else throw Error("card_preparation_quote_action_unsupported");
      },
      corpRunnerActionPaidWindowActions:
        runtimePorts.corpRunnerActionPaidWindowActions,
      runnerRunSpecialEffectActions: runtimePorts.runnerRunSpecialEffectActions,
      executeCorpProjectionAction: (state, action, selectedChoices) => {
        const output = createChronicleOutputContext(state);
        if (action.type === "install_card")
          installCard(runtimePorts.installCardHost(state, undefined, output), action);
        else if (action.type === "rez_card")
          handleRezActionExecution(
            runtimePorts.rezActionExecutionHost(state),
            action,
          );
        else if (action.type === "advance_card")
          handleBoardStateActionExecution(
            runtimePorts.boardStateActionExecutionHost(state),
            action,
          );
        else if (action.type === "resolve_choice")
          resolvePendingChoice(
            runtimePorts.pendingChoiceResolutionHost(state, output),
            action,
            {
              matchId: state.matchId,
              side: "corp",
              actionId: action.actionId,
              clientKnownStateVersion: state.stateVersion,
              ...(selectedChoices
                ? {
                    selectedChoices: {
                      choiceId: state.pendingChoice!.choiceId,
                      selectedOptionIds: selectedChoices,
                    },
                  }
                : {}),
            },
          );
        else if (action.type === "activated_card_ability") {
          if (
            !runtimePorts
              .activatedCardImplementationExecutionHost(state, action, output)
              .callbacks.resolveActivatedCardImplementationAbility(action)
          )
            throw Error("corp_projection_activation_owner_missing");
        } else throw Error("corp_projection_action_not_supported");
      },
      installCorpRootForQuote: (state, action) =>
        installCard(runtimePorts.installCardHost(state, undefined, createChronicleOutputContext(state)), action),
      rezCorpIceForQuote: (state, sourceId, action) => {
        rezCard(runtimePorts.rezCardHost(state), sourceId, false, action, {
          runContinuation: "none",
        });
      },
      rezCorpRootForQuote: (state, sourceId, action) => {
        rezCard(runtimePorts.rezCardHost(state), sourceId, true, action, {
          runContinuation: "none",
        });
      },
      resolveActivatedAbilityForQuote: (state, action) =>
        runtimePorts
          .activatedCardImplementationExecutionHost(state, action, createChronicleOutputContext(state))
          .callbacks.resolveActivatedCardImplementationAbility(action),
    },
    counters: {
      corpActionDebtPending,
      purgeableRunnerVirusCounterTotal,
    },
    hosts: {
      installCardHost: runtimePorts.installCardHost,
      encounterSpecialWindowHost:
        runtimePorts.encounterSpecialWindowHostForState,
      corpMainActionGenerationHost:
        mainActionHostComposition.corpMainActionGenerationHost,
      runnerMainActionGenerationHost:
        mainActionHostComposition.runnerMainActionGenerationHost,
      runnerEncounterActionHost: runtimePorts.runnerEncounterActionHostForState,
      encounterEntryHost: runtimePorts.encounterEntryHostForState,
      runRezWindowHost: runtimePorts.runRezWindowHostForState,
      runMovementHost: runtimePorts.runMovementHostForState,
      runCardImplementationActionHost:
        runtimePorts.runCardImplementationActionHost,
      runnerAccessActionHost: runtimePorts.runnerAccessActionHost,
    },
  } satisfies LegalActionHostCompositionHost);
  configureCorpHqInstallSequenceRuntime({
    options: (state) =>
      buildCorpHqInstallActions(
        mainActionHostComposition.corpMainActionGenerationHost(state),
        undefined,
        true,
      ),
    clone: cloneGameStateForAction,
    installWithoutClick: (state, action) => {
      const host = runtimePorts.installCardHost(state);
      installCard(
        {
          ...host,
          payment: {
            ...host.payment,
            spendInstallClick: ({ side }) => {
              if (side !== "corp")
                throw Error("corp_hq_install_sequence_wrong_actor");
            },
          },
        },
        action,
      );
    },
  });

  const applyActionHostComposition: ApplyActionHostCompositionHost = {
    actions: {
      applyAction: applyActionFromGame,
      quoteRunnerInstallPoolCost: (state, action) =>
        quoteRunnerInstallPoolCost(state, action, runtimePorts),
      resolveDeparturePayment: (state, action, id) =>
        executeCardImplementationLifecycleEffects(
          cardImplementationRuntimeDeps, state, action, definitionFor(state, id), id, "on_leave_play",
        ),
      afterRunnerDepartureReactions: (state, legalAction, output) => {
        resumeRunnerStartGripInstall(state, () => {
          const effects: import("@netgrid/shared").ResolvedGameEffect[] = [];
          runtimePorts.applyRunnerStartOfTurnEffects(
            state,
            effects,
            "after_delayed_install_choice",
            undefined,
            undefined,
            output,
          );
          runtimePorts.appendResolvedEffectsToPayload(legalAction, effects);
        });
        resolveQueuedRunnerLicenseTrash(state, legalAction, {
          drawRunnerCards: runtimePorts.drawRunnerCards,
          applyRunnerDrawSummaryPayload:
            runtimePorts.applyRunnerDrawSummaryPayload,
        });
        if (
          legalAction.payload?.licenseActionDebtStage === "corp_trash" &&
          state.activeSide === "runner" &&
          state.timingPoint === "runner_action.main" &&
          !state.run &&
          !state.pendingChoice
        )
          runtimePorts.consumeRunnerFutureActionDebt(
            state,
            (legalAction.resolvedEffects ??= []),
          );
        if (
          resumeCorpHardwareTrashDamage(state, legalAction, (id, amount) =>
            cardImplementationRuntimeDeps.unpreventableDamageRunner(
              state,
              legalAction,
              id,
              "meat",
              amount,
            ),
          )
        )
          resumeFirstDamageRewards(state, legalAction);
        resumeCorpLocalInstallDie(
          state,
          legalAction,
          runtimePorts.trashCorpInstalledCardToArchives,
        );
        if (state.pendingResourceSacrificeRun)
          resumeResourceSacrificeRun(
            runtimePorts.startRunActionExecutionHost(state),
            legalAction,
          );
        const swap = state.pendingRunnerProgramSwap;
        if (!swap || swap.returnedProgramId !== swap.programCardId) return;
        const route = resumeExactFreeProgramReinstall(
          mainActionHostComposition.runnerMainActionGenerationHost(state),
        );
        if (!route) return;
        installCard(runtimePorts.installCardHost(state, undefined, output), route);
        if (route.resolvedEffects?.length)
          (legalAction.resolvedEffects ??= []).push(...route.resolvedEffects);
        if (state.pendingChoice && state.pendingRunnerProgramSwap)
          state.choiceContinuationOriginAction = route;
        legalAction.payload = {
          ...legalAction.payload,
          ...Object.fromEntries(
            ["tagsAdded", "runnerTagsAfter", "preventedTags"].flatMap((key) =>
              typeof route.payload?.[key] === "number"
                ? [[key, route.payload[key]]]
                : [],
            ),
          ),
          programInstallContinuationOpened: !!state.pendingRunnerProgramSwap,
        };
      },
      afterRunEndCheckpoints: (state, legalAction, output) =>
        finalizeRunnerEndRunPair(state, legalAction, () =>
          runtimePorts.endTurn(state, "runner", legalAction, output),
        ),
      afterPerformAction: (state, legalAction, output) => {
        runtimePorts.resumeResourceControlAfterCreditReplacement(
          state,
          legalAction,
        );
        resumePendingCardEffectDraw(
          cardImplementationRuntimeDeps,
          state,
          legalAction,
          output,
        );
        resumeRunnerOnPlay(cardImplementationRuntimeDeps, state, legalAction, {
          openFreeMaintenanceChoice,
          resumeGripHardwareReveal,
        }, output);
        if (
          state.trace?.status === "corp_bid" &&
          state.pendingChoice?.kind === "bid_amount" &&
          state.pendingChoice.side === "corp" &&
          state.pendingChoice.source ===
            bindChoiceSource("trace", { traceId: state.trace.traceId })
        )
          refreshCorpTraceBidChoice(runtimePorts.traceOrchestrationHost(state));
        // A Runner install pays through its install host, possibly on a later choice.
        if (
          !(legalAction.side === "runner" && legalAction.type === "install_card") &&
          runtimePorts.clickCostForAction(legalAction) > 0
        )
          runtimePorts.consumeRestrictedExtraActionForAction(
            state,
            legalAction,
          );
        trashEmptyCorpCreditSources(
          cardImplementationRuntimeDeps,
          state,
          legalAction,
        );
        trashEmptyStrengthCounterSources(
          state,
          legalAction,
          (id) =>
            runtimePorts.trashCorpInstalledCardToArchives(
              state,
              id,
              legalAction,
            ),
          (id) => {
            const movement = runtimePorts.runMovementHostForState(state);
            movePastCurrentIce(movement, legalAction);
            movement.access.finalizeDelayedSuccessfulRunAfterPassedIce(
              id,
              legalAction,
            );
          },
        );
        sweepNegativeInstalledBreakers(
          state,
          legalAction,
          (id) =>
            state.run?.encounteredIceId && state.run.phase === "encounter_ice"
              ? runnerCurrentEncounterBreakerStrength(
                  runtimePorts.runnerEncounterActionHostForState(state),
                  id,
                  state.run.encounteredIceId,
                )
              : visibleOwnCard(state, id).strength,
          (id) =>
            runtimePorts.trashRunnerInstalledCardToHeap(state, id, legalAction),
        );
        startUniqueCheckpoint(state, legalAction);
        startRunnerMemoryCheckpointChoice({
          state,
          runnerMemoryLimit: () => runnerMemoryLimit(state),
          runnerProgramUsesMemory: (cardId) =>
            runtimePorts.runnerProgramUsesMemory(state, cardId),
          definitionFor: (cardId) => definitionFor(state, cardId),
          trashRunnerInstalledCardToHeap: (cardId, action) =>
            runtimePorts.trashRunnerInstalledCardToHeap(state, cardId, action),
        });
        if (
          legalAction.type !== "resolve_choice" &&
          state.pendingChoice?.traceCorpPayment
        )
          refreshCorpBidPaymentChoice(
            runtimePorts.traceOrchestrationHost(state),
          );
        if (
          !state.pendingChoice &&
          !state.imminentEvent &&
          !state.eventModificationWindow &&
          !state.replacementWindow
        )
          delete state.runnerTurnFlags?.currentRunnerActionOrdinal;
        if (
          state.pendingRunnerReserveTrade?.stage === "complete" &&
          !state.pendingChoice &&
          !state.eventModificationWindow &&
          !state.replacementWindow &&
          !state.runnerDrawSequence &&
          !state.pendingAddTagContinuation
        ) {
          delete state.pendingRunnerReserveTrade;
          const effects: import("@netgrid/shared").ResolvedGameEffect[] = [];
          runtimePorts.applyRunnerStartOfTurnEffects(
            state,
            effects,
            "after_delayed_install_choice",
            undefined,
            undefined,
            output,
          );
          runtimePorts.appendResolvedEffectsToPayload(legalAction, effects);
        }
        if (state.run?.hardwareSearchStage === "resume")
          resumeAfterHardwareSearch(state, () =>
            enterAccessFromSuccessfulRun(
              runtimePorts.runAccessTransitionHost(state),
              legalAction,
            ),
          );
        if (state.corpUpgradeExchange)
          resumeUpgradeExchange(
            runtimePorts.installCardHost(state, undefined, output),
            legalAction,
          );
        if (state.hqUpgradeInstallSequence)
          resumeHqUpgradeInstall(
            runtimePorts.installCardHost(state, undefined, output),
            legalAction,
          );
        if (state.executionStack)
          resumeDamageExecution(runtimePorts.pendingChoiceResolutionHost(state, output), legalAction);
        resumeAccessAfterRunnerDraw(state, () =>
          enterAccessFromSuccessfulRun(
            runtimePorts.runAccessTransitionHost(state),
            legalAction,
          ),
        );
        resumeRunEndAfterPrevention(state, legalAction, (successful) =>
          finishRun(state, successful, legalAction),
        );
        advanceFortTrashDamage(state, legalAction, (successful) =>
          finishRun(state, successful, legalAction),
        );
      },
    },
    perform: {
      turn: { turnBasicExecutionHost: runtimePorts.turnBasicExecutionHost },
      economy: {
        creditEconomyExecutionHost: runtimePorts.creditEconomyExecutionHost,
      },
      abilities: {
        triggerAbilityExecutionHost: runtimePorts.triggerAbilityExecutionHost,
        executeInstalledArchivesRecovery: (state, action) =>
          executeInstalledArchivesRecovery(
            state,
            action,
            runtimePorts.hiddenZoneNonSearchChoiceHandlerHost,
          ),
      },
      cardImplementation: {
        activatedCardImplementationExecutionHost:
          runtimePorts.activatedCardImplementationExecutionHost,
      },
      play: { playCardExecutionHost: runtimePorts.playCardExecutionHost },
      install: { installCardHost: runtimePorts.installCardHost },
      board: {
        boardStateActionExecutionHost:
          runtimePorts.boardStateActionExecutionHost,
      },
      corp: { scoredAgendaFlowHost: runtimePorts.scoredAgendaFlowHost },
      run: {
        startRunActionExecutionHost: runtimePorts.startRunActionExecutionHost,
        runnerEncounterActionHostForState:
          runtimePorts.runnerEncounterActionHostForState,
        trashRunner: runtimePorts.trashRunnerInstalledCardToHeap,
        trashCorp: runtimePorts.trashCorpInstalledCardToArchives,
        runMovementHostForState: runtimePorts.runMovementHostForState,
        runnerBreakerActionExecutionHost:
          runtimePorts.runnerBreakerActionExecutionHost,
        continueRun: (state, legalAction) =>
          runFlow.continueRun(state, legalAction),
      },
      rez: { rezActionExecutionHost: runtimePorts.rezActionExecutionHost },
      access: { accessFlowHost: runtimePorts.accessFlowHost },
      choices: {
        pendingChoiceResolutionHost: runtimePorts.pendingChoiceResolutionHost,
      },
    },
  };

  configureApplyActionHostComposition(applyActionHostComposition);

  return {
    mainActionHostComposition,
    legalActionHostComposition,
    applyActionHostComposition,
  };
}
