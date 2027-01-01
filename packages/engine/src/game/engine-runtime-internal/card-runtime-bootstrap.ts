import { isPublicHeapInstallCard, reportDirectHeapInstall } from "../hidden-zone/direct-stack-install-chronicle";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import { startCorpArchivesIceHostRez } from "../rez/corp-archives-ice-host-rez";
import { startCorpIceRedistribution } from "../play/corp-ice-redistribution";
import { isTurnDerezLocked } from "../../mechanics/turn-ice-derez-state";
import {
  canStartCorpHqInstallSequence,
  startCorpHqInstallSequence,
} from "../install/corp-hq-install-sequence";
import { iceIsBugRezLocked } from "../counters/ice-bug-counters";
import { requiresPaidCounterReserveRezReceipt } from "../../mechanics/ice-counter-reserve";
import { trashCorpRdTopFacedown } from "../hidden-zone/corp-rd-trash";
import { heapProgramInstallActionsForEffect } from "../legal-actions";
import { cloneGameStateForAction } from "../apply-action-state";
import { installCard } from "../install/install-card";
import { gainCreditsForCardImplementation } from "../card-implementation/card-effect-credit-gain";
import {
  canStartHqUpgradeInstall,
  startHqUpgradeInstall,
} from "../install/hq-upgrade-install-sequence";
import * as runtimePorts from "./runtime-port-bindings";
import { temporaryIceStrengthPulseBonus } from "../../ability-engine/temporary-ice-strength-pulse";
import { grantSourceBoundActions } from "./turn-action-economy-runtime";
import {
  type CardDefinitionId,
  type CardInstanceId,
  type CounterType,
  type GameState,
  type LegalAction,
  type PlayerAction,
  bindChoiceSource,
  isChoiceSourceOf,
  readCompleteChoiceBindings,
} from "@netgrid/shared";
import { rezCostForCard } from "../payment";
import { operationIceRezCreditReduction } from "../payment/corp-rez-cost";
import { buildCanonicalPaidIceRezActions } from "../run/run-rez-window";
import { rezCard as executeRezCard } from "../rez/rez-card";
import {
  corpArchivesRootInstallOptions,
  assertCorpArchivesRootInstallQuote,
  installCorpRootFromFaceupArchives,
} from "../install/corp-archives-root-install";
import { selectedChoiceIds } from "../choices/choice-validation";
import {
  definitionFor,
  mustInstance,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { drawCorpCards } from "../state/draw-random";
import { spendCorpGeneralCredits } from "../payment/corp-run-credit-payment";
import { spendClick, spendCredits } from "../state/economy-mutation";
import {
  applyCreditGain,
  creditGainPublicPayload,
} from "../economy/credit-gain";
import {
  addCardCounter,
  cardCounter,
  ensureRunnerTurnFlags,
  hasSuccessfulHqRunThisTurn,
  spendCardCounter,
} from "../state/turn-flags-counters";
import { cleanupEmptyRemotes, removeFromAllZones } from "../state/zone-mutation";
import { buildLegalAction as action } from "../turn/action-builders";
import { purgeableRunnerVirusCounterAmount } from "../turn/turn-basic-execution";
import { addPurgeableRunnerVirusCounter } from "../run/run-end-counter-triggers";
import { effectiveIceRunSubroutines } from "../run/effective-ice-run-subroutines";
import { syncPendingChoiceAfterRunnerCostPenaltySupport } from "../payment/runner-payment-support";
import { topRunnerHeapCardId } from "../abilities/runner-special-trigger-execution";
import {
  addRunnerTagsWithPrevention,
  hiddenRunnerResourceRevealPayload,
} from "../damage/damage-core";
import { startCorpDiscardHqWithRetainPaymentChoice } from "../hidden-zone/nonsearch-choice-handlers";
import {
  createGameCardImplementationRuntimeDeps,
  type GameCardImplementationRuntimeDepsHost,
} from "../card-implementation/card-implementation-runtime-deps";
import { type HiddenZoneRuntimeDepsHost } from "../card-implementation/hidden-zone-runtime-deps";
import { type InstallRezRuntimeDepsHost } from "../card-implementation/install-rez-runtime-deps";
import { type CounterLifecycleRuntimeDepsHost } from "../card-implementation/counter-lifecycle-runtime-deps";
import { type TraceRuntimeDepsHost } from "../card-implementation/trace-runtime-deps";
import { createCardImplementationEffectAdapters } from "../../ability-engine/card-implementation-effect-adapters";
import { executeCardImplementationEffects } from "../../ability-engine/effect-interpreter";
import { executeCardImplementationLifecycleEffects } from "../../ability-engine/card-implementation-runtime";
import {
  replaceFortCardsFromHq,
  resolveFortHqReplacementChoice,
} from "./fort-hq-replacement-runtime";

import {
  corpScoredBlackOpsAgendaLastTurn,
  finishRun,
  resolveRunnerLastTurnInstalledResourceTargetId,
  runnerStoleAgendaSubtypeThisTurn,
  scoreInstalledRunnerProgramAsAgenda,
} from "./runtime-bootstrap-support";
export function configureCardRuntimeBootstrap() {
  function rezInstalledIceWithCreditReduction(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    reduction: number,
  ) {
    const target = legalAction.payload?.targetCardId;
    if (
      typeof target !== "string" ||
      legalAction.type !== "play_operation" ||
      legalAction.side !== "corp" ||
      legalAction.source !== sourceCardId ||
      legalAction.payload?.cardId !== sourceCardId ||
      state.cardInstances[sourceCardId]?.zone.zone !== "archives" ||
      operationIceRezCreditReduction(state, sourceCardId) !== reduction
    )
      throw new Error("OPERATION_REZ_SOURCE_BINDING_INVALID");
    const candidate = buildCanonicalPaidIceRezActions(
      runtimePorts.runRezWindowHostForState(state),
      target,
      { operationCreditReductionSourceCardId: sourceCardId },
    ).find((rez) => rez.actionId === legalAction.payload?.operationRezActionId);
    if (
      !candidate ||
      candidate.payload?.operationRezSourceCardId !== sourceCardId ||
      legalAction.payload?.targetDefinitionId !==
        definitionFor(state, target).id ||
      legalAction.payload.operationRezCreditCost !==
        candidate.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)
    )
      throw new Error("OPERATION_REZ_TARGET_QUOTE_INVALID");
    executeRezCard(runtimePorts.rezCardHost(state), target, false, candidate, {
      runContinuation: "none",
      originAction: legalAction,
    });
    const payload = { ...candidate.payload };
    delete payload.cardId;
    legalAction.resolvedEffects = [
      ...(legalAction.resolvedEffects ?? []),
      ...(candidate.resolvedEffects ?? []),
    ];
    return {
      publicPayload: {
        ...payload,
        targetCardId: target,
        targetDefinitionId: definitionFor(state, target).id,
      },
    };
  }
  // CardImplementation effect adapters are the mutation boundary for effects that
  // still need host primitives. The adapters may call these functions, but card
  // files and runtime code stay free of index.ts imports and card-specific logic.
  const cardImplementationEffectAdapters =
    createCardImplementationEffectAdapters({
      drawCorpCards,
      drawRunnerCards: runtimePorts.drawRunnerCards,
      runnerDrawSummaryPublicPayload:
        runtimePorts.runnerDrawSummaryPublicPayload,
      addCardCounter,
      cardCounter,
      spendCardCounter,
      gainCredits: (state, side, amount, sourceCardId) => {
        const sourceDefinitionId = definitionFor(state, sourceCardId).id;
        const result = applyCreditGain(state, {
          side,
          baseAmount: amount,
          source: {
            kind: "hosted_credit_take",
            sourceCardId,
            sourceDefinitionId,
            reason: "take_hosted_credits",
          },
        });
        return {
          creditedAmount: result.creditedAmount,
          creditsAfter: result.creditsAfter,
          publicPayload: creditGainPublicPayload(result),
        };
      },
      mustInstance,
      definitionFor,
      runnerInstalledCardIds,
      hiddenRunnerResourceRevealPayload,
      trashCorpInstalledCardToArchives: (state, source, action) => {
        runtimePorts.trashCorpInstalledCardToArchives(state, source, action);
        // Self-trash completes the departure. An install overwriting a root
        // uses its own transition and still needs the target fort.
        cleanupEmptyRemotes(state);
      },
      trashRunnerInstalledCardToHeap:
        runtimePorts.trashRunnerInstalledCardToHeap,
      removeRunnerInstalledCardFromGame:
        runtimePorts.removeRunnerInstalledCardFromGame,
    });

  // Runtime dependencies define the host contract for declarative
  // CardImplementation abilities and lifecycle hooks. Payment timing, movement,
  // damage windows, and source trashing remain owned by index.ts primitives.
  function hiddenZoneRuntimeDepsHost(): HiddenZoneRuntimeDepsHost {
    return {
      cards: {
        runnerInstalledCardIds,
        topRunnerHeapCardId,
      },
      hiddenZone: {
        searchActivationTargetHost:
          runtimePorts.hiddenZoneSearchActivationTargetHost,
        searchActivationHandlerHost:
          runtimePorts.hiddenZoneSearchActivationHandlerHost,
        arrangeChoiceHandlerHost:
          runtimePorts.hiddenZoneArrangeChoiceHandlerHost,
        nonSearchChoiceHandlerHost:
          runtimePorts.hiddenZoneNonSearchChoiceHandlerHost,
        corpZoneChoiceHandlerHost: runtimePorts.corpZoneChoiceHandlerHost,
      },
      callbacks: {
        startRunnerPrivateLookChoice: (
          state,
          legalAction,
          sourceCardId,
          sourceDefinitionId,
          zone,
          count,
          insteadOfAccess,
        ) =>
          runtimePorts.startRunnerPrivateLookChoice(
            state,
            sourceCardId,
            sourceDefinitionId,
            zone,
            count,
            insteadOfAccess ? "successful_run" : "ability",
            legalAction,
            insteadOfAccess,
          ),
        exposeInstalledCorpCardTargets:
          runtimePorts.exposeInstalledCorpCardTargets,
        exposeInstalledCorpCard:
          runtimePorts.exposeInstalledCorpCardForImplementation,
        startExposeInstalledCorpCardsChoice:
          runtimePorts.startExposeInstalledCorpCardsChoice,
        exposeOutermostIceOfEachDataFort:
          runtimePorts.exposeOutermostIceOfEachDataFort,
        outermostIceExposures: runtimePorts.outermostIceExposures,
        shuffleGripTrashAndStackThenDrawForCardImplementation:
          runtimePorts.shuffleGripTrashAndStackThenDrawForCardImplementation,
      },
    };
  }
  function traceRuntimeDepsHost(): TraceRuntimeDepsHost {
    return {
      trace: {
        orchestrationHost: runtimePorts.traceOrchestrationHost,
        resolveRunnerLastTurnInstalledResourceTargetId,
      },
    };
  }

  function installRezRuntimeDepsHost(): InstallRezRuntimeDepsHost {
    return {
      cards: { definitionFor },
      install: {
        heapProgramOffers: (state, id, discount) => {
          if(!isPublicHeapInstallCard(state,id))return [];
          const paid = cloneGameStateForAction(state);
          runtimePorts.removeRunnerInstalledCardFromGame(paid, id);
          return heapProgramInstallActionsForEffect(paid, discount).filter(action=>{
            const host=action.payload?.hostOnCardId;
            return host===undefined||typeof host==="string"&&isPublicHeapInstallCard(paid,host);
          });
        },
        installHeapProgram: (state, install, discount, activation, output) => {
          const result=installCard(
            runtimePorts.installCardHost(state, undefined, output),
            install,
            undefined,
            discount,
          );
          if(result)reportDirectHeapInstall(state,activation.action,activation.sourceDefinitionId,result,activation.paid);
          return result;
        },
        canStartCorpHqInstallSequence,
        startCorpHqInstallSequence,
        canStartHqUpgradeInstall: (state, sourceId, effect) =>
          canStartHqUpgradeInstall(
            runtimePorts.installCardHost(state),
            sourceId,
            effect,
          ),
        startHqUpgradeInstall: (state, action, sourceId, effect) =>
          startHqUpgradeInstall(
            runtimePorts.installCardHost(state),
            action,
            sourceId,
            effect,
          ),
        corpArchivesRootInstallOptions: (state) =>
          corpArchivesRootInstallOptions(runtimePorts.installCardHost(state)),
        validateCorpArchivesRootInstall: (state, action) => {
          assertCorpArchivesRootInstallQuote(
            runtimePorts.installCardHost(state),
            action,
          );
        },
        installCorpRootFromFaceupArchives: (state, action) =>
          installCorpRootFromFaceupArchives(
            runtimePorts.installCardHost(state),
            action,
          ),
        runnerInstallableProgramIdsForValuPak:
          runtimePorts.runnerInstallableProgramIdsForValuPak,
      },
      rez: {
        affordableRezzedInstalledIceIdsForRunner:
          runtimePorts.affordableRezzedInstalledIceIdsForRunner,
        unrezzedInstalledIceIds: runtimePorts.unrezzedInstalledIceIds,
        rezzedBlackIceIds: runtimePorts.rezzedBlackIceIds,
        startPayRezCostToTrashRezzedIceChoice:
          runtimePorts.startPayRezCostToTrashRezzedIceChoice,
        startTrashUnrezzedIceChoice: runtimePorts.startTrashUnrezzedIceChoice,
        startCorpChoiceRezOrTrashIceChoice:
          runtimePorts.startCorpChoiceRezOrTrashIceChoice,
        startDerezRezzedBlackIceChoice:
          runtimePorts.startDerezRezzedBlackIceChoice,
      },
      runner: { ensureTurnFlags: ensureRunnerTurnFlags },
    };
  }
  function counterLifecycleRuntimeDepsHost(): CounterLifecycleRuntimeDepsHost {
    return {
      counters: {
        cardCounter,
        addCounterToAllInstalledRunnerIcebreakers:
          runtimePorts.addCounterToAllInstalledRunnerIcebreakers,
      },
      lifecycle: {
        hasSuccessfulHqRunThisTurn,
        runnerLiberatedAgendaSubtypeThisTurn: runnerStoleAgendaSubtypeThisTurn,
        corpScoredBlackOpsAgendaLastTurn,
      },
    };
  }

  function trashTopCorpRdCards(
    state: GameState,
    legalAction: LegalAction,
    sourceDefinitionId: CardDefinitionId,
    amount: 2,
  ): { publicPayload: Record<string, string | number | boolean> } {
    if (amount !== 2 || state.corp.rd.length < amount)
      throw new Error("R&D enthält nicht genug Karten für diese Kosten.");
    const trashed = trashCorpRdTopFacedown(state, amount, "corp");
    const payload = {
      hiddenZoneBarrier: true,
      hiddenZoneAction: "trash_top_corp_rd",
      sourceDefinitionId,
      trashedCardsCount: trashed.length,
    };
    legalAction.payload = { ...(legalAction.payload ?? {}), ...payload };
    return { publicPayload: payload };
  }

  function rezInstalledIceWithLifecycleCounters(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
    input: {
      counterType: Extract<CounterType, "kludge" | "term">;
      amount: number;
      amountKind:
        | "bounded_x_by_rez_cost_min_one"
        | "chosen_x_min_one"
        | "target_rez_cost";
      lifecycle:
        | "remove_one_counter_start_corp_turn_trash_on_last"
        | "rent_to_own_start_corp_turn";
    },
  ): { publicPayload: Record<string, string | number | boolean> } {
    void sourceCardId;
    const targetCardId = String(legalAction.payload?.targetCardId ?? "") as
      | CardInstanceId
      | "";
    const target = targetCardId ? state.cardInstances[targetCardId] : undefined;
    const definition = targetCardId
      ? definitionFor(state, targetCardId)
      : undefined;
    if (
      !target ||
      !definition ||
      target.controller !== "corp" ||
      target.zone.side !== "corp" ||
      target.zone.zone !== "serverIce" ||
      definition.type !== "ice" ||
      requiresPaidCounterReserveRezReceipt(definition.id) ||
      target.rezzed === true ||
      isTurnDerezLocked(state, targetCardId) ||
      iceIsBugRezLocked(target)
    )
      throw new Error("Das Rez-Ziel ist nicht legal.");
    const targetRezCost = rezCostForCard(state, targetCardId);
    if (Number(legalAction.payload?.targetRezCost) !== targetRezCost)
      throw new Error("Die gebundene Rez-Kostenangabe ist nicht mehr gültig.");
    let counterAmount = Math.max(0, Math.floor(input.amount));
    if (input.counterType === "kludge") {
      counterAmount = Math.max(
        0,
        Math.floor(Number(legalAction.payload?.xValue ?? 0)),
      );
      const paidCredits = legalAction.costs.reduce(
        (sum, cost) => sum + Math.max(0, Math.floor(cost.credits ?? 0)),
        0,
      );
      const creditsBeforePayment = state.corp.credits + paidCredits;
      const upperBound =
        input.amountKind === "bounded_x_by_rez_cost_min_one"
          ? Math.min(Math.max(1, targetRezCost), creditsBeforePayment)
          : creditsBeforePayment;
      if (
        Number(legalAction.payload?.xUpperBound) !== upperBound ||
        Number(legalAction.payload?.xMinimum) !== 1 ||
        Number(legalAction.payload?.xMaximum) !== upperBound ||
        Number(legalAction.payload?.xCreditsPerUnit) !== 1 ||
        legalAction.payload?.variableCostKind !== "printed_play_cost" ||
        paidCredits !== counterAmount ||
        counterAmount < 1 ||
        counterAmount > upperBound
      )
        throw new Error("Die gewählte Counter-Anzahl ist nicht legal.");
    } else {
      counterAmount = targetRezCost;
    }
    state.cardInstances[targetCardId] = {
      ...target,
      rezzed: true,
      faceup: true,
    };
    if (counterAmount > 0)
      addCardCounter(state, targetCardId, input.counterType, counterAmount);
    const payload = {
      sourceDefinitionId,
      targetCardId,
      targetDefinitionId: definition.id,
      targetRezCost,
      freeRez: true,
      counterType: input.counterType,
      addedCounterAmount: counterAmount,
      remainingCounters: cardCounter(state, targetCardId, input.counterType),
    };
    legalAction.payload = { ...(legalAction.payload ?? {}), ...payload };
    executeCardImplementationLifecycleEffects(
      cardImplementationRuntimeDeps,
      state,
      legalAction,
      definition,
      targetCardId,
      "on_rez",
    );
    return { publicPayload: payload };
  }

  function doubleChosenIceStrengthUntilEndOfTurn(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
    targetIceId: CardInstanceId,
    maxStrength: number,
  ): { publicPayload: Record<string, string | number | boolean> } {
    const target = mustInstance(state.cardInstances, targetIceId);
    const targetDefinition = definitionFor(state, targetIceId);
    if (
      target.controller !== "corp" ||
      target.zone.side !== "corp" ||
      target.zone.zone !== "serverIce" ||
      targetDefinition.type !== "ice" ||
      !target.rezzed
    )
      throw new Error("Sterdroid braucht ein gerezztes installiertes ICE.");
    const currentStrength = runtimePorts.iceStrengthFor(state, targetIceId);
    const amount = temporaryIceStrengthPulseBonus(currentStrength, maxStrength);
    if (amount > 0) {
      state.cardInstances[targetIceId] = {
        ...target,
        strengthModifier: target.strengthModifier + amount,
      };
      state.temporaryIceStrengthModifiersUntilEndOfTurn = [
        ...(state.temporaryIceStrengthModifiersUntilEndOfTurn ?? []),
        {
          sourceCardInstanceId: sourceCardId,
          sourceDefinitionId,
          targetIceId,
          amount,
          turnSerial: Math.max(0, Math.floor(state.turnSerial ?? 0)),
          expires: "turn_end",
        },
      ];
    }
    const payload = {
      sourceDefinitionId,
      targetCardDefinitionId: targetDefinition.id,
      iceStrengthBefore: currentStrength,
      iceStrengthAfter: currentStrength + amount,
      iceStrengthBonusApplied: amount,
      iceStrengthBonusExpires: "turn_end",
      iceStrengthMaxCap: maxStrength,
    };
    legalAction.payload = { ...(legalAction.payload ?? {}), ...payload };
    return { publicPayload: payload };
  }

  function revalidateLastRezzedBlackIce(
    state: GameState,
  ): NonNullable<
    NonNullable<GameState["runnerTurnFlags"]>["lastRezzedBlackIceThisTurn"]
  > {
    const target = state.runnerTurnFlags?.lastRezzedBlackIceThisTurn;
    if (!target?.cardId)
      throw new Error("In diesem Zug wurde kein Black ICE gerezzt.");
    const instance = state.cardInstances[target.cardId];
    const definition = instance
      ? definitionFor(state, target.cardId)
      : undefined;
    if (
      !instance ||
      !definition ||
      instance.controller !== "corp" ||
      instance.zone.side !== "corp" ||
      instance.zone.zone !== "serverIce" ||
      instance.zone.serverId !== target.serverId ||
      instance.rezzed !== true ||
      definition.id !== target.definitionId ||
      definition.type !== "ice" ||
      !runtimePorts.cardHasSubtype(definition, "black_ice")
    )
      throw new Error("Das zuletzt gerezzte Black ICE ist nicht mehr legal.");
    return target;
  }

  function startCorpChoiceDerezLastRezzedBlackIceOrBadPublicityChoice(
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
  ): { publicPayload: Record<string, string | number | boolean> } {
    const sourceDefinition = definitionFor(state, sourceCardId);
    const target = revalidateLastRezzedBlackIce(state);
    if (state.pendingChoice)
      throw new Error("Es ist bereits eine Choice offen.");
    state.pendingChoice = {
      choiceId: `derez_last_rezzed_black_ice_or_bad_publicity_${state.stateVersion + 1}`,
      side: "corp",
      source: bindChoiceSource(
        "card_implementation.derez_last_rezzed_black_ice_or_bad_publicity",
        {
          sourceCardId,
          sourceDefinitionId: sourceDefinition.id,
          targetCardId: target.cardId,
          targetDefinitionId: target.definitionId,
          targetServerId: target.serverId,
          stateVersion: state.stateVersion + 1,
        },
      ),
      prompt: "Black ICE derezzen oder Bad Publicity erhalten",
      presentationKey: "black_ice_or_bad_publicity",
      kind: "select_option",
      options: [
        {
          id: "derez",
          label: `${definitionFor(state, target.cardId).title} derezzen`,
          publicLabel: "Black ICE derezzen",
          value: "derez",
          metadata: {
            cardTitle: definitionFor(state, target.cardId).title,
            targetCardInstanceId: target.cardId,
          },
        },
        {
          id: "bad_publicity",
          label: "2 Bad Publicity erhalten",
          publicLabel: "2 Bad Publicity erhalten",
          value: "bad_publicity",
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "public",
    };
    state.activeSide = "corp";
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      derezOrBadPublicityChoiceOpened: true,
      sourceDefinitionId: sourceDefinition.id,
      targetCardDefinitionId: target.definitionId,
      targetServerId: target.serverId,
    };
    return { publicPayload: legalAction.payload };
  }

  function resolveSenatorialFieldTripChoice(
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ): void {
    const choice = state.pendingChoice;
    if (
      !isChoiceSourceOf(
        choice?.source,
        "card_implementation.derez_last_rezzed_black_ice_or_bad_publicity",
      )
    )
      throw new Error("Es ist keine Black-ICE-Choice offen.");
    const bindings = readCompleteChoiceBindings(
      choice.source,
      "card_implementation.derez_last_rezzed_black_ice_or_bad_publicity",
    );
    if (!bindings) throw new Error("Die Choice passt nicht mehr zur Quelle.");
    const {
      sourceCardId,
      sourceDefinitionId,
      targetCardId,
      targetDefinitionId,
      targetServerId,
    } = bindings;
    if (!isPlayedRunnerPrepSource(state, sourceCardId as CardInstanceId))
      throw new Error("Die Quelle liegt nicht mehr im Heap.");
    if (
      definitionFor(state, sourceCardId as CardInstanceId).id !==
      sourceDefinitionId
    )
      throw new Error("Die Choice passt nicht mehr zur Quelle.");
    const target = revalidateLastRezzedBlackIce(state);
    if (
      target.cardId !== targetCardId ||
      target.definitionId !== targetDefinitionId ||
      target.serverId !== targetServerId
    )
      throw new Error("Das Black-ICE-Ziel ist veraltet.");
    const selected = selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
    delete state.pendingChoice;
    if (selected === "derez") {
      state.cardInstances[target.cardId] = {
        ...runtimePorts.withoutVariableIceState(
          mustInstance(state.cardInstances, target.cardId),
        ),
        faceup: false,
        rezzed: false,
      };
      legalAction.payload = {
        ...(legalAction.payload ?? {}),
        derezOrBadPublicityDecision: "derez",
        sourceDefinitionId,
        targetCardDefinitionId: target.definitionId,
        derezzedCardDefinitionId: target.definitionId,
      };
      return;
    }
    if (selected !== "bad_publicity")
      throw new Error("Die Black-ICE-Choice-Auswahl ist ungueltig.");
    const result = executeCardImplementationEffects(
      state,
      {
        sourceCardId: sourceCardId as CardInstanceId,
        sourceDefinitionId: sourceDefinitionId as CardDefinitionId,
        sourceTitle: definitionFor(state, sourceCardId as CardInstanceId).title,
        controller: "runner",
      },
      [{ kind: "add_bad_publicity", amount: 2, visibility: "public" }],
    );
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      derezOrBadPublicityDecision: "bad_publicity",
      sourceDefinitionId,
      targetCardDefinitionId: target.definitionId,
      ...result.publicPayload,
    };
    runtimePorts.appendResolvedEffectsToPayload(
      legalAction,
      result.resolvedEffects,
    );
  }

  function gameCardImplementationRuntimeDepsHost(): GameCardImplementationRuntimeDepsHost {
    return {
      cards: {
        definitionFor,
        mustInstance,
        rezzedCorpRootCardIds: runtimePorts.rezzedCorpRootCardIds,
        runnerInstalledCardIds,
      },
      credits: {
        spendClick,
        spendCredits: (state, side, amount) =>
          side === "corp"
            ? spendCorpGeneralCredits(state, amount)
            : spendCredits(state, side, amount),
        syncPendingChoiceAfterRunnerCostPenaltySupport,
        gainCredits: gainCreditsForCardImplementation,
      },
      actions: {
        createAction: action,
        appendResolvedEffectsToPayload:
          runtimePorts.appendResolvedEffectsToPayload,
        grantSourceBoundActions,
      },
      run: {
        effectiveIceRunSubroutines,
        startRun: (
          state,
          serverId,
          accessCount,
          options,
          pendingSuccessBonusCredits,
          legalAction,
        ) =>
          runtimePorts.startRun(
            state,
            serverId,
            pendingSuccessBonusCredits,
            accessCount,
            options,
            legalAction,
          ),
        finishRun: (state, legalAction, successful) =>
          finishRun(state, successful, legalAction),
      },
      hiddenZone: {
        runtimeDepsHost: hiddenZoneRuntimeDepsHost(),
        startCorpDiscardHqWithRetainPayment: (
          state,
          legalAction,
          sourceCardId,
          retainCostPerCard,
        ) =>
          startCorpDiscardHqWithRetainPaymentChoice(
            runtimePorts.hiddenZoneNonSearchChoiceHandlerHost(
              state,
              legalAction,
            ),
            { sourceCardId, retainCostPerCard },
          ),
      },
      install: {
        runtimeDepsHost: installRezRuntimeDepsHost(),
      },
      trace: traceRuntimeDepsHost(),
      counters: counterLifecycleRuntimeDepsHost(),
      callbacks: {
        effectAdapters: cardImplementationEffectAdapters,
        shuffleSourceIntoCorpRd: (state, sourceCardId, sourceDefinitionId) =>
          runtimePorts.shuffleCorpCardIntoRd(
            state,
            sourceCardId,
            sourceDefinitionId,
            "lifecycle",
          ),
        trashCorpInstalledCardsInSourceServer:
          runtimePorts.trashCorpInstalledCardsInScoredSourceServer,
        resolveInstalledCostCleanup: (state, action, optionId) =>
          runtimePorts.resolveFortCapacityCleanupChoice(state, action, {
            matchId: state.matchId,
            side: "corp",
            actionId: action.actionId,
            clientKnownStateVersion: state.stateVersion,
            selectedChoices: {
              choiceId: state.pendingChoice!.choiceId,
              selectedOptionIds: [optionId],
            },
          }),
        trashCorpInstalledCardToArchives: (
          state,
          legalAction,
          targetCardId,
        ) => {
          runtimePorts.trashCorpInstalledCardToArchives(
            state,
            targetCardId,
            legalAction,
          );
          return { publicPayload: {} };
        },
        awardRunnerEventAgendaPoint: runtimePorts.awardRunnerEventAgendaPoint,
        scoreSourceAsAgenda: scoreInstalledRunnerProgramAsAgenda,
        installedAdvanceableCorpCardTargetCount: (state) =>
          runtimePorts.advanceableInstalledCardTargets(state).length,
        moveAdvancementCounterOptionCount: (
          state,
          sourceCardId,
          source,
          maxAmount,
          minimumAmount,
        ) =>
          runtimePorts.moveAdvancementOptions(
            state,
            sourceCardId,
            source,
            maxAmount,
            minimumAmount,
          ).length,
        discardRandomCorpHqCards: (state, sourceDefinitionId, count) =>
          runtimePorts.discardRandomCorpHqCards(state, count, [
            51,
            sourceDefinitionId,
          ]),
        startDistributeAdvancementCounters:
          runtimePorts.startCardImplementationAdvancementDistributionChoice,
        startMoveAdvancementCounters:
          runtimePorts.startCardImplementationMoveAdvancementChoice,
        revealHiddenRunnerResource: (state, sourceCardId) =>
          hiddenRunnerResourceRevealPayload(state, sourceCardId),
        addCurrentRunAccessCount: runtimePorts.addCurrentRunAccessCount,
        passCurrentEncounteredIce: runtimePorts.passCurrentEncounteredIce,
        rezInstalledIceWithLifecycleCounters,
        startCorpArchivesIceHostRez: (state, sourceId, legalAction) => {
          startCorpArchivesIceHostRez(state, sourceId, legalAction, false);
        },
        startCorpIceRedistribution,
        rezInstalledIceWithCreditReduction,
        replaceFortCardsFromHq,
        doubleChosenIceStrengthUntilEndOfTurn,
        trashTopCorpRdCards,
        rezCostForCard,
        startCorpChoiceDerezLastRezzedBlackIceOrBadPublicityChoice,
        startPaidSourceReturnToGripChoice:
          runtimePorts.startPaidSourceReturnToGripChoice,
        addRunnerTagsWithPrevention,
        addCorpPurgeableRunnerVirusCounter: (
          state,
          _legalAction,
          counterType,
          amount,
          sourceDefinitionId,
        ) => {
          let added = 0;
          let prevented = 0;
          let creditsPaid = 0;
          let preventionChargesSpent = 0;
          for (let index = 0; index < amount; index += 1) {
            const prevention =
              runtimePorts.preventOneVirusCounterWithCounterPrevention(state, {
                kind: "corp_pool",
                counterType,
              });
            if (prevention.deferred) continue;
            if (prevention.prevented) {
              prevented += 1;
              creditsPaid += prevention.creditsPaid;
              preventionChargesSpent += prevention.preventionChargesSpent;
            } else {
              added += addPurgeableRunnerVirusCounter(
                state,
                { kind: "corp" },
                counterType,
                1,
              );
            }
          }
          const countersAfter = purgeableRunnerVirusCounterAmount(
            state.purgeableRunnerVirusCounters?.corp,
            counterType,
          );
          return {
            amount: added,
            counterType,
            countersAfter,
            publicPayload: {
              counterType,
              addedCounterAmount: added,
              remainingCounters: countersAfter,
              sourceDefinitionId,
              ...(prevented > 0
                ? {
                    virusCounterAvoided: prevented,
                    counterPreventionCreditsPaid: creditsPaid,
                    runnerVirusCounterPreventionChargesSpent:
                      preventionChargesSpent,
                    corpCreditsAfter: state.corp.credits,
                  }
                : {}),
            },
          };
        },
      },
    };
  }

  const cardImplementationRuntimeDeps = createGameCardImplementationRuntimeDeps(
    gameCardImplementationRuntimeDepsHost(),
  );
  return {
    cardImplementationEffectAdapters,
    hiddenZoneRuntimeDepsHost,
    traceRuntimeDepsHost,
    installRezRuntimeDepsHost,
    counterLifecycleRuntimeDepsHost,
    gameCardImplementationRuntimeDepsHost,
    cardImplementationRuntimeDeps,
    resolveFortHqReplacementChoice,
    resolveSenatorialFieldTripChoice,
  };
}
