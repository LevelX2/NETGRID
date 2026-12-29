import { validateTrashedProgramReserve } from "../install/trashed-program-reserve";
import {
  reserveTradeBinding,
  RESERVE_TRADE_CHOICE,
} from "../install/reserve-trade-state";
import {
  ON_PLAY_TAG_CHOICE,
  ON_PLAY_FREE_MAINTENANCE_CHOICE,
  ON_PLAY_HARDWARE_REVEAL_CHOICE,
  runnerOnPlayBinding,
  runnerOnPlayTagMaximum,
} from "../../ability-engine/runner-onplay-continuation-state";
import { assertGripHardwareRevealChoice } from "../choices/on-play-hardware-reveal";
import { assertFreeMaintenanceChoice } from "../choices/on-play-free-maintenance";
import { assertAdvancementDistributionBinding } from "../choices/advancement-distribution-binding";
import {
  isDamageRandomSource,
  isEventWindowId,
  isRunnerPaymentWindowId,
  type GameState,
  isChoiceSourceOf,
  bindChoiceSource,
  readChoiceBindings,
} from "@netgrid/shared";
import { parseCanonicalCapabilityId } from "@netgrid/cards/engine";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import {
  runnerDrawInstallBinding,
  RUNNER_DRAW_INSTALL_SOURCE,
} from "../install/runner-draw-install-state";

export function validatePendingDrawAndPayment(
  errors: string[],
  state: GameState,
): void {
  for (const frame of state.tagAvoidanceDrawFrames ?? []) {
    const progress = frame.drawing;
    if (
      !progress ||
      !Number.isSafeInteger(progress.drawnCount) ||
      progress.drawnCount < 0 ||
      (progress.drawSequenceId !== undefined &&
        (!Number.isSafeInteger(progress.drawSequenceId) ||
          progress.drawSequenceId < 1))
    ) {
      errors.push(
        "Tag-avoidance draw progress requires exact nonnegative counts and a valid sequence binding.",
      );
      continue;
    }
    const sequence = state.runnerDrawSequence;
    if (
      sequence &&
      progress.drawSequenceId === sequence.sequenceId &&
      progress.drawnCount !== sequence.drawnCardIds.length
    )
      errors.push("Tag-avoidance draw progress must match its bound sequence.");
  }
  const cardDraw = state.pendingCardEffectDrawContinuation;
  if (cardDraw && state.pendingCardEffectDiscardContinuation)
    errors.push("card_effect_draw_discard_conflict");
  if (cardDraw) {
    const source = state.cardInstances[cardDraw.sourceCardId];
    if (
      !source ||
      source.definitionId !== cardDraw.sourceDefinitionId ||
      source.controller !== "runner" ||
      !["card_effect_on_play", "card_effect_activated"].includes(
        cardDraw.kind,
      ) ||
      !Number.isSafeInteger(cardDraw.drawEffectIndex) ||
      cardDraw.drawEffectIndex < 0 ||
      cardDraw.nextEffectIndex !== cardDraw.drawEffectIndex + 1 ||
      !Number.isSafeInteger(cardDraw.creditGainOrdinal) ||
      cardDraw.creditGainOrdinal < 0 ||
      !cardDraw.originalActionPayload ||
      typeof cardDraw.originalActionPayload !== "object" ||
      (!state.runnerDrawSequence &&
        !state.pendingChoice &&
        !state.eventModificationWindow &&
        !state.tagAvoidanceDrawFrames?.length)
    )
      errors.push(
        "Pending card-effect Runner draw requires its exact source, effect index and unresolved draw window.",
      );
    if (cardDraw.kind === "card_effect_activated") {
      try {
        if (
          parseCanonicalCapabilityId(cardDraw.sourceAbilityId)
            .cardDefinitionId !== cardDraw.sourceDefinitionId
        )
          errors.push(
            "Pending card-effect Runner draw capability belongs to another definition.",
          );
      } catch {
        errors.push("Pending card-effect Runner draw capability is invalid.");
      }
    }
  }
  if (state.pendingRunnerOnPlay) {
    try {
      const { pending } = runnerOnPlayBinding(state);
      if (pending.stage === "hardware_reveal_choice")
        assertGripHardwareRevealChoice(state);
      if (pending.stage === "free_maintenance_choice")
        assertFreeMaintenanceChoice(state);
      if (pending.stage === "tag_choice") {
        const maximum = runnerOnPlayTagMaximum(state);
        const choice = state.pendingChoice;
        if (
          pending.selectedTagAmount !== undefined ||
          choice?.source !== ON_PLAY_TAG_CHOICE ||
          choice.sourceCardInstanceId !== pending.sourceCardId ||
          choice.sourceCardDefinitionId !== pending.sourceDefinitionId ||
          choice.side !== "runner" ||
          choice.minSelections !== 1 ||
          choice.maxSelections !== 1 ||
          choice.options.length !== maximum + 1 ||
          choice.options.some(
            (o, i) =>
              o.value !== maximum - i || o.id !== `remove_${maximum - i}`,
          )
        )
          throw Error("runner_on_play_tag_options_invalid");
      }
    } catch (error) {
      errors.push(
        `Runner on-play continuation requires its paid source, current effect and exact choice: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  } else if (state.pendingChoice?.source === ON_PLAY_TAG_CHOICE ||
    state.pendingChoice?.source === ON_PLAY_FREE_MAINTENANCE_CHOICE ||
    state.pendingChoice?.source === ON_PLAY_HARDWARE_REVEAL_CHOICE) {
    errors.push("Runner on-play choice requires its on-play continuation.");
  }
  if (!validateTrashedProgramReserve(state))
    errors.push(
      "Trashed program reserve requires exact public source, target and turn bindings.",
    );
  const trade = state.pendingRunnerReserveTrade;
  if (trade) {
    try {
      reserveTradeBinding(state);
    } catch {
      errors.push(
        "Reserve trade requires its current source, target and turn binding.",
      );
    }
    if (
      trade.stage === "choosing" &&
      (state.pendingChoice?.source !== RESERVE_TRADE_CHOICE ||
        state.pendingChoice.sourceCardInstanceId !== trade.sourceCardId ||
        state.pendingChoice.minSelections !== 1 ||
        state.pendingChoice.maxSelections !== 1)
    )
      errors.push("Reserve trade requires its current mandatory choice.");
    if (
      trade.stage === "installing" &&
      (!trade.installAction ||
        !trade.normalInstallActionId ||
        trade.installAction.payload?.reserveTradeOriginActionId !==
          trade.originActionId)
    )
      errors.push("Reserve trade requires its bound installation.");
  } else if (state.pendingChoice?.source === RESERVE_TRADE_CHOICE) {
    errors.push("Reserve trade choice requires its continuation.");
  }
  const drawInstall = state.pendingRunnerDrawInstall;
  if (drawInstall) {
    try {
      runnerDrawInstallBinding(state);
    } catch {
      errors.push(
        "Optional grip installation requires its played source and current turn binding.",
      );
    }
    if (
      !drawInstall.originActionId ||
      !Number.isSafeInteger(drawInstall.drawnCount) ||
      drawInstall.drawnCount < 0 ||
      !["drawing", "choosing", "installing", "choosing_run"].includes(
        drawInstall.stage,
      )
    )
      errors.push(
        "Optional grip installation has an invalid stage or draw accumulator.",
      );
    if (
      drawInstall.stage === "choosing" &&
      (state.pendingChoice?.source !== RUNNER_DRAW_INSTALL_SOURCE ||
        state.pendingChoice.sourceCardInstanceId !== drawInstall.sourceCardId ||
        state.pendingChoice.minSelections !==
          (drawInstall.installThenRun ? 1 : 0) ||
        state.pendingChoice.maxSelections !== 1)
    )
      errors.push(
        "Optional grip installation requires its current private choice.",
      );
    if (
      drawInstall.stage === "choosing_run" &&
      (!drawInstall.installThenRun?.completed ||
        state.pendingChoice?.source !== "runner.install_then_central_run" ||
        state.pendingChoice.sourceCardInstanceId !== drawInstall.sourceCardId ||
        state.pendingChoice.minSelections !== 1 ||
        state.pendingChoice.maxSelections !== 1)
    )
      errors.push("Install-then-run requires the current destination choice.");
    if (
      (drawInstall.stage === "installing" ||
        drawInstall.stage === "choosing_run") &&
      (!drawInstall.installAction ||
        !drawInstall.normalInstallActionId ||
        drawInstall.installAction.side !== "runner" ||
        drawInstall.installAction.type !== "install_card" ||
        drawInstall.installAction.payload?.gripInstallOriginActionId !==
          drawInstall.originActionId)
    )
      errors.push(
        "Optional grip installation requires its bound ordinary install route.",
      );
  } else if (state.pendingChoice?.source === RUNNER_DRAW_INSTALL_SOURCE) {
    errors.push("Optional grip installation choice requires its continuation.");
  }
  const paymentWindow = state.runnerCostPenaltySupportWindow;
  if (
    paymentWindow &&
    (!isRunnerPaymentWindowId(paymentWindow.windowId) ||
      paymentWindow.windowId !== paymentWindow.createdAtStateVersion + 1)
  )
    errors.push("Runner payment window requires its opening state version.");
  const prepaid = paymentWindow?.prepaidRunContinuation;
  if (prepaid) {
    const source = state.cardInstances[prepaid.sourceCardInstanceId];
    if (
      !source ||
      source.definitionId !== prepaid.sourceDefinitionId ||
      source.controller !== "runner" ||
      source.maintenance !== true ||
      !isInstalledRunnerCard(state, source.instanceId) ||
      !Number.isSafeInteger(prepaid.paidActivationStateVersion) ||
      prepaid.paidActivationStateVersion !==
        paymentWindow.createdAtStateVersion ||
      prepaid.paidActivationStateVersion >= state.stateVersion ||
      state.activeSide !== "runner" ||
      state.run ||
      state.timingPoint !== "runner_action.main" ||
      paymentWindow.paymentContext !== "runner_run_start" ||
      paymentWindow.kind !== "cost" ||
      !state.corp.servers.some((s) => s.id === prepaid.targetServerId)
    )
      errors.push(
        "Prepaid run payment requires its installed, paid maintenance source and target.",
      );
    try {
      if (
        parseCanonicalCapabilityId(prepaid.sourceAbilityId).cardDefinitionId !==
        prepaid.sourceDefinitionId
      )
        errors.push(
          "Prepaid run continuation capability belongs to another definition.",
        );
    } catch {
      errors.push("Prepaid run continuation capability identity is invalid.");
    }
  }

  if (state.pendingCorpDraw) {
    const transaction = state.pendingCorpDraw;
    if (
      !Number.isSafeInteger(transaction.transactionId) ||
      transaction.transactionId < 1
    )
      errors.push("Pending Corp draw requires a transactionId.");
    if (
      !Number.isInteger(transaction.baseDrawCount) ||
      transaction.baseDrawCount <= 0
    )
      errors.push("Pending Corp draw baseDrawCount must be positive.");
    if (
      !Number.isInteger(transaction.replacementDrawCount) ||
      transaction.replacementDrawCount < 0
    )
      errors.push(
        "Pending Corp draw replacementDrawCount must be non-negative.",
      );
    if (
      transaction.baseDrawCount + transaction.replacementDrawCount !==
      transaction.drawnCardIds.length
    )
      errors.push("Pending Corp draw counts must match its drawn cards.");
    if (
      new Set(transaction.drawnCardIds).size !== transaction.drawnCardIds.length
    )
      errors.push("Pending Corp draw cards must be unique.");
    if (
      transaction.continuation?.kind === "effect_commands" &&
      transaction.continuation.remainingCommands.length === 0
    )
      errors.push(
        "Pending Corp draw effect-command continuation must not be empty.",
      );
    if (
      transaction.continuation?.kind === "card_effect_on_play" ||
      transaction.continuation?.kind === "card_effect_activated"
    ) {
      if (
        transaction.continuation.nextEffectIndex !==
          transaction.continuation.drawEffectIndex + 1 ||
        transaction.continuation.creditGainOrdinal < 0
      )
        errors.push("Pending Corp draw card-effect continuation is invalid.");
    }
    if (transaction.continuation?.kind === "card_effect_activated") {
      const continuation = transaction.continuation;
      try {
        const parsed = parseCanonicalCapabilityId(continuation.sourceAbilityId);
        if (parsed.cardDefinitionId !== continuation.sourceDefinitionId)
          errors.push(
            "Pending Corp draw activated continuation capability belongs to another definition.",
          );
      } catch {
        errors.push(
          "Pending Corp draw activated continuation capability identity is invalid.",
        );
      }
    }
    if (transaction.continuation?.kind === "corp_mandatory_draw") {
      const continuation = transaction.continuation;
      if (
        continuation.totalBaseDrawCount !== transaction.baseDrawCount ||
        continuation.totalBaseDrawCount !==
          continuation.mandatoryCardCount + continuation.additionalCardCount ||
        continuation.additionalCardCount !==
          continuation.mandatoryAgendaCardCount +
            continuation.optionalAgendaCardCount +
            continuation.skivvissCardCount ||
        (continuation.additionalSourceDefinitionIds.length === 0 &&
          continuation.additionalCardCount > 0)
      )
        errors.push("Pending Corp mandatory draw continuation is invalid.");
    }
    for (const cardId of transaction.drawnCardIds) {
      const instance = state.cardInstances[cardId];
      if (!(state.specialZones?.setAside ?? []).includes(cardId))
        errors.push(`Pending Corp draw card ${cardId} must be set aside.`);
      if (
        !instance ||
        instance.owner !== "corp" ||
        instance.controller !== "corp" ||
        instance.zone.side !== "special" ||
        instance.zone.zone !== "set_aside" ||
        instance.zone.visibility !== "side_private" ||
        instance.zone.visibilitySide !== "corp" ||
        instance.zone.returnZone?.side !== "corp" ||
        instance.zone.returnZone.zone !== "hq"
      )
        errors.push(
          `Pending Corp draw card ${cardId} must use the private Corp draw zone.`,
        );
    }
  }
}

export function validateChoiceContinuations(
  errors: string[],
  state: GameState,
): void {
  const install = state.pendingRevealedStackProgramInstall;
  if (install) {
    if (
      state.run?.runId !== install.runId ||
      state.cardInstances[install.sourceCardId]?.definitionId !==
        install.sourceDefinitionId ||
      install.choice.side !== "runner" ||
      !install.choice.options.some(
        (option) => option.value === install.selectedProgramId,
      ) ||
      !state.runner.stack.includes(install.selectedProgramId) ||
      !state.pendingChoice ||
      (install.trashResolved && typeof install.sourceTrashed !== "boolean") ||
      (!install.trashResolved && install.sourceTrashed !== undefined)
    )
      errors.push(
        "Revealed-stack installation requires its bound run, source, selected stack program and pending response.",
      );
  }
  if (state.pendingChoice) {
    if (
      isChoiceSourceOf(
        state.pendingChoice.source,
        "p3_34.distribute_advancement",
      ) ||
      state.pendingChoice.advancementDistribution
    ) {
      try {
        assertAdvancementDistributionBinding(state, state.pendingChoice);
      } catch (error) {
        errors.push(
          `Pending advancement receipt is invalid: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    if (
      state.pendingChoice.side !== "corp" &&
      state.pendingChoice.side !== "runner"
    )
      errors.push("PendingChoice has invalid side.");
    if (state.pendingChoice.stateVersion !== state.stateVersion)
      errors.push("PendingChoice stateVersion must match current GameState.");
    if (
      state.pendingChoice.minSelections < 0 ||
      state.pendingChoice.maxSelections < state.pendingChoice.minSelections
    )
      errors.push("PendingChoice has invalid selection bounds.");
    const optionIds = new Set(
      state.pendingChoice.options.map((option) => option.id),
    );
    if (optionIds.size !== state.pendingChoice.options.length)
      errors.push("PendingChoice option ids must be unique.");
  }
  if (state.hqInstallRezSequence) {
    const sequence = state.hqInstallRezSequence;
    if (!state.corp.scoreArea.includes(sequence.sourceAgendaId))
      errors.push(
        "Data Fort Reclamation sequence requires a scored source agenda.",
      );
    if (
      sequence.selectedCardIds.length === 0 ||
      sequence.selectedCardIds.length > 4 ||
      new Set(sequence.selectedCardIds).size !== sequence.selectedCardIds.length
    )
      errors.push("Data Fort Reclamation sequence has invalid selected cards.");
    if (
      !Number.isInteger(sequence.nextCardIndex) ||
      sequence.nextCardIndex < 1 ||
      sequence.nextCardIndex > sequence.selectedCardIds.length
    )
      errors.push("Data Fort Reclamation sequence has an invalid card index.");
    if (
      !Number.isInteger(sequence.temporaryCreditsProvided) ||
      sequence.temporaryCreditsProvided < 0 ||
      !Number.isInteger(sequence.temporaryCreditsRemaining) ||
      sequence.temporaryCreditsRemaining < 0 ||
      sequence.temporaryCreditsRemaining > sequence.temporaryCreditsProvided
    )
      errors.push(
        "Data Fort Reclamation sequence has invalid temporary credits.",
      );
    const server = state.corp.servers.find(
      (candidate) => candidate.id === sequence.serverId,
    );
    if (!server || server.kind !== "remote")
      errors.push("Data Fort Reclamation sequence requires its remote server.");
    const currentCardId = sequence.selectedCardIds[sequence.nextCardIndex - 1];
    const rezSource = readChoiceBindings(
      state.pendingChoice?.source,
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez",
    );
    const rezSubtype =
      state.pendingChoice?.source === "corp.rez_ice_subtype" &&
      state.pendingChoice.continuation?.family === "corp_rez_subtype" &&
      state.pendingChoice.continuation.after === "hq_install_rez" &&
      state.pendingChoice.sourceCardInstanceId === currentCardId &&
      server?.root.includes(currentCardId!) &&
      state.cardInstances[currentCardId!]?.rezzed === true &&
      state.cardInstances[currentCardId!]?.selectedSubtype === undefined;
    if (
      !rezSubtype &&
      (!rezSource ||
        rezSource.sourceCardId !== sequence.sourceAgendaId ||
        rezSource.serverId !== sequence.serverId ||
        rezSource.targetCardId !== currentCardId)
    )
      errors.push(
        "Data Fort Reclamation sequence requires its current rez choice.",
      );
  } else if (
    isChoiceSourceOf(
      state.pendingChoice?.source,
      "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez",
    )
  ) {
    errors.push(
      "Data Fort Reclamation rez choice requires its sequence state.",
    );
  }
  const tagRemoval = state.pendingRunTagReceiptRemoval;
  const tagRemovalChoice =
    state.pendingChoice?.source === "runner.post_tag_receipt_remove_one";
  if (
    tagRemoval
      ? tagRemoval.runId !== state.run?.runId ||
        tagRemoval.remaining.length === 0 ||
        new Set(tagRemoval.remaining).size !== tagRemoval.remaining.length ||
        tagRemoval.remaining.some((id) => !state.cardInstances[id]) ||
        (!tagRemovalChoice &&
          !state.pendingTagDamageReactions &&
          !state.pendingChoice) ||
        (tagRemovalChoice &&
          state.pendingChoice?.sourceCardInstanceId !== tagRemoval.remaining[0])
      : tagRemovalChoice
  )
    errors.push(
      "Run tag removal requires its bound actual receipt and source.",
    );
  const tagDamage = state.pendingTagDamageReactions;
  if (tagDamage) {
    const current = tagDamage.resolving;
    if (
      !current ||
      state.imminentEvent?.eventType !== "damage" ||
      state.imminentEvent.payload.damageId !== current.damageId ||
      state.imminentEvent.source.instanceId !== current.sourceCardId ||
      state.imminentEvent.source.definitionId !== current.sourceDefinitionId ||
      !state.pendingChoice ||
      state.runnerTagReceiptTurnSerial !== state.turnSerial ||
      [current, ...tagDamage.remaining].some(
        (reaction) =>
          reaction.damageType !== "net" ||
          !Number.isSafeInteger(reaction.amount) ||
          reaction.amount <= 0 ||
          state.cardInstances[reaction.sourceCardId]?.definitionId !==
            reaction.sourceDefinitionId,
      )
    )
      errors.push(
        "Tag damage reactions require their bound damage window and receipt.",
      );
  }
  const onPlayDamage = state.executionStack?.[0];
  if (onPlayDamage?.kind === "access_damage" && !state.pendingChoice)
    errors.push("Access damage requires a pending choice.");
  if (onPlayDamage?.kind === "on_play_damage") {
    if (
      !onPlayDamage.originAction ||
      onPlayDamage.originAction.source !== onPlayDamage.sourceCardId ||
      !["play_operation", "play_event"].includes(
        onPlayDamage.originAction.type,
      ) ||
      state.cardInstances[onPlayDamage.sourceCardId]?.definitionId !==
        onPlayDamage.sourceDefinitionId ||
      !Number.isSafeInteger(onPlayDamage.damageEffectIndex) ||
      onPlayDamage.damageEffectIndex < -1 ||
      (onPlayDamage.damageEffectIndex === -1 &&
        (onPlayDamage.step !== "continue_effects" ||
          onPlayDamage.creditGainOrdinal !== 0 ||
          onPlayDamage.originAction.type !== "play_event" ||
          onPlayDamage.originAction.side !== "runner" ||
          onPlayDamage.originAction.payload?.unpreventableDamage !== true)) ||
      onPlayDamage.nextEffectIndex !== onPlayDamage.damageEffectIndex + 1 ||
      !Number.isSafeInteger(onPlayDamage.creditGainOrdinal) ||
      onPlayDamage.creditGainOrdinal < 0
    )
      errors.push(
        "On-play damage continuation has an invalid source or effect binding.",
      );
    if (
      !state.pendingChoice ||
      !onPlayDamage.damageId ||
      (onPlayDamage.step === "continue_effects"
        ? state.pendingFirstDamageRewards?.damageId !== onPlayDamage.damageId
        : onPlayDamage.step !== "finish_damage" ||
          state.imminentEvent?.eventType !== "damage" ||
          state.imminentEvent.payload.damageId !== onPlayDamage.damageId)
    )
      errors.push(
        "On-play damage continuation requires its damage choice or completed-damage reward.",
      );
  }
  // The actual receipt can open a post-receipt choice. The original
  // continuation waits for it, but its prevention window has already closed.
  const boundTagRemovalAfterReceipt =
    tagRemovalChoice &&
    tagRemoval !== undefined &&
    tagRemoval.returnActiveSide !== undefined &&
    tagRemoval.runId === state.run?.runId &&
    state.pendingChoice?.sourceCardInstanceId === tagRemoval.remaining[0] &&
    state.runnerTagReceiptTurnSerial === state.turnSerial &&
    !state.eventModificationWindow &&
    !state.imminentEvent;
  if (
    state.pendingAddTagContinuation &&
    !tagDamage &&
    !boundTagRemovalAfterReceipt &&
    state.pendingAddTagContinuation.kind !== "corp_start_turn_satellite_choice"
  ) {
    if (state.imminentEvent?.eventType !== "add_tag")
      errors.push("Add-tag continuation requires an Add-Tag imminent event.");
    if (!state.eventModificationWindow)
      errors.push(
        "Add-tag continuation requires an event modification window.",
      );
    if (
      !isChoiceSourceOf(
        state.pendingChoice?.source,
        "v120.event_modification.automatic_tag_avoidance",
        "v120.event_modification.avoid",
        "v120.event_modification.increase",
        "v120.event_modification.interrupt",
        "v120.event_modification.prevent",
        "v120.event_modification.trash_targets",
      )
    )
      errors.push("Add-tag continuation requires its pending choice.");
  }
  if (
    state.pendingAddTagContinuation?.kind === "end_turn_tag" &&
    (!Number.isSafeInteger(
      state.pendingAddTagContinuation.accumulatedTagsAddedBeforeCurrentSource,
    ) ||
      state.pendingAddTagContinuation.accumulatedTagsAddedBeforeCurrentSource <
        0)
  )
    errors.push("End-turn tag continuation has an invalid accumulator.");
  if (state.runnerDrawSequence) {
    const sequence = state.runnerDrawSequence;
    if (!Number.isSafeInteger(sequence.sequenceId) || sequence.sequenceId < 1)
      errors.push("Runner draw sequence requires an id.");
    if (!sequence.originActionId)
      errors.push("Runner draw sequence requires its origin action id.");
    for (const [field, value] of [
      ["remainingDrawCount", sequence.remainingDrawCount],
      ["currentDrawTaxSourceIndex", sequence.currentDrawTaxSourceIndex],
      ["drawTaxSourceCount", sequence.drawTaxSourceCount],
      ["drawTaxCreditsPaid", sequence.drawTaxCreditsPaid],
      ["drawTaxTagsAdded", sequence.drawTaxTagsAdded],
    ] as const) {
      if (!Number.isInteger(value) || value < 0)
        errors.push(`Runner draw sequence has invalid ${field}.`);
    }
    if (typeof sequence.preDrawRezWindowPassed !== "boolean")
      errors.push("Runner draw sequence has invalid pre-draw rez state.");
    const resolvingDrawTax = isChoiceSourceOf(
      state.pendingChoice?.source,
      "runner_draw.draw_tax",
    );
    const resolvingDrawTaxRez = isChoiceSourceOf(
      state.pendingChoice?.source,
      "runner_draw.draw_tax_rez",
    );
    const resolvingDrawTaxTag =
      state.pendingAddTagContinuation?.kind === "runner_draw_tax";
    if (
      resolvingDrawTax &&
      sequence.currentDrawTaxSourceIndex >=
        sequence.currentDrawTaxSourceIds.length
    )
      errors.push("Runner draw sequence requires an unresolved tax source.");
    if (
      new Set(sequence.currentDrawTaxSourceIds).size !==
      sequence.currentDrawTaxSourceIds.length
    )
      errors.push("Runner draw sequence tax sources must be unique.");
    const resourceDiscard = sequence.resourceControlDiscard;
    const resolvingResourceDiscard = Boolean(
      resourceDiscard &&
      resourceDiscard.drawOrdinal === sequence.drawnCardIds.length &&
      state.pendingChoice?.source ===
        bindChoiceSource("runner_draw.resource_control_discard", {
          sequenceId: sequence.sequenceId,
          drawOrdinal: resourceDiscard.drawOrdinal,
        }) &&
      state.pendingChoice.side === "runner" &&
      state.pendingChoice.sourceCardDefinitionId === resourceDiscard.sourceDefinitionId &&
      state.pendingChoice.sourceCardInstanceId === resourceDiscard.sourceId,
    );
    const resolvingResourceCredit = Boolean(
      sequence.resourceControlAwaitingCreditReplacement &&
      state.pendingCorpCreditGainReplacement &&
      state.pendingChoice?.side === "corp",
    );
    if (!resolvingDrawTax && !resolvingDrawTaxRez && !resolvingDrawTaxTag &&
        !resolvingResourceDiscard && !resolvingResourceCredit)
      errors.push("Runner draw sequence requires its pending choice.");
    if (sequence.resourceControlSources &&
        new Set(sequence.resourceControlSources).size !== sequence.resourceControlSources.length)
      errors.push("Resource Control draw sources must be unique.");
  } else if (
    isChoiceSourceOf(state.pendingChoice?.source, "runner_draw.draw_tax") ||
    isChoiceSourceOf(state.pendingChoice?.source, "runner_draw.draw_tax_rez") ||
    isChoiceSourceOf(
      state.pendingChoice?.source,
      "runner_draw.resource_control_discard",
    )
  ) {
    errors.push("Runner draw choice requires a runner draw sequence.");
  }
}

export function validateEventWindows(errors: string[], state: GameState): void {
  if (
    state.imminentEvent?.eventType === "damage" &&
    !isDamageRandomSource(state.imminentEvent.payload?.randomSource)
  )
    errors.push(
      "imminentEvent.payload.randomSource must identify the damage source.",
    );
  const modificationWindowId = state.imminentEvent?.modificationWindowId;
  if (
    modificationWindowId !== undefined &&
    (!isEventWindowId(modificationWindowId) ||
      modificationWindowId > state.stateVersion)
  )
    errors.push(
      "ImminentEvent modificationWindowId must identify an opened window.",
    );
  if (state.eventModificationWindow) {
    if (
      state.eventModificationWindow.windowId !==
        state.eventModificationWindow.createdAtStateVersion ||
      state.eventModificationWindow.windowId !== modificationWindowId
    )
      errors.push(
        "EventModificationWindow windowId must match its opening version and ImminentEvent.",
      );
    if (!state.imminentEvent)
      errors.push("EventModificationWindow requires an ImminentEvent.");
    if (state.eventModificationWindow.eventId !== state.imminentEvent?.eventId)
      errors.push("EventModificationWindow eventId must match ImminentEvent.");
    if (
      state.eventModificationWindow.candidates.some(
        (candidate) =>
          candidate.eventId !== state.eventModificationWindow?.eventId,
      )
    ) {
      errors.push(
        "EventModification candidates must reference the open event.",
      );
    }
  }
  if (state.replacementWindow) {
    if (
      state.replacementWindow.windowId !==
        state.replacementWindow.createdAtStateVersion ||
      state.replacementWindow.windowId !== modificationWindowId
    )
      errors.push(
        "ReplacementWindow windowId must match its opening version and ImminentEvent.",
      );
    if (!state.imminentEvent)
      errors.push("ReplacementWindow requires an ImminentEvent.");
    if (
      state.replacementWindow.originalEventId !== state.imminentEvent?.eventId
    )
      errors.push(
        "ReplacementWindow originalEventId must match ImminentEvent.",
      );
    const consumed = new Set(state.replacementWindow.consumedCandidateIds);
    if (consumed.size !== state.replacementWindow.consumedCandidateIds.length)
      errors.push("Replacement consumedCandidateIds must be unique.");
  }
}
