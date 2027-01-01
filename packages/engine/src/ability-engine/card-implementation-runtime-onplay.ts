import type { ChronicleOutputContext } from "../mechanics/chronicle-output-context";

import { CHRONICLE_START_SLOTS, type ChronicleFlowCursor } from "@netgrid/shared";
import { createChronicleFlowCursor, reportFreeMaintenance } from "../mechanics/chronicle-flow-cursor";
import { suspendDamageCaller } from "../mechanics/suspend-damage-caller";
import { startMatchedHandDiscard } from "./matched-hand-discard-window";
import { HAND_DISCARD_SOURCE, startCardEffectDiscard } from "./hand-discard";
import type {
  CardDefinition,
  CardCreditGainContinuation,
  CardInstanceId,
  CorpDrawContinuation,
  GameState,
  LegalAction,
  LegalActionPayload,
  ServerId,
} from "@netgrid/shared";
import { executeCardImplementationEffects } from "./effect-interpreter";
import type { CardImplementationRuntimeDependencies } from "./card-implementation-runtime-dependency-types";
import { assertOnPlayCardImplementationAbilityCanResolve } from "./card-implementation-runtime-legality";
import { onPlayTurnLimitReached } from "./on-play-turn-limit";
import { selectedOnPlayBinding } from "./on-play-ability-selection";
import {
  printedCostOnPlayImplementation,
  cardImplementationConditionMet,
} from "./card-implementation-runtime-shared";
import { onPlayAbilityBindingForDefinition } from "./card-capability-binding";
import { selectedTagRemovalAmount } from "./card-implementation-tag-selection";
import { bindCardEffectDrawContinuation } from "./card-effect-draw-continuation";
import { payOnPlayDamageCost } from "./on-play-damage-cost";
import { queueRunnerHardwareInstallBundle } from "../mechanics/runner-hardware-install-bundle";

/**
 * Resolves a printed-cost on-play CardImplementation ability after the host has
 * accepted the play action. The runtime executes only declarative effects; play
 * legality, card movement, and printed cost payment stay in the host.
 */
export function executeOnPlayCardImplementationAbility(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
  definition: CardDefinition,
  cardId: CardInstanceId,
  continuation?: {
    startEffectIndex: number;
    creditGainOrdinal: number;
    skipLegalityCheck: true;
    originalActionPayload?: LegalActionPayload;
    selectedTagAmount?: number;
    freeMaintenanceChronicle?: ChronicleFlowCursor;
  },
  output?: ChronicleOutputContext,
): void {
  const binding = selectedOnPlayBinding(definition, legalAction);
  const ability = binding?.ability;
  if (!ability || !binding)
    throw new Error(
      `Kein On-Play-Implementation-Resolver fuer ${definition.id}.`,
    );
  if (!continuation) {
    if (onPlayTurnLimitReached(state, definition.id, ability))
      throw Error("on_play_turn_limit_reached");
    assertOnPlayCardImplementationAbilityCanResolve(deps, state, ability);
    const paidDamage = payOnPlayDamageCost(
      deps,
      state,
      legalAction,
      definition,
      cardId,
      ability,
      binding.capabilityKey,
    );
    if (state.winner) {
      // The offer described an intended run; no run effect happened after flatline.
      if (legalAction.payload) delete legalAction.payload.runnerEventRun;
      return;
    }
    if (paidDamage && state.pendingFirstDamageRewards) {
      suspendDamageCaller(state, {
        kind: "on_play_damage",
        step: "continue_effects",
        damageId: state.pendingFirstDamageRewards.damageId,
        sourceCardId: cardId,
        sourceDefinitionId: definition.id,
        originAction: structuredClone(legalAction),
        damageEffectIndex: -1,
        nextEffectIndex: 0,
        creditGainOrdinal: 0,
      });
      if (legalAction.payload) delete legalAction.payload.runnerEventRun;
      return;
    }
  }
  let effectSuspended = false;
  let runnerDrawSuspended = false;
  let damageSuspended = false;
  let damageResolved = false;
  const effectPayload =
    continuation?.originalActionPayload ?? legalAction.payload;
  let runnerTagsBeforeSuspendedEffect = state.runner.tags;
  const startEffectIndex = continuation?.startEffectIndex ?? 0;
  const originAction = structuredClone(legalAction);
  const deferredTagIndex = ability.effects.findIndex(
    (effect, index) =>
      index > 0 &&
      index >= startEffectIndex &&
      effect.kind === "remove_tags" &&
      effect.mode === "up_to_amount" &&
      continuation?.selectedTagAmount === undefined,
  );
  const deferredOptionalIndex = ability.effects.findIndex(
    (effect, index) =>
      index >= startEffectIndex &&
      (effect.kind === "optional_free_maintenance" ||
        effect.kind === "optional_reveal_grip_hardware_for_reward"),
  );
  if (deferredOptionalIndex >= 0 &&
      (deferredOptionalIndex < 1 ||
        deferredOptionalIndex !== ability.effects.length - 1 ||
        legalAction.side !== "runner"))
    throw Error("on_play_optional_choice_requires_terminal_runner_effect");
  const freeMaintenanceChronicle = ability.effects[deferredOptionalIndex]?.kind === "optional_free_maintenance"
    ? continuation?.freeMaintenanceChronicle ?? (continuation ? undefined : createChronicleFlowCursor(state, CHRONICLE_START_SLOTS.freeMaintenance))
    : undefined;
  if (ability.effects[deferredOptionalIndex]?.kind === "optional_free_maintenance" && !freeMaintenanceChronicle)
    throw Error("free_maintenance_chronicle_missing");
  const endEffectIndex = Math.min(
    deferredTagIndex < 0 ? ability.effects.length : deferredTagIndex,
    deferredOptionalIndex < 0 ? ability.effects.length : deferredOptionalIndex,
  );
  const suspendRunner = (
    nextEffectIndex: number,
    creditGainOrdinal: number,
    stage: NonNullable<GameState["pendingRunnerOnPlay"]>["stage"],
  ) => {
    if (
      state.pendingRunnerOnPlay ||
      state.turnSerial === undefined ||
      originAction.type !== "play_event" ||
      originAction.side !== "runner"
    )
      throw Error("runner_on_play_continuation_window_invalid");
    state.pendingRunnerOnPlay = {
      sourceCardId: cardId,
      sourceDefinitionId: definition.id,
      originAction,
      turnSerial: state.turnSerial,
      nextEffectIndex,
      creditGainOrdinal,
      stage,
      ...(freeMaintenanceChronicle && { freeMaintenanceChronicle }),
    };
  };
  let publicitySuspended = false;
  const result = executeCardImplementationEffects(
    state,
    {
      sourceCardId: cardId,
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      sourceCapabilityKey: binding.capabilityKey,
      controller: deps.mustInstance(state.cardInstances, cardId).controller,
      effectIndexOffset: startEffectIndex,
      creditGainOrdinalOffset: continuation?.creditGainOrdinal ?? 0,
      gainCredits: (side, amount, gainOrdinal, kind) =>
        deps.gainCredits(state, {
          side,
          amount,
          sourceCardId: cardId,
          sourceDefinitionId: definition.id,
          gainOrdinal,
          kind,
          reason: "card_resolver",
        }),
      grantSourceBoundActions: (side, amount) =>
        deps.grantSourceBoundActions(state, {
          side,
          sourceCardInstanceId: cardId,
          sourceDefinitionId: definition.id,
          amount,
        }),
      addRunnerTagsWithPrevention: (amount) => {
        runnerTagsBeforeSuspendedEffect = state.runner.tags;
        effectSuspended = deps.addRunnerTagsWithPrevention(
          state,
          legalAction,
          amount,
          definition.id,
        );
        return effectSuspended;
      },
      suspendForBadPublicity: () => {
        publicitySuspended = true;
      },
      isEffectSuspended: () =>
        publicitySuspended ||
        damageSuspended ||
        effectSuspended ||
        runnerDrawSuspended ||
        state.pendingChoice?.source === HAND_DISCARD_SOURCE ||
        Boolean(state.pendingCorpDraw) ||
        Boolean(state.pendingCorpCreditGainReplacement),
      startMatchedHandDiscard: (maximum) =>
        startMatchedHandDiscard(state, legalAction, cardId, maximum),
      startNegotiatedExchange: (effect) => {
        if (!deps.startNegotiatedExchange)
          throw Error("negotiated_exchange_owner_missing");
        deps.startNegotiatedExchange(state, legalAction, cardId, effect);
      },
      discardFromGrip: (amount) =>
        startCardEffectDiscard(state, legalAction, cardId, amount),
      drawCards: (side, amount, deckEnd) => {
        const drawn = deps.drawCards(state, side, amount, deckEnd);
        if (
          side === "runner" &&
          (state.runnerDrawSequence ||
            state.pendingChoice ||
            state.eventModificationWindow)
        )
          runnerDrawSuspended = true;
        return drawn;
      },
      damageRunner: (damageType, amount) => {
        const damage = deps.damageRunner(
          state,
          legalAction,
          definition.id,
          damageType,
          amount,
          deps.mustInstance(state.cardInstances, cardId).controller,
        );
        damageResolved = damage.resolved;
        damageSuspended =
          !damage.resolved || Boolean(state.pendingFirstDamageRewards);
        return damage;
      },
      unpreventableDamageRunner: (damageType, amount) =>
        deps.unpreventableDamageRunner(
          state,
          legalAction,
          definition.id,
          damageType,
          amount,
        ),
      startTrace: (sourceCardId, traceLimit, successEffect, initiation) => {
        if (
          initiation?.condition &&
          !cardImplementationConditionMet(
            deps,
            state,
            initiation.condition,
            sourceCardId,
          )
        )
          return {};
        return {
          publicPayload: deps.startTrace(
            state,
            legalAction,
            sourceCardId,
            definition.id,
            traceLimit,
            successEffect,
            initiation,
          ),
        };
      },
      startRun: (serverId, options) =>
        deps.startRun(state, legalAction, serverId, options),
      chosenRunServerId: () =>
        String(effectPayload?.serverId ?? "") as Exclude<
          ServerId,
          "new_remote"
        >,
      startPrivateLook: (zone, count, insteadOfAccess) =>
        deps.startPrivateLook(
          state,
          legalAction,
          cardId,
          definition.id,
          zone,
          count,
          insteadOfAccess,
        ),
      exposeInstalledCard: (scope) => {
        const targetId = String(
          effectPayload?.cardImplementationExposeTargetId ?? "",
        );
        return targetId
          ? deps.exposeInstalledCorpCard(
              state,
              legalAction,
              cardId,
              definition.id,
              targetId,
              scope,
            )
          : deps.startExposeInstalledCorpCardsChoice(
              state,
              legalAction,
              cardId,
              definition.id,
              1,
              1,
              scope,
            );
      },
      startExposeInstalledCards: (min, max, scope) =>
        deps.startExposeInstalledCorpCardsChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          min,
          max,
          scope,
        ),
      exposeOutermostIceEachFort: () =>
        deps.exposeOutermostIceEachDataFort(
          state,
          legalAction,
          cardId,
          definition.id,
        ),
      startSearchTrashToGrip: (filter) =>
        deps.startSearchTrashToGripChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          filter,
        ),
      startSearchStackToGrip: (
        filter,
        revealToCorp,
        shuffleAfterwards,
        optional,
        installFoundCard,
        ...count
      ) =>
        deps.startSearchStackToGripChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          filter,
          revealToCorp,
          shuffleAfterwards,
          optional,
          installFoundCard,
          ...count,
        ),
      moveTopTrashToGrip: () =>
        deps.moveTopTrashToGrip(state, legalAction, cardId, definition.id),
      startSearchStackInstall: (filter, installCost, shuffleAfterwards) =>
        deps.startSearchStackInstallChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          filter,
          installCost,
          shuffleAfterwards,
        ),
      startChooseStackOrTrashProgramInstall: (
        installCost,
        shuffleStackAfterwards,
        returnInstalledCardToGripAtEndOfTurn,
      ) =>
        deps.startStackOrTrashProgramInstallChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          installCost,
          shuffleStackAfterwards,
          returnInstalledCardToGripAtEndOfTurn,
        ),
      startLookTopStackShowToCorpThenInstallMatching: (
        count,
        allowedTypes,
        installCost,
        trashSourceIfInstalled,
        shuffleAfterwards,
      ) =>
        deps.startLookTopStackShowToCorpThenInstallMatchingChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          count,
          allowedTypes,
          installCost,
          trashSourceIfInstalled,
          shuffleAfterwards,
          output,
        ),
      startLookTopStackTakeMatching: (
        count,
        allowedTypes,
        costPerTaken,
        revealTakenToCorp,
        shuffleRemainder,
        maxTaken,
        effectIndex,
      ) =>
        deps.startLookTopStackTakeMatchingChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          count,
          allowedTypes,
          costPerTaken,
          revealTakenToCorp,
          shuffleRemainder,
          maxTaken,
          { kind: "on_play", sourceAbilityId: binding.sourceAbilityId, effectIndex },
          output,
        ),
      startLookTopStackTakeOneArrangeRest: (count) =>
        deps.startLookTopStackTakeOneArrangeRestChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          count,
        ),
      startTrashOwnInstalledCardsForCredits: (min, max, gainPerTrashed) =>
        deps.startTrashOwnInstalledCardsForCreditsChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          min,
          max,
          gainPerTrashed,
        ),
      startTrashCardsFromGripForCredits: (max, gainPerTrashed) =>
        deps.startTrashCardsFromGripForCreditsChoice(
          state,
          legalAction,
          cardId,
          definition.id,
          max,
          gainPerTrashed,
        ),
      shuffleGripTrashAndStackThenDraw: (drawCount, removePlayedCardFromGame) =>
        deps.shuffleGripTrashAndStackThenDraw(
          state,
          legalAction,
          cardId,
          definition.id,
          drawCount,
          removePlayedCardFromGame,
        ),
      startPayRezCostToTrashRezzedIceChoice: () =>
        deps.startPayRezCostToTrashRezzedIceChoice(state, legalAction, cardId),
      startTrashUnrezzedIceChoice: () =>
        deps.startTrashUnrezzedIceChoice(state, legalAction, cardId),
      startRunnerTemporaryConnectionChoice: () =>
        deps.startRunnerTemporaryConnectionChoice(
          state,
          legalAction,
          cardId,
          definition.id,
        ),
      startRunnerUninstallForStackInstall: () =>
        deps.startRunnerUninstallForStackInstall(
          state,
          legalAction,
          cardId,
          definition.id,
        ),
      startBadPublicityTrade: (mode) =>
        deps.startBadPublicityTrade(
          state,
          legalAction,
          cardId,
          definition.id,
          mode,
        ),
      startCorpChoiceRezOrTrashIceChoice: () =>
        deps.startCorpChoiceRezOrTrashIceChoice(state, legalAction, cardId),
      startCorpChoiceDerezLastRezzedBlackIceOrBadPublicityChoice: () =>
        deps.startCorpChoiceDerezLastRezzedBlackIceOrBadPublicityChoice(
          state,
          legalAction,
          cardId,
        ),
      startDerezRezzedBlackIceChoice: () =>
        deps.startDerezRezzedBlackIceChoice(state, legalAction, cardId),
      startCorpDiscardHqWithRetainPayment: (retainCostPerCard) =>
        deps.startCorpDiscardHqWithRetainPayment(
          state,
          legalAction,
          cardId,
          retainCostPerCard,
        ),
      startRunnerHardwareInstallBundle: (limit, singleInstallDiscount) =>
        queueRunnerHardwareInstallBundle(
          state,
          legalAction,
          cardId,
          limit,
          singleInstallDiscount,
        ),
      startRunnerProgramInstallActionBundle: (actionCount, temporaryCredit) =>
        deps.startRunnerProgramInstallActionBundle(
          state,
          legalAction,
          actionCount,
          temporaryCredit,
        ),
      addCounterToAllInstalledRunnerIcebreakers: (counterType, amount) =>
        deps.addCounterToAllInstalledRunnerIcebreakers(
          state,
          counterType,
          amount,
        ),
      gainRunnerEventAgendaPoint: (amount) =>
        deps.gainRunnerEventAgendaPoint(
          state,
          legalAction,
          definition.id,
          amount,
        ),
      runnerLiberatedAgendaSubtypeThisTurn: (subtype) =>
        deps.runnerLiberatedAgendaSubtypeThisTurn(state, subtype),
      corpRandomDiscardFromHq: (count) =>
        deps.corpRandomDiscardFromHq(state, definition.id, count),
      addHostedCredits: (sourceCardId, amount) =>
        deps.addHostedCredits(state, sourceCardId, amount),
      removeRunnerTags: (mode, amount) =>
        mode === "up_to_amount"
          ? deps.removeRunnerTags(
              state,
              "amount",
              continuation?.selectedTagAmount ??
                selectedTagRemovalAmount(state, effectPayload, amount),
            )
          : deps.removeRunnerTags(state, mode, amount),
      avoidNextTag: (amount, source) => deps.avoidNextTag(state, amount, source),
      returnSourceToGripIfPaid: (sourceCardId, amount) =>
        deps.returnSourceToGripIfPaid(state, legalAction, sourceCardId, amount),
      takeHostedCredits: (sourceCardId, side, amount) =>
        deps.takeHostedCredits(state, sourceCardId, side, amount),
      trashSourceWhenEmpty: (sourceCardId) =>
        deps.trashSourceWhenEmpty(state, sourceCardId),
      trashSource: (sourceCardId) =>
        deps.trashSource(state, sourceCardId, legalAction),
      startDistributeAdvancementCounters: (effect) =>
        deps.startDistributeAdvancementCounters(
          state,
          legalAction,
          cardId,
          definition.id,
          effect,
          binding.sourceAbilityId,
          ability.effects.indexOf(effect),
        ),
      startMoveAdvancementCounters: (source, maxAmount, minimumAmount) =>
        deps.startMoveAdvancementCounters(
          state,
          legalAction,
          cardId,
          definition.id,
          source,
          maxAmount,
          minimumAmount,
        ),
      rezInstalledIceWithLifecycleCounters: (input) =>
        deps.rezInstalledIceWithLifecycleCounters(
          state,
          legalAction,
          cardId,
          definition.id,
          input,
        ),
      ...(deps.startCorpIceRedistribution ? {
        startCorpIceRedistribution: () => deps.startCorpIceRedistribution!(state, cardId),
      } : {}),
      rezInstalledIceWithCreditReduction: (reduction) =>
        deps.rezInstalledIceWithCreditReduction(
          state,
          legalAction,
          cardId,
          reduction,
        ),
      replaceFortCardsFromHq: () =>
        deps.replaceFortCardsFromHq(state, legalAction, cardId, definition.id),
    },
    ability.effects.slice(startEffectIndex, endEffectIndex),
  );
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...result.publicPayload,
  };
  const effectOffset = legalAction.resolvedEffects?.length ?? 0;
  deps.appendResolvedEffectsToPayload(legalAction, result.resolvedEffects);
  if (freeMaintenanceChronicle) {
    const effectIds = result.resolvedEffects.flatMap((effect, index) =>
      effect.visibility === "public" && effect.side === "runner" &&
      (effect.kind === "gain_credits" || effect.kind === "draw_cards")
        ? [effectOffset + index] : []);
    if (!continuation || effectIds.length)
      reportFreeMaintenance(state, legalAction, freeMaintenanceChronicle, definition.id, "pending", effectIds);
  }
  if (state.pendingChoice?.source === HAND_DISCARD_SOURCE) {
    if (result.suspendedAtEffectIndex === undefined)
      throw Error("hand_discard_continuation_not_suspended");
    state.pendingCardEffectDiscardContinuation = {
      kind: "card_effect_on_play",
      sourceCardId: cardId,
      sourceDefinitionId: definition.id,
      sourceAbilityId: binding.sourceAbilityId,
      discardEffectIndex: result.suspendedAtEffectIndex,
      nextEffectIndex: result.suspendedAtEffectIndex + 1,
      creditGainOrdinal: result.creditGainOrdinal,
      originalActionPayload: structuredClone(effectPayload ?? {}),
    };
  }
  if (result.suspendedAtEffectIndex === undefined && deferredTagIndex >= 0)
    suspendRunner(deferredTagIndex, result.creditGainOrdinal, "tag_choice");
  if (
    result.suspendedAtEffectIndex === undefined &&
    deferredOptionalIndex >= 0 &&
    endEffectIndex === deferredOptionalIndex &&
    !state.winner
  )
    suspendRunner(
      deferredOptionalIndex,
      result.creditGainOrdinal,
      ability.effects[deferredOptionalIndex]?.kind === "optional_free_maintenance"
        ? "free_maintenance_choice"
        : "hardware_reveal_choice",
    );
  if (result.suspendedAtEffectIndex !== undefined) {
    if (publicitySuspended) {
      // The offer projects the whole Prep. Neither the uncredited point nor
      // the pending damage is a result of this transition.
      for (const payload of [legalAction.payload, originAction.payload]) {
        if (!payload) continue;
        delete payload.badPublicityAdded;
        delete payload.damageType;
        delete payload.damageAmount;
        delete payload.preventableDamage;
        delete payload.unpreventableDamage;
      }
      const next = result.suspendedAtEffectIndex + 1;
      if (next < ability.effects.length)
        suspendRunner(next, result.creditGainOrdinal, "effects");
      return;
    }
    if (damageSuspended) {
      const damageId = damageResolved
        ? state.pendingFirstDamageRewards?.damageId
        : state.imminentEvent?.payload.damageId;
      if (typeof damageId !== "string" || !damageId)
        throw Error("on_play_damage_event_missing");
      suspendDamageCaller(state, {
        kind: "on_play_damage",
        step: damageResolved ? "continue_effects" : "finish_damage",
        damageId,
        sourceCardId: cardId,
        sourceDefinitionId: definition.id,
        originAction,
        damageEffectIndex: result.suspendedAtEffectIndex,
        nextEffectIndex: result.suspendedAtEffectIndex + 1,
        creditGainOrdinal: result.creditGainOrdinal,
      });
      return;
    }
    if (
      runnerDrawSuspended &&
      (deferredTagIndex >= 0 || deferredOptionalIndex >= 0) &&
      result.suspendedAtEffectIndex + 1 < ability.effects.length
    ) {
      suspendRunner(
        result.suspendedAtEffectIndex + 1,
        result.creditGainOrdinal,
        "effects",
      );
      return;
    }
    if (effectSuspended) {
      const parent = state.pendingFirstDamageRewards?.tagReturn;
      const continuation = {
        kind: "card_effect_on_play" as const,
        sourceCardId: cardId,
        sourceDefinitionId: definition.id,
        tagEffectIndex: result.suspendedAtEffectIndex,
        nextEffectIndex: result.suspendedAtEffectIndex + 1,
        creditGainOrdinal: result.creditGainOrdinal,
        runnerTagsBefore: runnerTagsBeforeSuspendedEffect,
        // Direct tag damage has already resolved the receipt before the
        // interpreter reports the suspended effect index.
        ...(parent || state.pendingTagDamageReactions
          ? {receivedTags: state.runner.tags - runnerTagsBeforeSuspendedEffect}
          : {}),
      };
      if (parent) {
        parent.callerKind = continuation.kind;
        parent.continuation = continuation;
      } else state.pendingAddTagContinuation = continuation;
      return;
    }
    if (
      (state.pendingCorpDraw || runnerDrawSuspended) &&
      result.suspendedAtEffectIndex + 1 < ability.effects.length
    )
      bindCardEffectDrawContinuation(
        state,
        {
          kind: "card_effect_on_play",
          sourceCardId: cardId,
          sourceDefinitionId: definition.id,
          drawEffectIndex: result.suspendedAtEffectIndex,
          nextEffectIndex: result.suspendedAtEffectIndex + 1,
          creditGainOrdinal: result.creditGainOrdinal,
          originalActionPayload: structuredClone(effectPayload ?? {}),
        },
        runnerDrawSuspended,
      );
    if (
      state.pendingCorpCreditGainReplacement &&
      result.suspendedAtEffectIndex + 1 < ability.effects.length
    )
      state.pendingCorpCreditGainReplacement.continuation = {
        kind: "card_effect_on_play",
        sourceCardId: cardId,
        sourceDefinitionId: definition.id,
        nextEffectIndex: result.suspendedAtEffectIndex + 1,
        creditGainOrdinal: result.creditGainOrdinal,
      };
  }
}

export function resumeOnPlayCardImplementationAfterCreditGain(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
  continuation: Extract<
    CardCreditGainContinuation,
    { kind: "card_effect_on_play" }
  >,
  output?: ChronicleOutputContext,
): void {
  if (state.pendingChoice || state.pendingCorpCreditGainReplacement)
    throw new Error("Der Credit-Gain ist noch nicht abgeschlossen.");
  const definition = deps.definitionFor(state, continuation.sourceCardId);
  if (definition.id !== continuation.sourceDefinitionId)
    throw new Error("Die On-Play-Credit-Quelle ist veraltet.");
  executeOnPlayCardImplementationAbility(
    deps,
    state,
    legalAction,
    definition,
    continuation.sourceCardId,
    {
      startEffectIndex: continuation.nextEffectIndex,
      creditGainOrdinal: continuation.creditGainOrdinal,
      skipLegalityCheck: true,
    },
    output,
  );
}

export function resumeOnPlayCardImplementationAfterDraw(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
  continuation: Extract<CorpDrawContinuation, { kind: "card_effect_on_play" }>,
  output?: ChronicleOutputContext,
): void {
  if (state.pendingChoice || state.pendingCorpDraw || state.runnerDrawSequence)
    throw new Error("Der Karten-Draw ist noch nicht abgeschlossen.");
  if (!continuation.originalActionPayload)
    throw Error("card_effect_draw_original_binding_missing");
  const definition = deps.definitionFor(state, continuation.sourceCardId);
  if (definition.id !== continuation.sourceDefinitionId)
    throw new Error("Die On-Play-Draw-Quelle ist veraltet.");
  const ability = printedCostOnPlayImplementation(definition);
  const drawEffect = ability?.effects[continuation.drawEffectIndex];
  if (!ability || drawEffect?.kind !== "draw_cards")
    throw new Error("Die On-Play-Draw-Fortsetzung passt nicht zur Karte.");

  executeOnPlayCardImplementationAbility(
    deps,
    state,
    legalAction,
    definition,
    continuation.sourceCardId,
    {
      startEffectIndex: continuation.nextEffectIndex,
      creditGainOrdinal: continuation.creditGainOrdinal,
      skipLegalityCheck: true,
      originalActionPayload: continuation.originalActionPayload,
    },
    output,
  );
}

export function resumeOnPlayCardImplementationAfterTagPrevention(
  deps: CardImplementationRuntimeDependencies,
  state: GameState,
  legalAction: LegalAction,
  output?: ChronicleOutputContext,
): void {
  const continuation = state.pendingAddTagContinuation;
  if (!continuation || continuation.kind !== "card_effect_on_play")
    throw new Error("Es ist keine On-Play-Tag-Fortsetzung offen.");
  if (state.pendingChoice || state.eventModificationWindow)
    throw new Error("Das Add-Tag-Fenster ist noch nicht abgeschlossen.");
  const definition = deps.definitionFor(state, continuation.sourceCardId);
  if (definition.id !== continuation.sourceDefinitionId)
    throw new Error("Die On-Play-Tag-Quelle ist veraltet.");
  const ability = printedCostOnPlayImplementation(definition);
  const tagEffect = ability?.effects[continuation.tagEffectIndex];
  if (!ability || tagEffect?.kind !== "add_tags")
    throw new Error("Die On-Play-Tag-Fortsetzung passt nicht zur Karte.");

  delete state.pendingAddTagContinuation;
  const tagsAdded = continuation.receivedTags;
  if (tagsAdded === undefined) throw Error("on_play_tag_receipt_missing");
  deps.appendResolvedEffectsToPayload(legalAction, [
    {
      effectId: `${definition.id}.effect.${continuation.tagEffectIndex}.add_tags`,
      kind: "add_tags",
      visibility: tagEffect.visibility,
      side: "runner",
      amount: tagsAdded,
      reason: "card_resolver",
      runnerTagsAfter: state.runner.tags,
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
    },
  ]);
  executeOnPlayCardImplementationAbility(
    deps,
    state,
    legalAction,
    definition,
    continuation.sourceCardId,
    {
      startEffectIndex: continuation.nextEffectIndex,
      creditGainOrdinal: continuation.creditGainOrdinal,
      skipLegalityCheck: true,
    },
    output,
  );
}
