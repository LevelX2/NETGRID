import {
  currentRestrictedActionGrant,
  RESTRICTED_ACTION_GRANT_KEYS,
  restrictedInstallBinding,
  restrictedInstallMatches,
  restrictedInstallPayload,
  runnerProgramInstallTemporaryCredit,
} from "../state/restricted-action-grants";
import {
  consumeExtraActionGrant,
  consumeRestrictedExtraActionForAction,
  resumeRunnerInstallGrant,
  runnerInstallGrantBinding,
} from "./turn-action-economy-runtime";
import { openInstalledIceTrashAttempt } from "../run/installed-ice-trash-protection";
import { resolveNamedIceDerez } from "../play/named-ice-derez-event";
import { runnerTrashBlockedInFort } from "../run/fort-trash-protection";
import {
  assertRunnerHeapTopPlay,
  runnerHeapTopPlayBinding,
} from "../play/runner-heap-top-play";
import { mutatePublicIcebreakerCounter } from "../../mechanics/encounter-icebreaker-counter";
import { openReserveTrade } from "../install/reserve-trade";
import { captureRunnerInstallationOrigin } from "../install/runner-installation-origin";
import {
  programReserveBinding,
  programReserveReady,
  programReserveInstallPayload,
} from "../install/program-reserve-state";
import { spendCorpInstallRezCredits } from "../payment/corp-install-rez-payment";
import { reportRunnerDrawInstall } from "../install/runner-draw-install-state";
import {
  isPaidRunnerProgramSwapInstall,
  paidFreeRunnerProgramReinstall,
} from "../install/runner-program-swap-state";
import { runnerInstallCreditCost } from "../payment/runner-install-cost";
import {
  programInstallMemoryForSelection,
  type CardDefinition,
  type CardDefinitionId,
  type CardInstanceId,
  type CounterType,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type TurnBoundExtraActionGrant,
  isChoiceSourceOf,
  bindChoiceSource,
  readChoiceBindings,
} from "@netgrid/shared";
import {
  assertCorpRootRezCostQuoteValid,
  assertCorpRezCostQuoteValid,
  rezCostForCard,
} from "../payment";
import {
  corpRootAssetIdsInServer,
  corpRootMainCardIdsInServer,
  definitionFor,
  mustInstance,
  mustRun,
  mustServer,
} from "../state/card-server-lookup";
import { rollDeterministicDie, shuffleStateIds } from "../state/draw-random";
import { spendClick, spendCredits } from "../state/economy-mutation";
import {
  addCardCounter,
  cardCounter,
  ensureRunnerTurnFlags,
  setCardCounter,
} from "../state/turn-flags-counters";
import {
  createRemote,
  ensureSpecialZones,
  removeFromAllZones,
} from "../state/zone-mutation";
import { assertCorpCanCreateNewDataFort } from "../turn/corp-data-fort-lock";
import {
  installCard as executeInstallCard,
  type InstallCardHost,
} from "../install/install-card";
import {
  runnerInstallPaymentBinding,
  runnerInstallPaymentPayloadForChoiceSource,
  runnerInstallPaymentPublicPayload,
} from "../install/runner-program-install-payment";
import { type RezCardHost } from "../rez/rez-card";
import {
  addRunnerTagsWithPrevention,
  damagePreventionSourcesForDefinition,
  isRunnerHardwareDeckDefinition,
} from "../damage/damage-core";
import {
  hostedPaymentCredits,
  shouldLoadLegacyRecurringCredits,
} from "../run/run-duration-payment";
import {
  beginEncounter,
  continueAfterCorpRootRezIfWindowIsComplete,
} from "../run/encounter-entry";
import {
  corpRunRootRezActionsAvailable,
  handleRunRootRezPostRez,
} from "../run/run-rez-window";
import {
  isFortTraceBitPoolSource,
  markFortActivityForRunGate,
  fortTraceBitPoolCapacityForCard,
} from "../run/fort-run-side-families";
import { passApproachedIce } from "../run/run-movement";
import { onPlayCardImplementationEffects } from "../play/corp-operation-resolution";
import { hiddenRunnerResourceSlotId } from "../view/card-view";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { programReplacementMemory } from "../install/program-replacement-memory";
import { serverChoiceDisplayLabel } from "../view/server-view";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { executeCardImplementationLifecycleEffects } from "../../ability-engine/card-implementation-runtime";
import type { ChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import type { RuntimeDeps } from "./runtime-shared";

export function createCardLifecycleRuntimeHosts(
  deps: RuntimeDeps,
): Pick<
  import("./card-runtime-host-port").CardRuntimeHostPort,
  | "installCardHost"
  | "rezCardHost"
  | "resolveRunnerTargetedEventImplementation"
  | "resolvePostOnPlayGenericFollowups"
  | "resolveRunnerGripHeapStackShuffleDrawEvent"
  | "shuffleGripTrashAndStackThenDrawForCardImplementation"
  | "startRunnerProgramTrashBeforeInstallChoice"
  | "resolveRunnerProgramTrashBeforeInstallChoice"
> {
  function installCardHost(
    state: GameState,
    resumedGrant?: TurnBoundExtraActionGrant,
    output?: ChronicleOutputContext,
  ): InstallCardHost {
    return {
      state,
      cards: {
        definitionFor: (cardId) => definitionFor(state, cardId),
        mustInstance: (cardId) => mustInstance(state.cardInstances, cardId),
        isUniqueCard: deps.isUniqueCard,
        hasInstalledUniqueCardDefinition: (side, definitionId) =>
          deps.hasInstalledUniqueCardDefinition(state, side, definitionId),
        cardHasSubtype: deps.cardHasSubtype,
        isRunnerHardwareDeckDefinition,
        hasCardImplementationMemoryUnitModifier:
          deps.hasCardImplementationMemoryUnitModifier,
        shouldLoadLegacyRecurringCredits,
        damagePreventionSourcesForDefinition,
        cardImplementationAgendaPointInstallCost:
          deps.cardImplementationAgendaPointInstallCost,
      },
      servers: {
        assertCorpCanCreateNewDataFort: () =>
          assertCorpCanCreateNewDataFort(state),
        mustServer: (serverId) => mustServer(state, serverId),
        createRemote: () => createRemote(state),
        serverChoiceDisplayLabel: (serverId) =>
          serverChoiceDisplayLabel(state, serverId),
        canInstallCorpRootCardInServer: (definition, server, nodeToReplace) =>
          deps.canInstallCorpRootCardInServer(
            state,
            definition,
            server,
            nodeToReplace,
          ),
        corpRootAgendaOrNodeCapacityInServer: (server) =>
          deps.corpRootAgendaOrNodeCapacityInServer(state, server),
        corpRootAssetIdsInServer: (server) =>
          corpRootAssetIdsInServer(state, server),
        corpRootMainCardIdsInServer: (server) =>
          corpRootMainCardIdsInServer(state, server),
        rootInstallRezzesOnInstall: deps.rootInstallRezzesOnInstall,
        trashOlderRegionUpgradesInServer: (server, keepCardId, legalAction) =>
          deps.trashOlderRegionUpgradesInServer(
            state,
            server,
            keepCardId,
            legalAction,
          ),
        markFortActivityForRunGate: (serverId, legalAction) =>
          markFortActivityForRunGate(
            deps.fortRunSideFamiliesHostForState(state),
            serverId,
            legalAction,
          ),
      },
      zones: {
        removeFromAllZones: (cardId) => removeFromAllZones(state, cardId),
        trashRunnerInstalledCardToHeap: (cardId, legalAction) =>
          deps.trashRunnerInstalledCardToHeap(state, cardId, legalAction),
        trashCorpInstalledCardToArchives: (cardId, legalAction, visibility) =>
          deps.trashCorpInstalledCardToArchives(
            state,
            cardId,
            legalAction,
            visibility,
          ),
      },
      runner: {
        ensureTurnFlags: () => ensureRunnerTurnFlags(state),
        addTagAfterFreeProgramReinstall: (
          action,
          sourceDefinitionId,
          amount,
        ) => {
          state.pendingAddTagContinuation = {
            kind: "terminal",
            sourceDefinitionId,
          };
          if (
            !addRunnerTagsWithPrevention(
              state,
              action,
              amount,
              sourceDefinitionId,
            )
          )
            delete state.pendingAddTagContinuation;
        },
        requiresDataFortInstallTarget: deps.requiresDataFortInstallTarget,
        startRunnerProgramTrashBeforeInstallChoice: (cardId, legalAction) =>
          startRunnerProgramTrashBeforeInstallChoice(
            state,
            cardId,
            legalAction,
          ),
        forfeitRunnerAgendaForPointCost: (cardId) =>
          deps.forfeitRunnerAgendaForPointCost(state, cardId),
        consumeValuPakProgramInstallAction: (legalAction) =>
          deps.consumeValuPakProgramInstallAction(state, legalAction),
        hiddenRunnerResourceSlotId: (cardId) =>
          hiddenRunnerResourceSlotId(state, cardId),
      },
      corp: {
        expireScoredAgendaInstallRezCreditAbilities: () =>
          deps.expireScoredAgendaInstallRezCreditAbilities(state),
        consumeEdgerunnerTempsInstallAction: (legalAction) =>
          deps.consumeEdgerunnerTempsInstallAction(state, legalAction),
        isRegionUpgrade: deps.isRegionUpgrade,
        isFortTraceBitPoolSource: (cardId) =>
          isFortTraceBitPoolSource(
            deps.fortRunSideFamiliesHostForState(state),
            cardId,
          ),
        fortTraceBitPoolCapacityForCard: (cardId) =>
          fortTraceBitPoolCapacityForCard(
            deps.fortRunSideFamiliesHostForState(state),
            cardId,
          ),
      },
      hosting: {
        canHostProgramOnDaemon: (hostCardId, definition) =>
          deps.canHostProgramOnDaemon(state, hostCardId, definition),
        hostedPaymentCredits: (cardId) => hostedPaymentCredits(state, cardId),
      },
      payment: {
        assertCorpIceInstallCostValid: (cardId, definition, legalAction) =>
          deps.assertCorpIceInstallCostValid(
            state,
            cardId,
            definition,
            legalAction,
          ),
        spendInstallClick: (action) => {
          spendClick(state, action.side);
          if (action.side !== "runner") return;
          action.payload = { ...action.payload, runnerInstallClickSpent: true };
          if (resumedGrant) consumeExtraActionGrant(state, action, resumedGrant);
          else if (action.type === "install_card")
            consumeRestrictedExtraActionForAction(state, action);
        },
        spendRunnerInstallCredits: (amount, cardType, paymentPayload) =>
          deps.spendRunnerInstallCredits(
            state,
            amount,
            cardType,
            paymentPayload,
          ),
        runnerCanPayInstallCost: (amount, cardType, payload) =>
          deps.runnerCanPayInstallCost(state, amount, cardType, payload),
        openRunnerCostPenaltySupportWindow: (action, amount, cardType) => {
          const opened = deps.openRunnerCostPenaltySupportWindow(
            state,
            action,
            amount,
            cardType,
          );
          if (opened) {
            const grant = runnerInstallGrantBinding(state, action);
            if (grant)
              state.runnerCostPenaltySupportWindow!.installActionGrant = grant;
          }
          return opened;
        },
        closeRunnerCostPenaltySupportWindowForPayment: (action, amount, cardId) => {
          const window = state.runnerCostPenaltySupportWindow;
          if (window)
            resumeRunnerInstallGrant(state, window.installActionGrant, cardId);
          deps.closeRunnerCostPenaltySupportWindowForPayment(
            state,
            action,
            amount,
          );
        },
        spendCredits: (side, amount) =>
          side === "corp"
            ? spendCorpInstallRezCredits(state, amount)
            : spendCredits(state, side, amount),
        rezCostForCard: (cardId, destination) =>
          rezCostForCard(state, cardId, destination),
      },
      counters: {
        setCardCounter: (cardId, counterType, amount) =>
          setCardCounter(state, cardId, counterType as CounterType, amount),
        addCardCounter: (cardId, counterType, amount) =>
          addCardCounter(state, cardId, counterType as CounterType, amount),
        rollDeterministicDie: (purpose) => rollDeterministicDie(state, purpose),
      },
      lifecycle: {
        executeOnLeavePlay: (legalAction, cardId) =>
          executeCardImplementationLifecycleEffects(
            deps.cardImplementationRuntimeDeps,
            state,
            legalAction,
            definitionFor(state, cardId),
            cardId,
            "on_leave_play",
          ),
        executeOnInstall: (legalAction, definition, cardId, insideOtherAction) => {
          if (
            cardImplementationForDefinitionId(definition.id)?.rezTargetBinding
          )
            delete state.cardInstances[cardId]!.selectedSubtype;
          executeCardImplementationLifecycleEffects(
            deps.cardImplementationRuntimeDeps,
            state,
            legalAction,
            definition,
            cardId,
            "on_install",
            undefined,
            undefined,
            output,
            insideOtherAction,
          );
        },
      },
    };
  }

  function rezCardHost(state: GameState): RezCardHost {
    return {
      state,
      cards: {
        definitionFor: (cardId) => definitionFor(state, cardId),
        mustInstance: (cardId) => mustInstance(state.cardInstances, cardId),
        hasCardImplementationForDefinition: (definitionId) =>
          Boolean(cardImplementationForDefinitionId(definitionId)),
        variableRezForDefinition: deps.variableRezForDefinition,
        stableSubtypeList: deps.stableSubtypeList,
      },
      run: {
        mustRun: () => mustRun(state),
        handleRunRootRezPostRez: (cardId, legalAction) =>
          handleRunRootRezPostRez(
            deps.runRezWindowHostForState(state),
            cardId,
            legalAction,
          ),
        handlePostIceRezContinuation: (cardId, legalAction) => {
          const run = state.run;
          const rootRezWindowStillOpen = Boolean(
            state.timingPoint === "run.approach_ice" &&
            run?.phase === "approach_ice" &&
            run.approachedIceId === cardId &&
            corpRunRootRezActionsAvailable(
              deps.runRezWindowHostForState(state),
            ),
          );
          if (rootRezWindowStillOpen) return true;
          if (
            state.timingPoint === "run.approach_ice" &&
            run?.phase === "approach_ice" &&
            run.approachedIceId === cardId &&
            run.bypassFirstIceRemaining === true
          ) {
            passApproachedIce(deps.runMovementHostForState(state), legalAction);
            return true;
          }
          const continuation = continueAfterCorpRootRezIfWindowIsComplete(
            deps.encounterEntryHostForState(state),
            legalAction,
          );
          if (continuation.handled) return true;
          return false;
        },
        beginEncounter: (cardId, legalAction) =>
          beginEncounter(
            deps.encounterEntryHostForState(state),
            cardId,
            legalAction,
          ),
      },
      payment: {
        rezCostForCard: (cardId) => rezCostForCard(state, cardId),
        assertCorpRezCostQuoteValid: (
          cardId,
          legalAction,
          additionalCreditCost,
        ) =>
          assertCorpRezCostQuoteValid(
            state,
            cardId,
            legalAction,
            additionalCreditCost,
          ),
        assertCorpRootRezCostQuoteValid: (cardId, legalAction) =>
          assertCorpRootRezCostQuoteValid(state, cardId, legalAction),
        creditCostForAction: deps.creditCostForAction,
        spendCredits: (side, amount) =>
          side === "corp"
            ? spendCorpInstallRezCredits(state, amount)
            : spendCredits(state, side, amount),
      },
      corp: {
        isObligationDebtDefinition: deps.isObligationDebtDefinition,
        spendCorpAgendaPointCost: (requiredPoints) =>
          deps.spendCorpAgendaPointCost(state, requiredPoints),
        activeObligationCount: () => deps.activeObligationCount(state),
      },
      runner: {
        ensureTurnFlags: () => ensureRunnerTurnFlags(state),
      },
      counters: {
        setCardCounter: (cardId, counterType, amount) =>
          setCardCounter(state, cardId, counterType as CounterType, amount),
      },
      lifecycle: {
        trashCorpInstalledCardToArchives: (cardId, legalAction) =>
          deps.trashCorpInstalledCardToArchives(state, cardId, legalAction),
        executeOnRez: (legalAction, definition, cardId) =>
          executeCardImplementationLifecycleEffects(
            deps.cardImplementationRuntimeDeps,
            state,
            legalAction,
            definition,
            cardId,
            "on_rez",
          ),
      },
      fort: {
        isFortTraceBitPoolSource: (cardId) =>
          isFortTraceBitPoolSource(
            deps.fortRunSideFamiliesHostForState(state),
            cardId,
          ),
        fortTraceBitPoolCapacityForCard: (cardId) =>
          fortTraceBitPoolCapacityForCard(
            deps.fortRunSideFamiliesHostForState(state),
            cardId,
          ),
      },
    };
  }

  function resolveRunnerTargetedEventImplementation(
    state: GameState,
    definition: CardDefinition,
    legalAction: LegalAction,
  ): boolean {
    const effect = cardImplementationForDefinitionId(
      definition.id,
    )?.runnerEventTargetedEffect;
    if (effect?.kind === "temporarily_derez_rezzed_ice_by_title") {
      resolveNamedIceDerez(state, definition, legalAction);
      return true;
    }
    if (effect?.kind !== "add_strength_counter_to_installed_icebreaker")
      return false;
    const targetCardId = String(
      legalAction.payload?.targetCardId ?? "",
    ) as CardInstanceId;
    if (!state.runner.rig.programs.includes(targetCardId))
      throw new Error("Das Ziel-Icebreaker-Programm ist nicht installiert.");
    const targetDefinition = definitionFor(state, targetCardId);
    if (!deps.cardHasSubtype(targetDefinition, "icebreaker"))
      throw new Error("Das Ziel ist kein Icebreaker.");
    if (effect.counterType === "hack") {
      if (
        !state.cardInstances[targetCardId]?.faceup ||
        cardCounter(state, targetCardId, "hack") > 0 ||
        legalAction.payload?.runnerHackStrengthCounterPlacement !==
          effect.amount
      )
        throw Error("hack_counter_placement_requires_empty_target");
      legalAction.resolvedEffects = [
        ...(legalAction.resolvedEffects ?? []),
        mutatePublicIcebreakerCounter(
          state,
          targetCardId,
          "hack",
          effect.amount,
          definition.id,
          `${legalAction.source}:install-hack-counters`,
          "runner_hack_counter_placement",
        ),
      ];
    } else {
      addCardCounter(state, targetCardId, effect.counterType, effect.amount);
    }
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      targetDefinitionId: targetDefinition.id,
      counterType: effect.counterType,
      counterAmountAdded: effect.amount,
      remainingCounters: cardCounter(state, targetCardId, effect.counterType),
    };
    return true;
  }

  function resolvePostOnPlayGenericFollowups(
    state: GameState,
    definition: CardDefinition,
    legalAction: LegalAction,
  ): void {
    const effects = onPlayCardImplementationEffects(definition);
    const remoteServerTrashTagSequenceEffect = effects.find(
      (effect) =>
        effect.kind ===
        "trash_rezzed_ice_on_last_successful_run_fort_and_add_tags",
    );
    if (remoteServerTrashTagSequenceEffect) {
      const tagAmount = remoteServerTrashTagSequenceEffect.tagAmount;
      if (!Number.isInteger(tagAmount) || tagAmount <= 0)
        throw new Error("Remote-Detonator-Tagmenge ist ungueltig.");
      const serverId = state.runnerTurnFlags?.lastSuccessfulRunServerId;
      if (!serverId)
        throw new Error("Es gibt keinen erfolgreichen Run-Fort in diesem Zug.");
      const server = mustServer(state, serverId);
      const trashedDefinitionIds: CardDefinitionId[] = [];
      const targets = server.ice.filter(
        (id) =>
          mustInstance(state.cardInstances, id).rezzed === true &&
          !runnerTrashBlockedInFort(state, id),
      );
      for (const [index, iceId] of targets.entries()) {
        if (
          openInstalledIceTrashAttempt(
            state,
            legalAction,
            iceId,
            definition.id,
            "none",
            targets.slice(index + 1),
            tagAmount,
          )
        )
          return;
        deps.trashCorpInstalledCardToArchives(state, iceId, legalAction);
        if (state.corp.archives.includes(iceId))
          trashedDefinitionIds.push(definitionFor(state, iceId).id);
      }
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        remoteServerTrashTagSequenceResolved: true,
        serverId,
        trashedRezzedIceCount: trashedDefinitionIds.length,
        trashedCount: trashedDefinitionIds.length,
        ...(trashedDefinitionIds.length > 0
          ? { trashedCardDefinitionIds: trashedDefinitionIds.sort().join(",") }
          : {}),
      };
      state.pendingAddTagContinuation = {
        kind: "terminal",
        sourceDefinitionId: definition.id,
      };
      const runnerTagsBefore = state.runner.tags;
      if (
        addRunnerTagsWithPrevention(
          state,
          legalAction,
          tagAmount,
          definition.id,
        )
      )
        return;
      delete state.pendingAddTagContinuation;
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        tagsAdded: Math.max(0, state.runner.tags - runnerTagsBefore),
        runnerTagsAfter: state.runner.tags,
      };
    }
  }

  function resolveRunnerGripHeapStackShuffleDrawEvent(
    state: GameState,
    legalAction: LegalAction,
  ): void {
    const cardId = String(legalAction.payload?.cardId);
    const sourceDefinitionId = mustInstance(
      state.cardInstances,
      cardId,
    ).definitionId;
    removeFromAllZones(state, cardId);
    const specialZones = ensureSpecialZones(state);
    specialZones.removedFromGame.push(cardId);
    specialZones.removedFromGame.sort();
    state.cardInstances[cardId] = {
      ...mustInstance(state.cardInstances, cardId),
      faceup: true,
      zone: {
        side: "special",
        zone: "removed_from_game",
        visibility: "public",
      },
    };

    const allIds = [
      ...state.runner.grip,
      ...state.runner.heap,
      ...state.runner.stack,
    ].filter((id) => id !== cardId);
    state.runner.grip = [];
    state.runner.heap = [];
    state.runner.stack = shuffleStateIds(state, allIds, [
      30,
      sourceDefinitionId,
      state.stateVersion + 1,
    ]);
    for (const id of state.runner.stack) {
      state.cardInstances[id] = {
        ...mustInstance(state.cardInstances, id),
        zone: { side: "runner", zone: "stack" },
      };
    }
    const drawSummary = deps.drawRunnerCards(state, 5);
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      cardId,
      hiddenZoneBarrier: true,
      hiddenZoneAction: "p3_47_shuffle_grip_heap_stack_then_draw",
      specialZone: "removed_from_game",
      specialZoneVisibility: "public",
      specialZoneReason: sourceDefinitionId,
    };
    deps.applyRunnerDrawSummaryPayload(state, legalAction, drawSummary);
  }

  function shuffleGripTrashAndStackThenDrawForCardImplementation(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    drawCount: number,
    removePlayedCardFromGame: true,
  ): { publicPayload: Record<string, string | number | boolean> } {
    if (removePlayedCardFromGame !== true)
      throw new Error(
        "Diese Shuffle-Draw-Implementierung muss die ausgespielte Karte aus dem Spiel entfernen.",
      );
    removeFromAllZones(state, sourceCardId);
    const specialZones = ensureSpecialZones(state);
    specialZones.removedFromGame.push(sourceCardId);
    specialZones.removedFromGame.sort();
    state.cardInstances[sourceCardId] = {
      ...mustInstance(state.cardInstances, sourceCardId),
      faceup: true,
      zone: {
        side: "special",
        zone: "removed_from_game",
        visibility: "public",
      },
    };

    const gripCount = state.runner.grip.length;
    const heapCount = state.runner.heap.length;
    const stackCount = state.runner.stack.length;
    const allIds = [
      ...state.runner.grip,
      ...state.runner.heap,
      ...state.runner.stack,
    ].filter((id) => id !== sourceCardId);
    state.runner.grip = [];
    state.runner.heap = [];
    state.runner.stack = shuffleStateIds(state, allIds, [
      30,
      sourceDefinitionId,
      state.stateVersion + 1,
    ]);
    for (const id of state.runner.stack) {
      state.cardInstances[id] = {
        ...mustInstance(state.cardInstances, id),
        zone: { side: "runner", zone: "stack" },
      };
    }
    const drawSummary = deps.drawRunnerCards(state, drawCount);
    const payload = {
      hiddenZoneBarrier: true,
      hiddenZoneAction: "p3_47_shuffle_grip_heap_stack_then_draw",
      sourceDefinitionId,
      shuffledGripCount: gripCount,
      shuffledTrashCount: heapCount,
      shuffledStackCount: stackCount,
      shuffledCardsCount: allIds.length,
      drawnCount: drawSummary.drawnCount,
      removedFromGame: true,
      specialZone: "removed_from_game",
      specialZoneVisibility: "public",
      specialZoneReason: sourceDefinitionId,
      randomCounterAfter: state.randomCounter,
    };
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...payload,
    };
    deps.applyRunnerDrawSummaryPayload(state, legalAction, drawSummary);
    return { publicPayload: legalAction.payload ?? payload };
  }

  function startRunnerProgramTrashBeforeInstallChoice(
    state: GameState,
    sourceCardId: CardInstanceId,
    legalAction: LegalAction,
  ): void {
    if (
      !state.runner.grip.includes(sourceCardId) &&
      !programReserveReady(state, sourceCardId) &&
      !assertRunnerHeapTopPlay(state, legalAction, sourceCardId)
    )
      throw new Error(
        "Die Programmquelle liegt nicht in einer verfügbaren Installationszone.",
      );
    const definition = definitionFor(state, sourceCardId);
    if (definition.type !== "program")
      throw new Error(
        "Nur Programme koennen vor der Installation Programmtrash oeffnen.",
      );

    const preEncounterInstall =
      state.run?.preEncounterInstallWindow?.installation;
    const boundPreEncounterInstall =
      preEncounterInstall?.originActionId === legalAction.actionId
        ? preEncounterInstall
        : undefined;
    const quotedInstallCost = paidFreeRunnerProgramReinstall(state, legalAction)
      ? 0
      : Math.max(
          0,
          runnerInstallCreditCost(state, sourceCardId) -
            (boundPreEncounterInstall?.creditDiscount ?? 0),
        );
    if (
      deps.availableRunnerProgramInstallCredits(state) +
        runnerProgramInstallTemporaryCredit(state, legalAction.payload) <
      quotedInstallCost
    )
      throw new Error("Nicht genug Credits fuer die Programminstallation.");
    const hostOnCardId = legalAction.payload?.hostOnCardId;
    if (hostOnCardId !== undefined && typeof hostOnCardId !== "string")
      throw Error("program_trash_install_host_invalid");
    const options = deps
      .installedRunnerProgramTrashOptionsForInstall(state)
      .filter(
        (id) =>
          !hostOnCardId || state.cardInstances[id]?.hostedOn === hostOnCardId,
      )
      .map((cardId: CardInstanceId) => {
        const optionDefinition = definitionFor(state, cardId);
        return {
          id: `card_${cardId}`,
          label: optionDefinition.title,
          value: cardId,
        };
      });
    if (options.length === 0)
      throw new Error("Es gibt kein installiertes Programm zum Trashen.");
    if (
      hostOnCardId
        ? !deps.canHostProgramOnDaemon(
            state,
            hostOnCardId,
            definition,
            options.map((o) => o.value),
          )
        : !deps.runnerProgramInstallMemoryReachableAfterTrash(state, definition)
    )
      throw new Error(
        "Durch Programmtrash kann nicht genug MU freigemacht werden.",
      );
    const installActionGrant = runnerInstallGrantBinding(state, legalAction);
    state.pendingChoice = {
      choiceId: `runner_program_trash_before_install_${state.stateVersion + 1}`,
      side: "runner",
      source: bindChoiceSource("runner_program_trash_before_install", {
        sourceCardId,
        stateVersion: state.stateVersion + 1,
        payment: runnerInstallPaymentBinding(legalAction.payload),
        valuPak:
          legalAction.payload?.v1922ValuPakInstallAction === true
            ? true
            : undefined,
      }),
      sourceCardInstanceId: sourceCardId,
      sourceCardDefinitionId: definition.id,
      continuation: {
        family: "runner_program_trash_before_install",
        ...(installActionGrant ? { installActionGrant } : {}),
        ...(legalAction.payload?.v1922ValuPakInstallAction === true
          ? {
              restrictedInstallGrant: restrictedInstallBinding(
                currentRestrictedActionGrant(
                  state,
                  "runner",
                  RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall,
                )!,
              ),
            }
          : {}),
        ...(typeof legalAction.payload?.runnerHeapTopPlayGrantSourceId ===
        "string"
          ? {
              heapTopPlayGrantSourceId:
                legalAction.payload.runnerHeapTopPlayGrantSourceId,
            }
          : {}),
        ...(hostOnCardId ? { hostOnCardId } : {}),
        ...(programReserveBinding(state, sourceCardId)
          ? { programReserve: programReserveBinding(state, sourceCardId)! }
          : {}),
        ...(isPaidRunnerProgramSwapInstall(state, legalAction)
          ? {
              programSwapOriginActionId:
                state.pendingRunnerProgramSwap!.originActionId,
            }
          : {}),
        ...(boundPreEncounterInstall
          ? { preEncounterInstallOriginActionId: legalAction.actionId }
          : {}),
        originActionId: legalAction.actionId,
        sourceCardInstanceId: sourceCardId,
        sourceCardDefinitionId: definition.id,
        ...(typeof legalAction.payload?.selectedCardId === "string"
          ? { selectedCardId: legalAction.payload.selectedCardId }
          : {}),
        ...(typeof legalAction.payload?.selectedSubtype === "string"
          ? { selectedSubtype: legalAction.payload.selectedSubtype }
          : {}),
        createdAtStateVersion: state.stateVersion + 1,
      },
      prompt: "Programme vor Installation trashen",
      kind: "select_cards",
      options,
      minSelections: state.pendingRunnerProgramSwap ? 1 : 0,
      maxSelections: options.length,
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
  }

  function resolveRunnerProgramTrashBeforeInstallChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
    output?: ChronicleOutputContext,
  ): void {
    const choice = state.pendingChoice;
    if (
      !choice ||
      !isChoiceSourceOf(choice.source, "runner_program_trash_before_install")
    )
      throw new Error("Es ist keine Programmtrash-Installationschoice offen.");
    const continuation = choice.continuation;
    if (
      continuation?.family !== "runner_program_trash_before_install" ||
      continuation.createdAtStateVersion !== choice.stateVersion ||
      continuation.originActionId.length === 0 ||
      choice.sourceCardInstanceId !== continuation.sourceCardInstanceId ||
      choice.sourceCardDefinitionId !== continuation.sourceCardDefinitionId
    )
      throw new Error(
        "Die Programmtrash-Installationsfortsetzung ist ungültig.",
      );
    const sequence = continuation.restrictedInstallGrant;
    const wasRestricted =
      readChoiceBindings(choice.source, "runner_program_trash_before_install")
        ?.valuPak === true;
    if (wasRestricted !== (sequence !== undefined))
      throw Error("restricted_action_grant_continuation_missing");
    if (sequence) {
      const current = currentRestrictedActionGrant(
        state,
        "runner",
        RESTRICTED_ACTION_GRANT_KEYS.valuPakProgramInstall,
      );
      if (
        !current ||
        !restrictedInstallMatches(current, restrictedInstallPayload(sequence))
      )
        throw Error("restricted_action_grant_continuation_changed");
    }
    const sourceCardId = continuation.sourceCardInstanceId;
    const installActionGrant = resumeRunnerInstallGrant(
      state,
      continuation.installActionGrant,
      sourceCardId,
    );
    const heapPlay = continuation.heapTopPlayGrantSourceId
      ? runnerHeapTopPlayBinding(state)
      : undefined;
    if (
      continuation.heapTopPlayGrantSourceId &&
      (heapPlay?.source.instanceId !== continuation.heapTopPlayGrantSourceId ||
        heapPlay.cardId !== sourceCardId)
    )
      throw Error("runner_heap_top_memory_install_binding_changed");
    if (
      !sourceCardId ||
      (!state.runner.grip.includes(sourceCardId) &&
        !programReserveReady(state, sourceCardId) &&
        !heapPlay)
    )
      throw new Error(
        "Die Programmquelle liegt nicht in einer verfügbaren Installationszone.",
      );
    const reserve = programReserveBinding(state, sourceCardId);
    if (JSON.stringify(reserve) !== JSON.stringify(continuation.programReserve))
      throw Error("program_reserve_memory_binding_changed");
    // The authoritative install action may open this choice immediately before
    // another resolver moves the game into a run. The pending choice freezes
    // all other actions, so resolution remains bound to that validated install
    // even if the phase has advanced in the meantime.
    const preEncounterInstall =
      state.run?.preEncounterInstallWindow?.installation;
    const swap = state.pendingRunnerProgramSwap;
    const swapInstall = continuation.programSwapOriginActionId !== undefined;
    if (
      swapInstall &&
      (!swap ||
        swap.originActionId !== continuation.programSwapOriginActionId ||
        sourceCardId !== swap.programCardId ||
        continuation.originActionId !== swap.installAction.actionId)
    )
      throw new Error("runner_program_swap_memory_origin_invalid");
    const preEncounterWithoutAction =
      continuation.preEncounterInstallOriginActionId !== undefined;
    const trade = state.pendingRunnerReserveTrade;
    const granted = state.pendingRunnerDrawInstall ?? trade;
    const grantInstall =
      granted?.stage === "installing" &&
      granted.installAction?.actionId === continuation.originActionId &&
      granted.installAction.payload?.cardId === sourceCardId;
    const withoutAction =
      preEncounterWithoutAction || swapInstall || grantInstall;
    if (
      preEncounterWithoutAction &&
      (!preEncounterInstall ||
        continuation.preEncounterInstallOriginActionId !==
          preEncounterInstall.originActionId ||
        continuation.originActionId !== preEncounterInstall.originActionId ||
        sourceCardId !== preEncounterInstall.programCardId)
    )
      throw new Error("pre_encounter_install_memory_origin_invalid");
    if (!withoutAction && state.runner.clicks <= 0)
      throw new Error("Der Runner hat keinen Klick fuer die Installation.");
    const definition = definitionFor(state, sourceCardId);
    if (definition.id !== continuation.sourceCardDefinitionId)
      throw new Error(
        "Die Programmtrash-Installationsquelle stimmt nicht mehr überein.",
      );
    if (definition.type !== "program")
      throw new Error(
        "Nur Programme koennen ueber diese Choice installiert werden.",
      );

    const waiveSwapInstallCost =
      swapInstall &&
      swap &&
      paidFreeRunnerProgramReinstall(state, swap.installAction);
    const quotedInstallCost = waiveSwapInstallCost
      ? 0
      : Math.max(
          0,
          runnerInstallCreditCost(state, sourceCardId) -
            (preEncounterWithoutAction
              ? (preEncounterInstall?.creditDiscount ?? 0)
              : 0),
        );
    if (
      deps.availableRunnerProgramInstallCredits(state) +
        (sequence
          ? runnerProgramInstallTemporaryCredit(state, {
              ...restrictedInstallPayload(sequence),
              v1922ValuPakInstallAction: true,
            })
          : 0) <
      quotedInstallCost
    )
      throw new Error("Nicht genug Credits fuer die Programminstallation.");

    const trashIds = deps.selectedChoiceCardIds(
      choice,
      playerAction,
    ) as CardInstanceId[];
    const uniqueTrashIds = [...new Set(trashIds)];
    if (uniqueTrashIds.length !== trashIds.length)
      throw new Error("Die Programmtrash-Auswahl enthaelt doppelte Karten.");
    for (const cardId of uniqueTrashIds) {
      if (!state.runner.rig.programs.includes(cardId))
        throw new Error(
          "Die Programmtrash-Auswahl enthaelt kein installiertes Programm.",
        );
      const instance = mustInstance(state.cardInstances, cardId);
      if (
        definitionFor(state, cardId).type !== "program" &&
        instance.installedAsRunnerProgram === undefined
      )
        throw new Error("Nur installierte Programme koennen getrasht werden.");
    }

    const { hostOnCardId, requiredMemoryToFree, selectedMemoryFreed } =
      programInstallMemoryForSelection(
        programReplacementMemory(state, choice),
        uniqueTrashIds,
      );
    const needsMemory = hostOnCardId
      ? !deps.canHostProgramOnDaemon(
          state,
          hostOnCardId,
          definition,
          uniqueTrashIds,
        )
      : requiredMemoryToFree > selectedMemoryFreed;
    if (needsMemory && uniqueTrashIds.length === 0) {
      delete state.pendingChoice;
      if (withoutAction && state.run?.preEncounterInstallWindow)
        delete state.run.preEncounterInstallWindow.installation;
      if (grantInstall) {
        if (trade) {
          // Declining MU sacrifice keeps the explicit three-way delivery choice.
          delete state.pendingRunnerReserveTrade;
          openReserveTrade(state, trade.sourceCardId, deps);
        } else if (state.pendingRunnerDrawInstall?.installThenRun) {
          granted.stage = "drawing";
          delete granted.installAction;
          delete granted.normalInstallActionId;
          reportRunnerDrawInstall(state, legalAction, "installing");
        } else {
          reportRunnerDrawInstall(state, legalAction, "declined");
          delete state.pendingRunnerDrawInstall;
        }
      }
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        hiddenZoneBarrier: true,
        ...(grantInstall ? {} : { sourceDefinitionId: definition.id }),
        runnerProgramTrashBeforeInstall: true,
        installed: false,
        installCancelled: true,
        installBlockedReason: "insufficient_memory",
      };
      return;
    }
    if (needsMemory)
      throw new Error("Die Programmtrash-Auswahl macht nicht genug MU frei.");

    const trashedDefinitionIds = uniqueTrashIds.map(
      (cardId) => definitionFor(state, cardId).id,
    );
    delete state.pendingChoice;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...runnerInstallPaymentPayloadForChoiceSource(choice.source),
      ...(readChoiceBindings(
        choice.source,
        "runner_program_trash_before_install",
      )?.valuPak
        ? {
            v1922ValuPakInstallAction: true,
            ...restrictedInstallPayload(sequence!),
          }
        : {}),
      cardId: sourceCardId,
      ...(heapPlay
        ? {
            runnerHeapTopPlayGrantSourceId: heapPlay.source.instanceId,
            runnerHeapTopPlayGrantDefinitionId: heapPlay.source.definitionId,
          }
        : {}),
      ...(hostOnCardId ? { hostOnCardId } : {}),
      ...(continuation.selectedCardId
        ? { selectedCardId: continuation.selectedCardId }
        : {}),
      ...(continuation.selectedSubtype
        ? { selectedSubtype: continuation.selectedSubtype }
        : {}),
      ...(grantInstall
        ? trade
          ? { reserveTradeOriginActionId: trade.originActionId }
          : { gripInstallOriginActionId: granted!.originActionId }
        : {}),
      ...(swapInstall && swap
        ? { runnerProgramSwapOriginActionId: swap.originActionId }
        : {}),
      ...(preEncounterWithoutAction && preEncounterInstall
        ? {
            preEncounterInstallSourceId: preEncounterInstall.sourceCardId,
            preEncounterInstallCapabilityId: preEncounterInstall.capabilityId,
            preEncounterInstallOriginActionId:
              preEncounterInstall.originActionId,
            iceId: state.run!.preEncounterInstallWindow!.iceId,
          }
        : {}),
      runnerProgramTrashBeforeInstall: true,
      runnerProgramTrashBeforeInstallResolved: true,
      runnerProgramTrashBeforeInstallCostsPrepaid: true,
      ...(reserve ? programReserveInstallPayload(state, sourceCardId) : {}),
      trashedCount: uniqueTrashIds.length,
      ...(trashedDefinitionIds.length > 0
        ? { trashedCardDefinitionIds: trashedDefinitionIds.join(",") }
        : {}),
    };
    const paymentResult = deps.spendRunnerInstallCredits(
      state,
      quotedInstallCost,
      definition.type,
      legalAction.payload,
    );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      ...runnerInstallPaymentPublicPayload(paymentResult),
    };
    const installationOrigin = captureRunnerInstallationOrigin(
      state,
      sourceCardId,
    );
    // Payment commits this target to the install before MU costs can remove
    // its source. It is no longer a remaining spare to return to the heap.
    if (reserve) delete state.cardInstances[sourceCardId]!.programReserve;
    for (const cardId of uniqueTrashIds)
      deps.trashRunnerInstalledCardToHeap(state, cardId);
    executeInstallCard(
      installCardHost(state, installActionGrant, output),
      legalAction,
      installationOrigin,
    );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      hiddenZoneBarrier: true,
      sourceDefinitionId: definition.id,
      installed: true,
      memoryUsedAfter: state.runner.memoryUsed,
      memoryLimitAfter: runnerMemoryLimit(state),
    };
  }

  return {
    installCardHost,
    rezCardHost,
    resolveRunnerTargetedEventImplementation,
    resolvePostOnPlayGenericFollowups,
    resolveRunnerGripHeapStackShuffleDrawEvent,
    shuffleGripTrashAndStackThenDrawForCardImplementation,
    startRunnerProgramTrashBeforeInstallChoice,
    resolveRunnerProgramTrashBeforeInstallChoice,
  };
}
