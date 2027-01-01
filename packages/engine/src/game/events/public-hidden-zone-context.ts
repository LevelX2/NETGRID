import { publicInstallationOf } from "../state/public-installation";
import { bindChoiceSource } from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";

export function applyPublicHandArchiveChoiceContext(
  state: GameState,
  context: Record<string, unknown>,
): void {
  const sequence = state.corpHandArchiveSequence;
  const choice = state.pendingChoice;
  if (
    sequence?.kind === "draw_discard" &&
    sequence.stage === "choose" &&
    choice?.source ===
      bindChoiceSource("corp_hand_archive.draw_discard", {
        sourceCardId: sequence.sourceId,
      }) &&
    choice.stateVersion === state.stateVersion
  ) {
    const drawn = state.corp.hq.length - sequence.hqCountBeforeDraw;
    if (!Number.isSafeInteger(drawn) || drawn < 0)
      throw Error("public_corp_discard_draw_result_unbound");
    context.corpDiscardSelectionStarted = true;
    context.corpDiscardDrawnCount = drawn;
    context.corpDiscardSelectionCount = choice.minSelections;
    context.sourceDefinitionId = sequence.sourceDefinitionId;
  }
  if (
    sequence?.kind === "discard_gain_draw" &&
    choice?.source ===
      bindChoiceSource("corp_hand_archive.discard_gain_draw", {
        sourceCardId: sequence.sourceId,
      }) &&
    choice.stateVersion === state.stateVersion
  ) {
    context.corpDiscardSelectionStarted = true;
    context.corpDiscardDrawnCount = 0;
    context.corpDiscardSelectionCount = 1;
    context.sourceDefinitionId = sequence.sourceDefinitionId;
  }
  if (
    sequence?.kind === "access_recovery" &&
    choice?.source ===
      bindChoiceSource("corp_hand_archive.access_recovery", {
        sourceCardId: sequence.sourceId,
      }) &&
    choice.stateVersion === state.stateVersion
  ) {
    const option = choice.options.find((o) => o.id === "recover"),
      source = state.cardInstances[sequence.sourceId],
      target = sequence.targets[0];
    if (
      !source ||
      !target ||
      !source.rezzed ||
      source.maintenance ||
      choice.side !== "corp" ||
      choice.sourceCardInstanceId !== sequence.sourceId ||
      choice.sourceCardDefinitionId !== source.definitionId ||
      option?.value !== target.cardId ||
      !Number.isSafeInteger(option.metadata?.creditCost) ||
      option.metadata!.creditCost! < 0
    )
      throw Error("public_access_recovery_choice_binding_invalid");
    context.accessRecoverySelectionStarted = true;
    context.accessRecoverySelectionSourceDefinitionId = source.definitionId;
    context.accessRecoverySelectionTargetDefinitionId = target.definitionId;
    context.accessRecoverySelectionCreditCost = option.metadata!.creditCost;
  }
  if (
    sequence?.kind === "hq_before_access" &&
    sequence.stage === "choose" &&
    choice?.source ===
      bindChoiceSource("corp_hand_archive.hq_before_access", {
        sourceCardId: sequence.sourceId,
      }) &&
    choice.stateVersion === state.stateVersion
  ) {
    const source = state.cardInstances[sequence.sourceId];
    if (
      choice.side !== "corp" ||
      choice.sourceCardInstanceId !== sequence.sourceId ||
      choice.sourceCardDefinitionId !== sequence.sourceDefinitionId ||
      !source?.rezzed ||
      source.maintenance ||
      source.definitionId !== sequence.sourceDefinitionId ||
      source.controller !== "corp" ||
      source.owner !== "corp"
    )
      throw new Error("public_hq_bottom_choice_binding_invalid");
    context.corpHqBottomSelectionStarted = true;
    context.sourceDefinitionId = sequence.sourceDefinitionId;
  }
}

export function applyPublicHiddenZoneContext(
  legalAction: LegalAction,
  context: Record<string, unknown>,
  state: GameState,
): void {
  const pile = legalAction.payload?.runnerPileShuffled;
  if (
    (pile === "stack" || pile === "heap") &&
    typeof legalAction.payload?.runnerPileShuffleCount === "number"
  ) {
    context.runnerPileShuffled = pile;
    context.runnerPileShuffleCount = legalAction.payload.runnerPileShuffleCount;
  }
  const p = legalAction.payload;
  const gripReturn = legalAction.runnerGripReturnChronicle;
  if(gripReturn && typeof p?.normalCreditsSpent === "number") {
    context.normalCreditsSpent=p.normalCreditsSpent;
    if(gripReturn.receipt.sourceZone === "hosted_on_source")
      context.hostedProgramCountAfter=gripReturn.receipt.hostedProgramCountAfter;
  }
  if(legalAction.corpArchivesRecoveryChronicle?.receipt.phase==="opened"&&typeof p?.normalCreditsSpent==="number")
    context.normalCreditsSpent=p.normalCreditsSpent;
  if(legalAction.corpArchivesRecoveryChronicle?.receipt.phase==="completed"&&p?.corpArchivesRecoveryReveal===true)
    context.corpArchivesRecoveryReveal=true;

  // Only the chosen, revealed ICE and its public position are observable.
  // Never publish the physical target id from the private selection.
  if (typeof p?.scoredAgendaFreeRezChoiceOpened === "boolean") {
    context.scoredAgendaFreeRezChoiceOpened = p.scoredAgendaFreeRezChoiceOpened;
    if (typeof p.scoredAgendaFreeRezCandidateCount === "number")
      context.scoredAgendaFreeRezCandidateCount = p.scoredAgendaFreeRezCandidateCount;
  }
  if (typeof p?.scoredAgendaFreeRezFreeRez === "boolean") {
    context.scoredAgendaFreeRezFreeRez = p.scoredAgendaFreeRezFreeRez;
    if (typeof p.scoredAgendaFreeRezSourceDefinitionId === "number")
      context.scoredAgendaFreeRezSourceDefinitionId = p.scoredAgendaFreeRezSourceDefinitionId;
    if (p.scoredAgendaFreeRezDeclined === true)
      context.scoredAgendaFreeRezDeclined = true;
    if (p.scoredAgendaFreeRezFreeRez) {
      context.scoredAgendaFreeRezTargetDefinitionId =
        p.scoredAgendaFreeRezTargetDefinitionId;
      context.scoredAgendaFreeRezPosition = p.scoredAgendaFreeRezPosition;
      if (p.archivesIceHostChoiceOpened === true)
        context.archivesIceHostChoiceOpened = true;
    }
  }
  if (
    legalAction.type === "score_agenda" &&
    typeof p?.hqToNewRemoteInstallRezChoiceOpened === "boolean"
  ) {
    context.hqToNewRemoteInstallRezChoiceOpened =
      p.hqToNewRemoteInstallRezChoiceOpened;
    for (const key of [
      "newDataFortLockSourceDefinitionId",
      "installedCount",
      "temporaryCreditsProvided",
      "temporaryCreditsSpent",
      "temporaryCreditsReturned",
      "corpCreditsSpent",
    ] as const)
      if (typeof p[key] === "number") context[key] = p[key];
  }
  if (
    p?.corpRdReorderDrawResolved === true ||
    p?.corpRdReorderDrawPending === true
  ) {
    if (!Number.isSafeInteger(p.corpRdReorderSourceDefinitionId))
      throw Error("public_rd_reorder_source_unbound");
    for (const key of [
      "corpRdReorderDrawResolved",
      "corpRdReorderDrawPending",
      "corpRdReorderSourceDefinitionId",
      "corpRdReorderArrangedCount",
      "corpRdReorderDrawnCount",
      "arrangedCount",
    ])
      if (typeof p[key] === "number" || typeof p[key] === "boolean")
        context[key] = p[key];
  }
  if (
    p?.runnerRdInspectionDecision === "shuffled" ||
    p?.runnerRdInspectionDecision === "declined"
  ) {
    if (
      !Number.isSafeInteger(p.sourceDefinitionId) ||
      !Number.isSafeInteger(p.runnerInspectionCount) ||
      !Number.isSafeInteger(p.runnerRdShuffleDeckCount) ||
      p.runnerRdShuffleCreditsPaid !==
        (p.runnerRdInspectionDecision === "shuffled" ? 1 : 0)
    )
      throw Error("public_runner_rd_inspection_shuffle_unbound");
    for (const key of [
      "sourceDefinitionId",
      "runnerRdInspectionDecision",
      "runnerInspectionCount",
      "runnerRdShuffleDeckCount",
      "runnerRdShuffleCreditsPaid",
    ] as const)
      context[key] = p[key];
  }
  if (legalAction.payload?.hiddenZoneBarrier === true) {
    context.hiddenZoneBarrier = true;
    context.hiddenZoneAction = legalAction.payload.hiddenZoneAction;
    if (
      (p?.hiddenZoneAction === "hq_to_new_remote_install_sequence" ||
        p?.hiddenZoneAction === "hq_to_new_remote_rez_sequence") &&
      typeof p.createdServerId === "string"
    )
      context.createdServerId = p.createdServerId;
    if (
      context.hiddenZoneAction === "license_trash_rd_top" ||
      context.hiddenZoneAction === "license_archives_into_rd"
    ) {
      const p = legalAction.payload;
      const moved = p.hiddenZoneAffectedCardCount;
      if (
        !Number.isSafeInteger(moved) ||
        Number(moved) <= 0 ||
        p.hiddenZoneContentsChanged !== true ||
        p.hiddenZoneChangesRd !== true ||
        (context.hiddenZoneAction === "license_trash_rd_top"
          ? p.hiddenZoneMutationKind !== "move" || moved !== 1
          : p.hiddenZoneMutationKind !== "shuffle" ||
            typeof p.hiddenZoneOrderChanged !== "boolean")
      )
        throw Error("public_license_hidden_rd_change_unbound");
      context.hiddenZoneMutationKind = p.hiddenZoneMutationKind;
      context.hiddenZoneAffectedCardCount = moved;
      context.hiddenZoneContentsChanged = true;
      context.hiddenZoneChangesRd = true;
      if (typeof p.hiddenZoneOrderChanged === "boolean")
        context.hiddenZoneOrderChanged = p.hiddenZoneOrderChanged;
    }

    if (
      legalAction.payload.hiddenZoneAction === "runner_start_private_inspection"
    ) {
      const p = legalAction.payload;
      if (
        !Number.isSafeInteger(p.runnerInspectionCount) ||
        (p.runnerInspectionStatus !== "shown" &&
          p.runnerInspectionStatus !== "done")
      )
        throw Error("public_runner_inspection_unbound");
      context.runnerInspectionCount = p.runnerInspectionCount;
      context.runnerInspectionStatus = p.runnerInspectionStatus;
      if (p.runnerInspectionZone === "stack" || p.runnerInspectionZone === "rd")
        context.runnerInspectionZone = p.runnerInspectionZone;
      if (typeof p.runnerRdInspectionShuffleOffered === "boolean")
        context.runnerRdInspectionShuffleOffered =
          p.runnerRdInspectionShuffleOffered;
    }
    if (legalAction.payload.hiddenZoneAction === "trash_rd_for_income") {
      const p = legalAction.payload;
      if (
        !Number.isSafeInteger(p.trashedCardsCount) ||
        Number(p.trashedCardsCount) < 0 ||
        !Number.isSafeInteger(p.operationRdTrashCredits)
      )
        throw Error("public_rd_trash_income_unbound");
      context.trashedCardsCount = p.trashedCardsCount;
      context.operationRdTrashCredits = p.operationRdTrashCredits;
    }
    if (
      legalAction.payload.hiddenZoneAction === "corp_draw_then_order_hq_on_rd"
    ) {
      const p = legalAction.payload;
      if (
        !["offered", "placed"].includes(String(p.orderedHqOnRdStatus)) ||
        !Number.isSafeInteger(p.orderedHqOnRdCount) ||
        Number(p.orderedHqOnRdCount) < 1 ||
        (p.orderedHqOnRdDrawnCount !== undefined &&
          !Number.isSafeInteger(p.orderedHqOnRdDrawnCount))
      )
        throw Error("public_ordered_hq_on_rd_unbound");
      for (const key of [
        "orderedHqOnRdStatus",
        "orderedHqOnRdCount",
        "orderedHqOnRdDrawnCount",
      ] as const)
        if (p[key] !== undefined) context[key] = p[key];
    }
    if (
      legalAction.payload.hiddenZoneAction ===
      "operation_install_hq_ice_innermost"
    ) {
      const p = legalAction.payload;
      if (
        typeof p.operationInnermostIceServerId !== "string" ||
        p.operationInnermostIceInstalledCount !== 1 ||
        p.operationInnermostIceInstallCostPaid !== 0 ||
        p.operationInnermostIcePosition !== 1
      )
        throw Error("public_innermost_ice_install_unbound");
      for (const key of [
        "operationInnermostIceServerId",
        "operationInnermostIceInstalledCount",
        "operationInnermostIceInstallCostPaid",
        "operationInnermostIcePosition",
      ] as const)
        context[key] = p[key];
    }
    if (
      legalAction.payload.hiddenZoneAction === "p3_37_search_stack_to_grip" &&
      (legalAction.payload.searchFilter === "cyberpunk_resource" ||
        legalAction.payload.searchFilter === "resource" ||
        (legalAction.payload.searchFilter === "hardware" &&
          typeof legalAction.payload.sourceDefinitionId === "number" &&
          engineCardByDefinitionId(legalAction.payload.sourceDefinitionId)
            ?.engine.runnerTerritory))
    ) {
      context.searchFilter = legalAction.payload.searchFilter;
      for (const key of [
        "selectedCount",
        "revealedCount",
        "movedCardCount",
      ] as const) {
        const value = legalAction.payload[key];
        if (typeof value === "number") context[key] = value;
      }
      if (typeof legalAction.payload.revealedCardDefinitionIds === "string")
        context.revealedCardDefinitionIds =
          legalAction.payload.revealedCardDefinitionIds;
      if (legalAction.payload.shufflePerformed === true)
        context.shufflePerformed = true;
    }
    if (
      legalAction.payload.hiddenZoneAction === "draw_discard" ||
      legalAction.payload.hiddenZoneAction === "discard_gain_draw"
    ) {
      if (
        !Number.isSafeInteger(legalAction.payload.sourceDefinitionId) ||
        !Number.isSafeInteger(legalAction.payload.corpDiscardCreditsGained) ||
        typeof legalAction.payload.corpDiscardCreditGainPending !== "boolean"
      )
        throw Error("public_corp_discard_result_unbound");
      for (const key of [
        "sourceDefinitionId",
        "corpDiscardCreditsGained",
        "corpDiscardCreditGainPending",
      ])
        context[key] = legalAction.payload[key];
    }
    if (legalAction.payload.hiddenZoneAction === "archives_bottom") {
      if (!Number.isSafeInteger(legalAction.payload.sourceDefinitionId))
        throw Error("public_archives_bottom_source_unbound");
      context.sourceDefinitionId = legalAction.payload.sourceDefinitionId;
      if (legalAction.type === "resolve_choice") {
        if (!Number.isSafeInteger(legalAction.payload.targetCardDefinitionId))
          throw Error("public_archives_bottom_target_unbound");
        context.targetCardDefinitionId =
          legalAction.payload.targetCardDefinitionId;
      }
    }
    if (legalAction.payload.hiddenZoneAction === "access_recovery") {
      if (
        typeof legalAction.payload.accessRecoveryUsed !== "boolean" ||
        !Number.isSafeInteger(legalAction.payload.accessRecoveryCreditsPaid) ||
        !Number.isSafeInteger(
          legalAction.payload.accessRecoveryTargetDefinitionId,
        ) ||
        !Number.isSafeInteger(legalAction.payload.sourceDefinitionId)
      )
        throw Error("public_access_recovery_result_invalid");
      for (const key of [
        "sourceDefinitionId",
        "accessRecoveryUsed",
        "accessRecoveryCreditsPaid",
        "accessRecoveryTargetDefinitionId",
      ])
        context[key] = legalAction.payload[key];
    }
    if (legalAction.payload.hiddenZoneAction === "upgrade_exchange") {
      if (typeof legalAction.payload.upgradeExchangeRezzed === "boolean")
        context.upgradeExchangeRezzed =
          legalAction.payload.upgradeExchangeRezzed;
      for (const key of [
        "upgradeExchangeSourceDefinitionId",
        "upgradeExchangePredecessorDefinitionId",
        "upgradeExchangeServerId",
        "upgradeExchangeStatus",
        "upgradeExchangeCreditsPaid",
        "upgradeExchangeReplacementDefinitionId",
        "revealedInstalledCardDefinitionId",
        "revealedInstalledServerId",
      ]) {
        const value = legalAction.payload[key];
        if (typeof value === "number" || typeof value === "string")
          context[key] = value;
      }
    }
    const revealed = legalAction.payload.revealedInstalledCardInstanceId;
    if (typeof revealed === "string")
      context.revealedInstalledCardInstanceId = publicInstallationOf(state, revealed);
    if (legalAction.payload.hiddenZoneAction === "hq_upgrade_install") {
      for (const key of [
        "upgradeBuildSourceDefinitionId",
        "upgradeBuildStatus",
        "upgradeBuildInstalledCount",
        "upgradeBuildCreditsPaid",
        "upgradeBuildDrawCount",
        "upgradeBuildServerId",
      ]) {
        const value = legalAction.payload[key];
        if (typeof value === "number" || typeof value === "string")
          context[key] = value;
      }
    }
    if (
      ["score_draw_or_install", "scored_ice_install"].includes(
        String(legalAction.payload.hiddenZoneAction),
      )
    ) {
      for (const key of [
        "scoreBuildSourceDefinitionId",
        "scoreBuildStatus",
        "scoreBuildDrawCount",
        "scoreBuildCreditsPaid",
        "scoreBuildServerId",
        "scoreBuildPlacement",
        "scoreBuildIcePosition",
      ]) {
        const value = legalAction.payload[key];
        if (typeof value === "number" || typeof value === "string")
          context[key] = value;
      }
    }
    if (typeof legalAction.payload.sourceTitle === "string")
      context.sourceTitle = legalAction.payload.sourceTitle;
    if (
      (legalAction.payload.hiddenZoneAction ===
        "schematics_search_engine_expose_installed_cards_review" ||
        legalAction.payload.hiddenZoneAction ===
          "schematics_search_engine_expose_installed_cards_finish" ||
        legalAction.payload.hiddenZoneAction === "schematics_search_engine_expose_installed_cards") &&
      legalAction.payload.effectSide === "runner"
    ) {
      context.effectSide = "runner";
    }
    if (
      (legalAction.payload.hiddenZoneAction ===
        "schematics_search_engine_expose_installed_cards_review" ||
        legalAction.payload.hiddenZoneAction ===
          "schematics_search_engine_expose_installed_cards_finish" ||
        legalAction.payload.hiddenZoneAction === "schematics_search_engine_expose_installed_cards") &&
      typeof legalAction.payload.breachId === "string"
    ) {
      context.breachId = legalAction.payload.breachId;
      if (typeof legalAction.payload.accessServerId === "string") context.accessServerId=legalAction.payload.accessServerId;
    }
    if (typeof legalAction.payload.searchedZone === "string")
      context.searchedZone = legalAction.payload.searchedZone;
    if (typeof legalAction.payload.selectedCount === "number")
      context.selectedCount = legalAction.payload.selectedCount;
    if (typeof legalAction.payload.searchedCount === "number")
      context.searchedCount = legalAction.payload.searchedCount;
    if (typeof legalAction.payload.takenCardCount === "number")
      context.takenCardCount = legalAction.payload.takenCardCount;
    if (typeof legalAction.payload.paidCredits === "number")
      context.paidCredits = legalAction.payload.paidCredits;
    if (typeof legalAction.payload.movedCardCount === "number")
      context.movedCardCount = legalAction.payload.movedCardCount;
    if (typeof legalAction.payload.movedToGripCount === "number")
      context.movedToGripCount = legalAction.payload.movedToGripCount;
    if (typeof legalAction.payload.arrangedCount === "number")
      context.arrangedCount = legalAction.payload.arrangedCount;
    if (legalAction.payload.reorderNoOp === true) context.reorderNoOp = true;
    if (typeof legalAction.payload.trashedCount === "number")
      context.trashedCount = legalAction.payload.trashedCount;
    if (
      legalAction.payload.trashedCardType === "program" ||
      legalAction.payload.trashedCardType === "hardware" ||
      legalAction.payload.trashedCardType === "daemon"
    )
      context.trashedCardType = legalAction.payload.trashedCardType;
    for (const key of [
      "publicRevealKind",
      "publicRevealDefinitionIds",
      "publicRevealTitles",
      "revealedAgendaDefinitionIds",
    ]) {
      const value = legalAction.payload[key];
      if (typeof value === "string") context[key] = value;
    }
    if (typeof legalAction.payload.storedAgendaDefinitionId === "number")
      context.storedAgendaDefinitionId =
        legalAction.payload.storedAgendaDefinitionId;
    for (const key of ["revealedNonAgendaCount", "shuffledIntoRdCount"]) {
      const value = legalAction.payload[key];
      if (typeof value === "number") context[key] = value;
    }
    if (typeof legalAction.payload.agendaStoredInHq === "boolean")
      context.agendaStoredInHq = legalAction.payload.agendaStoredInHq;
    if (typeof legalAction.payload.stackShuffled === "boolean")
      context.stackShuffled = legalAction.payload.stackShuffled;
    if (typeof legalAction.payload.shufflePerformed === "boolean")
      context.shufflePerformed = legalAction.payload.shufflePerformed;
    if (typeof legalAction.payload.shuffled === "boolean")
      context.shuffled = legalAction.payload.shuffled;
    if (typeof legalAction.payload.requiredConnectionTrashCount === "number")
      context.requiredConnectionTrashCount =
        legalAction.payload.requiredConnectionTrashCount;
    if (typeof legalAction.payload.eligibleConnectionCount === "number")
      context.eligibleConnectionCount =
        legalAction.payload.eligibleConnectionCount;
    if (typeof legalAction.payload.ambushPaymentAvailable === "boolean")
      context.ambushPaymentAvailable =
        legalAction.payload.ambushPaymentAvailable;
    if (typeof legalAction.payload.ambushPaymentChoiceOpened === "boolean")
      context.ambushPaymentChoiceOpened =
        legalAction.payload.ambushPaymentChoiceOpened;
    if (legalAction.payload.ambushPaymentScaled === true)
      context.ambushPaymentScaled = true;
    if (typeof legalAction.payload.ambushPaymentAmount === "number")
      context.ambushPaymentAmount = legalAction.payload.ambushPaymentAmount;
    if (typeof legalAction.payload.accessAdvancementCost === "number")
      context.accessAdvancementCost = legalAction.payload.accessAdvancementCost;
    if (typeof legalAction.payload.installedConnectionTrashCount === "number")
      context.installedConnectionTrashCount =
        legalAction.payload.installedConnectionTrashCount;
    if (
      typeof legalAction.payload.installedConnectionTrashChoiceOpened ===
      "boolean"
    )
      context.installedConnectionTrashChoiceOpened =
        legalAction.payload.installedConnectionTrashChoiceOpened;
    if (
      typeof legalAction.payload.installedConnectionTrashChoiceResolved ===
      "boolean"
    )
      context.installedConnectionTrashChoiceResolved =
        legalAction.payload.installedConnectionTrashChoiceResolved;
    if (typeof legalAction.payload.trashedCardDefinitionIds === "string")
      context.trashedCardDefinitionIds =
        legalAction.payload.trashedCardDefinitionIds;
    if (typeof legalAction.payload.publicTrashedCardDefinitionIds === "string")
      context.publicTrashedCardDefinitionIds =
        legalAction.payload.publicTrashedCardDefinitionIds;
    if (typeof legalAction.payload.returnedProgramDefinitionIds === "string")
      context.returnedProgramDefinitionIds =
        legalAction.payload.returnedProgramDefinitionIds;
    if (typeof legalAction.payload.returnedProgramCount === "number")
      context.returnedProgramCount = legalAction.payload.returnedProgramCount;
    if (typeof legalAction.payload.maxReturnedProgramCount === "number")
      context.maxReturnedProgramCount =
        legalAction.payload.maxReturnedProgramCount;
    if (typeof legalAction.payload.eligibleProgramCount === "number")
      context.eligibleProgramCount = legalAction.payload.eligibleProgramCount;
    if (typeof legalAction.payload.daemonHostedTrashCount === "number")
      context.daemonHostedTrashCount =
        legalAction.payload.daemonHostedTrashCount;
    if (typeof legalAction.payload.trashedInstalledCount === "number")
      context.trashedInstalledCount = legalAction.payload.trashedInstalledCount;
    if (typeof legalAction.payload.trashedCorpInstalledCardCount === "number")
      context.trashedCorpInstalledCardCount =
        legalAction.payload.trashedCorpInstalledCardCount;
    if (
      typeof legalAction.payload.trashedInstalledRunnerHardwareCount ===
      "number"
    )
      context.trashedInstalledRunnerHardwareCount =
        legalAction.payload.trashedInstalledRunnerHardwareCount;
    if (
      typeof legalAction.payload.trashedInstalledRunnerProgramCount === "number"
    )
      context.trashedInstalledRunnerProgramCount =
        legalAction.payload.trashedInstalledRunnerProgramCount;
    if (typeof legalAction.payload.netDamageAmount === "number")
      context.netDamageAmount = legalAction.payload.netDamageAmount;
    if (typeof legalAction.payload.scoredFromServerId === "string")
      context.scoredFromServerId = legalAction.payload.scoredFromServerId;
    if (typeof legalAction.payload.installedCount === "number")
      context.installedCount = legalAction.payload.installedCount;
    if (typeof legalAction.payload.installedIceCount === "number")
      context.installedIceCount = legalAction.payload.installedIceCount;
    if (
      legalAction.payload.hiddenZoneAction === "ordered_fort_rebuild_sequence"
    ) {
      context.orderedFortRebuildChoiceOpened =
        legalAction.payload.orderedFortRebuildChoiceOpened;
      context.removedCardCount = legalAction.payload.removedCardCount;
      if (legalAction.type === "rez_card")
        context.rezCostPaid = legalAction.costs.reduce(
          (sum, cost) => sum + (cost.credits ?? 0),
          0,
        );
    }
    if (typeof legalAction.payload.installedRootCount === "number")
      context.installedRootCount = legalAction.payload.installedRootCount;
    if (typeof legalAction.payload.swappedIceCount === "number")
      context.swappedIceCount = legalAction.payload.swappedIceCount;
    if (typeof legalAction.payload.iceIndex === "number")
      context.iceIndex = legalAction.payload.iceIndex;
    if (typeof legalAction.payload.choiceVisibility === "string")
      context.choiceVisibility = legalAction.payload.choiceVisibility;
    if (typeof legalAction.payload.candidateCount === "number")
      context.candidateCount = legalAction.payload.candidateCount;
    if (typeof legalAction.payload.temporaryCreditsProvided === "number")
      context.temporaryCreditsProvided =
        legalAction.payload.temporaryCreditsProvided;
    if (typeof legalAction.payload.temporaryCreditsSpent === "number")
      context.temporaryCreditsSpent = legalAction.payload.temporaryCreditsSpent;
    if (typeof legalAction.payload.temporaryCreditsReturned === "number")
      context.temporaryCreditsReturned =
        legalAction.payload.temporaryCreditsReturned;
    if (typeof legalAction.payload.corpCreditsSpent === "number")
      context.corpCreditsSpent = legalAction.payload.corpCreditsSpent;
    if (
      typeof legalAction.payload.hqToNewRemoteInstallRezRezChoiceOpened ===
      "boolean"
    )
      context.hqToNewRemoteInstallRezRezChoiceOpened =
        legalAction.payload.hqToNewRemoteInstallRezRezChoiceOpened;
    if (
      typeof legalAction.payload.hqToNewRemoteInstallRezRezCandidateCount ===
      "number"
    )
      context.hqToNewRemoteInstallRezRezCandidateCount =
        legalAction.payload.hqToNewRemoteInstallRezRezCandidateCount;
    if (typeof legalAction.payload.temporaryCreditsRemaining === "number")
      context.temporaryCreditsRemaining =
        legalAction.payload.temporaryCreditsRemaining;
    if (typeof legalAction.payload.corpTemporaryRunCreditsReturned === "number")
      context.corpTemporaryRunCreditsReturned =
        legalAction.payload.corpTemporaryRunCreditsReturned;
    if (
      typeof legalAction.payload.corpTemporaryRunCreditsRemaining === "number"
    )
      context.corpTemporaryRunCreditsRemaining =
        legalAction.payload.corpTemporaryRunCreditsRemaining;
    if (typeof legalAction.payload.rezzedCount === "number")
      context.rezzedCount = legalAction.payload.rezzedCount;
    if (typeof legalAction.payload.rezzedIceCount === "number")
      context.rezzedIceCount = legalAction.payload.rezzedIceCount;
    if (typeof legalAction.payload.rezzedRootCount === "number")
      context.rezzedRootCount = legalAction.payload.rezzedRootCount;
    if (typeof legalAction.payload.corpCreditsAfter === "number")
      context.corpCreditsAfter = legalAction.payload.corpCreditsAfter;
    if (legalAction.payload.rezSequenceDeferred === true)
      context.rezSequenceDeferred = true;
    if (typeof legalAction.payload.gainedCredits === "number")
      context.gainedCredits = legalAction.payload.gainedCredits;
    if (typeof legalAction.payload.runnerCreditsAfter === "number")
      context.runnerCreditsAfter = legalAction.payload.runnerCreditsAfter;
    if (typeof legalAction.payload.accessReplacement === "string")
      context.accessReplacement = legalAction.payload.accessReplacement;
    if (typeof legalAction.payload.accessSkipped === "boolean")
      context.accessSkipped = legalAction.payload.accessSkipped;
    if (typeof legalAction.payload.creditLoss === "number")
      context.creditLoss = legalAction.payload.creditLoss;
    if (typeof legalAction.payload.runnerPaidAmount === "number")
      context.runnerPaidAmount = legalAction.payload.runnerPaidAmount;
    if (typeof legalAction.payload.corpLostCredits === "number")
      context.corpLostCredits = legalAction.payload.corpLostCredits;
    if (legalAction.payload.privateLookAtTurnStart === true)
      context.privateLookAtTurnStart = true;
    if (typeof legalAction.payload.privateLookZone === "string")
      context.privateLookZone = legalAction.payload.privateLookZone;
    if (typeof legalAction.payload.stackRemainderCount === "number")
      context.stackRemainderCount = legalAction.payload.stackRemainderCount;
    if (typeof legalAction.payload.stackRemainderPending === "boolean")
      context.stackRemainderPending = legalAction.payload.stackRemainderPending;
    if (typeof legalAction.payload.privateLookCount === "number")
      context.privateLookCount = legalAction.payload.privateLookCount;
    if (typeof legalAction.payload.movedCount === "number")
      context.movedCount = legalAction.payload.movedCount;
    if (typeof legalAction.payload.corpHqBottomUsed === "boolean")
      context.corpHqBottomUsed = legalAction.payload.corpHqBottomUsed;
    if (typeof legalAction.payload.corpHqBottomDrawPending === "boolean")
      context.corpHqBottomDrawPending =
        legalAction.payload.corpHqBottomDrawPending;
    if (typeof legalAction.payload.shuffledFaceUpArchivesCount === "number")
      context.shuffledFaceUpArchivesCount =
        legalAction.payload.shuffledFaceUpArchivesCount;
    if (typeof legalAction.payload.ambushDefinitionId === "number")
      context.ambushDefinitionId = legalAction.payload.ambushDefinitionId;
    if (typeof legalAction.payload.advancementCounterCount === "number")
      context.advancementCounterCount =
        legalAction.payload.advancementCounterCount;
    if (typeof legalAction.payload.runnerTagsAfter === "number")
      context.runnerTagsAfter = legalAction.payload.runnerTagsAfter;
    if (typeof legalAction.payload.trashedCardDefinitionId === "number")
      context.trashedCardDefinitionId =
        legalAction.payload.trashedCardDefinitionId;
    if (typeof legalAction.payload.targetCardDefinitionId === "number")
      context.targetCardDefinitionId =
        legalAction.payload.targetCardDefinitionId;
    if (typeof legalAction.payload.removedCounterAmount === "number")
      context.removedCounterAmount = legalAction.payload.removedCounterAmount;
    if (typeof legalAction.payload.remainingCounters === "number")
      context.remainingCounters = legalAction.payload.remainingCounters;
    if (typeof legalAction.payload.searchReveal === "string")
      context.searchReveal = legalAction.payload.searchReveal;
    if (typeof legalAction.payload.searchDestination === "string")
      context.searchDestination = legalAction.payload.searchDestination;
    if (typeof legalAction.payload.searchShuffleAfter === "boolean")
      context.searchShuffleAfter = legalAction.payload.searchShuffleAfter;
    if (typeof legalAction.payload.temporaryInstall === "boolean")
      context.temporaryInstall = legalAction.payload.temporaryInstall;
    if (typeof legalAction.payload.installedProgramDefinitionId === "number")
      context.installedProgramDefinitionId =
        legalAction.payload.installedProgramDefinitionId;
    if (typeof legalAction.payload.installedCardDefinitionId === "number")
      context.installedCardDefinitionId =
        legalAction.payload.installedCardDefinitionId;
    if (typeof legalAction.payload.publicRevealDefinitionId === "number")
      context.publicRevealDefinitionId =
        legalAction.payload.publicRevealDefinitionId;
    if (typeof legalAction.payload.returnedProgramDefinitionId === "number")
      context.returnedProgramDefinitionId =
        legalAction.payload.returnedProgramDefinitionId;
    if (typeof legalAction.payload.serverId === "string")
      context.serverId = legalAction.payload.serverId;
    if (typeof legalAction.payload.shufflePerformed === "boolean")
      context.shufflePerformed = legalAction.payload.shufflePerformed;
    if (typeof legalAction.payload.testSpinRunStarted === "boolean")
      context.testSpinRunStarted = legalAction.payload.testSpinRunStarted;
    if (typeof legalAction.payload.returnedToStack === "boolean")
      context.returnedToStack = legalAction.payload.returnedToStack;
    if (typeof legalAction.payload.penaltyAmount === "number")
      context.penaltyAmount = legalAction.payload.penaltyAmount;
    if (typeof legalAction.payload.penaltyCreditsPaid === "number")
      context.penaltyCreditsPaid = legalAction.payload.penaltyCreditsPaid;
    for (const key of [
      "sourceTrashed",
      "shuffled",
      "installed",
      "installDeferredForMemory",
      "muTrashChoiceOpened",
      "muTrashChoiceResolved",
    ]) {
      const value = legalAction.payload[key];
      if (typeof value === "boolean") context[key] = value;
    }
    if (typeof legalAction.payload.installBlockedReason === "string")
      context.installBlockedReason = legalAction.payload.installBlockedReason;
    for (const key of [
      "installCostPaid",
      "runnerInstallNormalCreditsPaid",
      "runnerInstallHostedCreditsPaid",
      "runnerInstallRecurringCreditsPaid",
      "runnerInstallTemporaryCreditsPaid",
      "runnerMemoryUsedAfter",
      "muShortfall",
      "trashedForMemoryCount",
    ]) {
      const value = legalAction.payload[key];
      if (typeof value === "number") context[key] = value;
    }
    if (typeof legalAction.payload.trashedForMemoryDefinitionIds === "string")
      context.trashedForMemoryDefinitionIds =
        legalAction.payload.trashedForMemoryDefinitionIds;
    if (
      typeof legalAction.payload.runnerInstallPaymentSourceDefinitionIds ===
      "string"
    )
      context.runnerInstallPaymentSourceDefinitionIds =
        legalAction.payload.runnerInstallPaymentSourceDefinitionIds;
    if (typeof legalAction.payload.trashedCardDefinitionIds === "string")
      context.trashedCardDefinitionIds =
        legalAction.payload.trashedCardDefinitionIds;
    if (typeof legalAction.payload.returnedCount === "number")
      context.returnedCount = legalAction.payload.returnedCount;
    if (typeof legalAction.payload.returnedCardDefinitionIds === "string")
      context.returnedCardDefinitionIds =
        legalAction.payload.returnedCardDefinitionIds;
    if (typeof legalAction.payload.archivesRevealCount === "number")
      context.archivesRevealCount = legalAction.payload.archivesRevealCount;
    if (typeof legalAction.payload.archivesRevealDefinitionIds === "string")
      context.archivesRevealDefinitionIds =
        legalAction.payload.archivesRevealDefinitionIds;
    if (typeof legalAction.payload.archivesRevealTitles === "string")
      context.archivesRevealTitles = legalAction.payload.archivesRevealTitles;
    if (
      typeof legalAction.payload.archivesRevealAgendaDefinitionIds === "string"
    )
      context.archivesRevealAgendaDefinitionIds =
        legalAction.payload.archivesRevealAgendaDefinitionIds;
    if (typeof legalAction.payload.revealedCount === "number")
      context.revealedCount = legalAction.payload.revealedCount;
    if (typeof legalAction.payload.revealedAgendaDefinitionIds === "string")
      context.revealedAgendaDefinitionIds =
        legalAction.payload.revealedAgendaDefinitionIds;
    if (typeof legalAction.payload.publicRevealTitles === "string")
      context.publicRevealTitles = legalAction.payload.publicRevealTitles;
    if (typeof legalAction.payload.sourceTitle === "string")
      context.sourceTitle = legalAction.payload.sourceTitle;
    if (typeof legalAction.payload.hqCardCount === "number")
      context.hqCardCount = legalAction.payload.hqCardCount;
    if (typeof legalAction.payload.drawnCount === "number")
      context.drawnCount = legalAction.payload.drawnCount;
    if (typeof legalAction.payload.shownCount === "number")
      context.shownCount = legalAction.payload.shownCount;
    if (typeof legalAction.payload.shuffledIntoRndCount === "number")
      context.shuffledIntoRndCount = legalAction.payload.shuffledIntoRndCount;
    if (typeof legalAction.payload.combinedAgendaPoints === "number")
      context.combinedAgendaPoints = legalAction.payload.combinedAgendaPoints;
    if (typeof legalAction.payload.corpDrawnCount === "number")
      context.corpDrawnCount = legalAction.payload.corpDrawnCount;
    if (typeof legalAction.payload.randomDrawRecordPurpose === "string")
      context.randomDrawRecordPurpose =
        legalAction.payload.randomDrawRecordPurpose;
    if (typeof legalAction.payload.randomCounterAfter === "number")
      context.randomCounterAfter = legalAction.payload.randomCounterAfter;
    if (legalAction.payload.oncePerRunConsumed === true)
      context.oncePerRunConsumed = true;
    if (typeof legalAction.payload.publicRevealDefinitionIds === "string")
      context.publicRevealDefinitionIds =
        legalAction.payload.publicRevealDefinitionIds;
    if (typeof legalAction.payload.exposedCardInstanceIds === "string")
      context.exposedCardInstanceIds =
        legalAction.payload.exposedCardInstanceIds.split(",")
          .filter(Boolean).map((id) => publicInstallationOf(state, id)).join(",");
    if (typeof legalAction.payload.shownCardDefinitionIds === "string")
      context.shownCardDefinitionIds =
        legalAction.payload.shownCardDefinitionIds;
    if (typeof legalAction.payload.exposedServerIds === "string")
      context.exposedServerIds = legalAction.payload.exposedServerIds;
    if (typeof legalAction.payload.exposedPositionKeys === "string")
      context.exposedPositionKeys = legalAction.payload.exposedPositionKeys;
    if (typeof legalAction.payload.exposedServerLabels === "string")
      context.exposedServerLabels = legalAction.payload.exposedServerLabels;
    if (typeof legalAction.payload.exposedServerLabel === "string")
      context.exposedServerLabel = legalAction.payload.exposedServerLabel;
    if (
      legalAction.payload.exposedArea === "root" ||
      legalAction.payload.exposedArea === "ice"
    )
      context.exposedArea = legalAction.payload.exposedArea;
    if (
      typeof legalAction.payload.exposedIndex === "number" &&
      Number.isInteger(legalAction.payload.exposedIndex) &&
      legalAction.payload.exposedIndex >= 0
    )
      context.exposedIndex = legalAction.payload.exposedIndex;
    if (typeof legalAction.payload.targetCardDefinitionIds === "string")
      context.targetCardDefinitionIds =
        legalAction.payload.targetCardDefinitionIds;
    context.redactedKind = "hidden_zone";
  }
}
