import { isCorpRootZone } from "../../mechanics/corp-root-zone";
import {
  isCardDefinitionId,
  isRunId,
  isRemoteServerId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type PublicEventPayload,
} from "@netgrid/shared";
import { publicServerLabel } from "../view/server-view";
import type { RunPaymentAction } from "../payment/run-credit-receipt";
import type { PublicContextForActionDependencies } from "./public-context-dependencies";

// This result can also be attached to a completed Corp rez allocation.
export function applyPublicRunPaymentContext(
  state: GameState,
  action: RunPaymentAction,
  context: Record<string, unknown>,
): void {
  if (action.runCreditPayments) context.runCreditPayments = action.runCreditPayments;
  const p = action.payload;
  if (p?.encounterTaxForFutureIce === undefined) return;
  context.result = state.run ? "continued" : "ended";
  if (action.type === "continue_run" && p.encounterTaxServerId !== undefined)
    context.serverId = p.encounterTaxServerId;
  for (const key of [
    "encounterTaxServerId",
    "encounterTaxForFutureIce",
    "encounterTaxPaid",
    "encounterTaxSource",
    "targetIceDefinitionId",
  ]) {
    if (p[key] !== undefined) context[key] = p[key];
  }
}

export function applyPublicRunStartAndAccessContext(
  state: GameState,
  legalAction: LegalAction & Pick<PublicEventPayload, "runStartReorderWindow" | "runStartReorder">,
  context: Record<string, unknown>,
  cardId: CardInstanceId | undefined,
  deps: Pick<
    PublicContextForActionDependencies,
    "v1915InstalledAccessBonus" | "runnerHqAccessBonus"
  >,
): void {
  const p = legalAction.payload;
  const rewind = legalAction.rezzedIceRewind;
  if (rewind) {
    const { runId, serverId, sourceDefinitionId, sourcePosition, die, stage } = rewind;
    const binding = {
      runId, serverId, sourceDefinitionId, die,
      sourcePosition: sourcePosition.kind === "temporary"
        ? { kind: "temporary" as const }
        : { kind: "installed" as const, iceIndex: sourcePosition.iceIndex },
    };
    if (stage === "miss") context.rezzedIceRewind = { ...binding, stage };
    else {
      const { choiceId, choiceStateVersion, target } = rewind;
      context.rezzedIceRewind = {
        ...binding, stage, choiceId, choiceStateVersion,
        target: target.kind === "no_installed_ice" ? { kind: target.kind } : {
          kind: target.kind, iceIndex: target.iceIndex,
          ...(target.definitionId !== undefined ? { definitionId: target.definitionId } : {}),
        },
        ...(stage === "resolved" ? { outcome: rewind.outcome } : {}),
      };
    }
  }
  if (p?.rezzedIceRewindChoice === "jack_out" ||
      p?.rezzedIceRewindChoice === "resume_from_rezzed_ice_back")
    context.rezzedIceRewindChoice = p.rezzedIceRewindChoice;
  if (legalAction.runStartReorderWindow) {
    const { runId, serverId, decision, iceCount, sources } = legalAction.runStartReorderWindow;
    context.runStartReorderWindow = {
      runId, serverId, decision, iceCount,
      sources: sources.map(({ sourceDefinitionId, sourceRootPosition }) =>
        ({ sourceDefinitionId, sourceRootPosition })),
    } satisfies PublicEventPayload["runStartReorderWindow"];
  }
  if (legalAction.runStartReorder) {
    const { runId, serverId, stage, iceCount, sourceDefinitionId, sourceRootPosition } =
      legalAction.runStartReorder;
    context.runStartReorder = {
      runId, serverId, stage, iceCount, sourceDefinitionId, sourceRootPosition,
    } satisfies PublicEventPayload["runStartReorder"];
  }
  if (legalAction.type === "jack_out" && p?.runnerCostPenaltySupportWindowOpened === true) {
    if (!state.run) throw Error("jack_out_funding_without_run");
    context.serverId = state.run.attackedServerId;
    context.serverLabel = publicServerLabel(state, state.run.attackedServerId);
  }
  if (
    p?.startOfRunRedirectDecision === "apply" ||
    ((p?.startOfRunRedirectWindowOpened === true ||
      p?.startOfRunRedirectDecision === "pass") &&
      typeof p.redirectSourceDefinitionIds === "string" &&
      p.redirectSourceDefinitionIds.length > 0)
  ) {
    if (!isRunId(p.runStartRedirectRunId)) throw Error("public_run_redirect_run_missing");
    context.runStartRedirectRunId = p.runStartRedirectRunId;
    context.originalServerId = p.originalServerId;
    context.originalServerLabel = publicServerLabel(state, p.originalServerId);
    for (const key of [
      "startOfRunRedirectWindowOpened",
      "startOfRunRedirectDecision",
      "redirectSourceDefinitionIds",
    ])
      if (p[key] !== undefined) context[key] = p[key];
    if (p.startOfRunRedirectDecision === "apply") {
      if (!isCardDefinitionId(p.runStartRedirectSourceDefinitionId))
        throw Error("public_run_redirect_source_missing");
      context.runStartRedirectSourceDefinitionId = p.runStartRedirectSourceDefinitionId;
      context.sourceDefinitionId = p.sourceDefinitionId;
      context.selectedServerId = p.redirectedServerId;
      context.selectedServerLabel = publicServerLabel(state, p.redirectedServerId);
      context.paidCredits = p.paidCredits;
    }
  }
  if (p?.runnerEndRunPairReceipt !== undefined || p?.runnerEndRunPairCompleted === true) {
    if (!isCardDefinitionId(p.runnerEndRunPairSourceDefinitionId))
      throw Error("public_runner_end_run_pair_source_unbound");
    for (const key of [
      "runnerEndRunPairSourceDefinitionId", "runnerEndRunPairReceipt",
      "runnerEndRunPairPrice", "runnerEndRunPairOrdinal", "runnerEndRunPairStarted", "runnerEndRunPairRunSuccessful",
      "runnerEndRunPairResultServerId", "runnerEndRunPairLaunchServerId", "runnerEndRunPairRunId",
      "runnerEndRunPairCompleted", "runnerEndRunPairBlocked",
      "runnerEndRunPairSuccessfulRuns", "runnerEndRunPairDebtAdded", "runnerEndRunPairTurnClosed",
    ] as const)
      if (p[key] !== undefined) context[key] = p[key];
  }

  if (p?.counterSabotageStep !== undefined) {
    if (
      !isCardDefinitionId(p.sourceDefinitionId) ||
      typeof p.serverId !== "string"
    )
      throw Error("public_counter_sabotage_source_unbound");
    context.sourceDefinitionId = p.sourceDefinitionId;
    context.serverId = p.serverId;
    context.serverLabel = publicServerLabel(state, p.serverId);
    for (const key of [
      "counterSabotageStep",
      "counterSabotageAmount",
      "counterSabotageCreditsPaid",
      "counterSabotageIceDefinitionId",
      "accessSkipped",
    ] as const)
      if (p[key] !== undefined) context[key] = p[key];
  }

  if (
    p?.printedSubroutineDrawChoiceOpened === true ||
    typeof p?.printedSubroutineDrawDeclined === "boolean"
  ) {
    if (!isCardDefinitionId(p.sourceDefinitionId))
      throw Error("public_printed_draw_source_unbound");
    context.sourceDefinitionId = p.sourceDefinitionId;
    for (const key of [
      "printedSubroutineDrawChoiceOpened",
      "printedSubroutineDrawDeclined",
      "printedSubroutineDrawAmount",
      "printedSubroutineDrawSubroutineIndex",
    ])
      if (typeof p[key] === "boolean" || typeof p[key] === "number")
        context[key] = p[key];
  }
  if (p?.strengthCounterTransferStage || p?.strengthCounterSelfTrashed) {
    for (const key of [
      "strengthCounterTransferStage",
      "strengthCounterSourceDefinitionId",
      "strengthCounterTargetDefinitionId",
      "strengthCounterType",
      "strengthCounterAmount",
      "strengthCounterRemoved",
      "strengthCounterSelfTrashed",
      "strengthCounterTrashDefinitionId",
      "paidCredits",
      "futureActionDebtAdded",
    ]) {
      if (["number", "boolean", "string"].includes(typeof p[key]))
        context[key] = p[key];
    }
  }
  if (
    p?.creditAccessReplacementChoiceOpened === true ||
    p?.creditAccessReplacementDeclined === true ||
    (p?.accessReplacement === "optional_runner_gain_credits" &&
      p.accessSkipped === true)
  ) {
    const serverLabel = publicServerLabel(state, p.serverId);
    if (
      !isCardDefinitionId(p.sourceDefinitionId) ||
      typeof p.serverId !== "string" ||
      !serverLabel
    )
      throw Error("public_credit_access_replacement_unbound");
    context.sourceDefinitionId = p.sourceDefinitionId;
    context.serverId = p.serverId;
    context.serverLabel = serverLabel;
    for (const key of [
      "creditAccessReplacementChoiceOpened",
      "creditAccessReplacementAmount",
      "creditAccessReplacementDeclined",
      "accessReplacement",
      "accessSkipped",
      "gainedCredits",
    ])
      if (["number", "boolean", "string"].includes(typeof p[key]))
        context[key] = p[key];
  }
  if (
    legalAction.type === "access_card" &&
    cardId &&
    state.cardInstances[cardId]
  ) {
    const instance = state.cardInstances[cardId];
    if (!!instance && isCorpRootZone(instance.zone)) {
      const serverId = instance.zone.serverId;
      const server = state.corp.servers.find(
        (candidate) => candidate.id === serverId,
      );
      const index = server?.root.indexOf(cardId) ?? -1;
      if (server && index >= 0) {
        context.accessedCardPositionKey = `root:${index}`;
        context.accessedArea = "root";
        context.accessedIndex = index;
      }
    }
  }
  const prepaid = legalAction.runnerPrepaidRunQuote;
  if (prepaid) {
    const pending = state.runnerCostPenaltySupportWindow?.prepaidRunContinuation
      ?.sourceCardInstanceId === prepaid.sourceCardInstanceId;
    // The quote carries the declared target. Execution can redirect the run.
    const serverId = pending ? prepaid.targetServerId : p?.serverId;
    const serverLabel = publicServerLabel(state, serverId);
    if (
      legalAction.type !== "activated_card_ability" ||
      legalAction.side !== "runner" ||
      legalAction.source !== prepaid.sourceCardInstanceId ||
      !isCardDefinitionId(prepaid.sourceDefinitionId) ||
      !serverLabel
    )
      throw Error("public_prepaid_run_binding_missing");
    context.prepaidRunActivationPaid = prepaid.stage === "activation";
    context.prepaidRunPaymentPending = pending;
    context.sourceDefinitionId = prepaid.sourceDefinitionId;
    context.serverId = serverId;
    context.serverLabel = serverLabel;
  }
  if (legalAction.type === "start_run" && state.run) {
    context.serverId = state.run.attackedServerId;
    const runAccessCount = Math.max(1, Math.floor(state.run.accessCount ?? 1));
    const runInstalledAccessBonus =
      deps.v1915InstalledAccessBonus(state, state.run.attackedServerId) +
      (state.run.attackedServerId === "hq"
        ? deps.runnerHqAccessBonus(state)
        : 0);
    context.baseAccessCount = Math.max(
      1,
      runAccessCount - runInstalledAccessBonus,
    );
    context.installedAccessBonus = runInstalledAccessBonus;
    context.effectiveAccessCount = runAccessCount;
  }
  for (const key of [
    "baseAccessCount",
    "installedAccessBonus",
    "effectiveAccessCount",
    "corpRezCostSurchargeAmount",
    "corpRezCostSurchargeAmountPerFort",
    "corpRezCostSurchargeSourceDefinitionId",
    "conditionalAccessBonusApplied",
    "additionalAccessCount",
    "runStartExposeChoice",
    "runStartExposeChoiceSourceDefinitionId",
    "runStartExposePaid",
    "runStartExposeSourceDefinitionId",
    "runStartExposeCreditsPaid",
    "runStartExposeCreditCost",
    "runStartExposeMinTargets",
    "runStartExposeMaxTargets",
    "accessIndex",
    "serverCardsAccessed",
    "serverCardsTotal",
    "installedUpgradesAccessed",
    "installedUpgradesTotal",
    "vacuumLinkDieRoll",
    "vacuumLinkRewindApplied",
    "vacuumLinkRewindRezzedIceBack",
    "vacuumLinkTargetIceIndex",
    "rezzedIceRewindDieRoll",
    "rezzedIceRewindApplied",
    "firstOutermostRewindDecision",
    "archivesIceHostedCount",
    "iceRedistributionMovedCount",
    "iceRedistributionRezDefinitionId",
    "iceRedistributionRezCredits",
    "archivesHostedIceBurnedDefinitionId",
    "rezzedIceRewindChoiceOpened",
    "rezzedIceRewindChoice",
    "rezzedIceRewindRezzedIceBack",
    "rezzedIceRewindTargetIceIndex",
    "temporaryDiscountedRunEndDerez",
    "derezzedCount",
    "runFortPassPass",
    "runRootRezPass",
    "runApproachRootRezPass",
    "highlighterCounterCount",
    "highlighterAccessBonus",
  ]) {
    const value = legalAction.payload?.[key];
    if (typeof value === "number" || typeof value === "boolean")
      context[key] = value;
  }
  for (const key of [
    "cyberpunkBreachSource",
    "cyberpunkBreachAccessBonus",
    "cyberpunkBreachFreeTrashes",
    "cyberpunkBreachTrashSource",
    "cyberpunkBreachTrashedDefinitionId",
  ] as const) {
    const value = legalAction.payload?.[key];
    if (typeof value === "number") context[key] = value;
  }
  for (const key of [
    "hqOperationReviewSource",
    "hqOperationReviewCount",
    "hqOperationReviewTrashed",
    "hqOperationReviewPaid",
  ] as const) {
    const value = legalAction.payload?.[key];
    if (typeof value === "number") context[key] = value;
  }
  for (const key of [
    "discardPriceHqSource",
    "discardPriceHqPaidDefinitionId",
    "discardPriceHqValue",
    "discardPriceHqCount",
    "discardPriceHqStage",
  ] as const) {
    const value = legalAction.payload?.[key];
    if (typeof value === "number" || typeof value === "string")
      context[key] = value;
  }
  for (const key of [
    "serverCardOrigin",
    "currentAccessGroup",
    "conditionalAccessBonusKind",
    "corpRezCostSurchargeKind",
  ]) {
    const value = legalAction.payload?.[key];
    if (typeof value === "string") context[key] = value;
  }
  if (
    typeof legalAction.payload?.installedAccessBonusSourceDefinitionIds ===
    "string"
  )
    context.installedAccessBonusSourceDefinitionIds =
      legalAction.payload.installedAccessBonusSourceDefinitionIds;
  if (
    legalAction.payload?.runStartExposeChoice === true ||
    typeof legalAction.payload?.runStartExposePaid === "boolean" ||
    typeof legalAction.payload?.conditionalAccessBonusApplied === "boolean"
  ) {
    const serverId = legalAction.payload?.serverId;
    const serverLabel = publicServerLabel(state, serverId);
    if (typeof serverId !== "string" || !serverLabel)
      throw new Error("public_run_outcome_binding_missing");
    context.serverId = serverId;
    context.serverLabel = serverLabel;
  }
  if (legalAction.payload?.runnerEventRun === true)
    context.runnerEventRun = true;
}

export function applyPublicSubroutineBreakContext(
  legalAction: LegalAction,
  context: Record<string, unknown>,
): void {
  if (
    legalAction.type === "break_subroutine" ||
    legalAction.type === "pump_breaker"
  ) {
    if (legalAction.payload?.breakerCreditsPaid !== undefined) {
      const payload = legalAction.payload;
      const keys = [
        "breakerCreditsPaid",
        "breakerHiddenHostedCreditsPaid",
        "breakerPoolCreditsPaid",
        "breakerTemporaryCreditsPaid",
        "breakerBadPublicityCreditsPaid",
      ] as const;
      for (const key of keys) {
        const value = payload[key];
        if (!Number.isSafeInteger(value) || Number(value) < 0)
          throw new Error("public_breaker_payment_amount_invalid");
        context[key] = value;
      }
      const ids = payload.breakerCreditSourceDefinitionIds;
      const amounts = payload.breakerCreditSourceAmounts;
      if (typeof ids !== "string" || typeof amounts !== "string")
        throw new Error("public_breaker_payment_sources_missing");
      const sourceIds = ids === "" ? [] : ids.split(",").map(Number);
      const sourceAmounts =
        amounts === "" ? [] : amounts.split(",").map(Number);
      if (
        sourceIds.length !== sourceAmounts.length ||
        !sourceIds.every(isCardDefinitionId) ||
        !sourceAmounts.every((n) => Number.isSafeInteger(n) && n > 0) ||
        sourceAmounts.reduce((sum, n) => sum + n, 0) +
          keys.slice(1).reduce((sum, key) => sum + Number(payload[key]), 0) !==
          payload.breakerCreditsPaid
      )
        throw new Error("public_breaker_payment_split_invalid");
      context.breakerCreditSourceDefinitionIds = ids;
      context.breakerCreditSourceAmounts = amounts;
    }
  }
  if (legalAction.type === "break_subroutine") {
    if (legalAction.payload?.cardImplementationMaintenanceSourceCost === true) {
      if (
        legalAction.payload.maintenanceSourceCardId !== legalAction.source ||
        !legalAction.costs.some(
          (cost) => cost.maintenanceSourceCardId === legalAction.source,
        )
      )
        throw new Error("public_breaker_maintenance_binding_invalid");
      context.breakerEnteredMaintenance = true;
    }
    if (legalAction.payload?.breakerTrashedAsCost === true) {
      if (
        !legalAction.costs.some(
          (cost) => cost.trashInstalledCardId === legalAction.source,
        )
      )
        throw Error("public_breaker_trash_cost_binding_invalid");
      context.breakerTrashedAsCost = true;
    }
    if (legalAction.subroutineIndexes)
      context.subroutineIndexes = legalAction.subroutineIndexes;
    const receipt = legalAction.breakCostReceipt;
    if (receipt) {
      if (
        !isRunId(receipt.runId) ||
        !isCardDefinitionId(receipt.iceDefinitionId) ||
        !(
          receipt.serverId === "hq" ||
          receipt.serverId === "rd" ||
          receipt.serverId === "archives" ||
          isRemoteServerId(receipt.serverId)
        ) ||
        (legalAction.payload?.targetIceDefinitionId !== undefined &&
          legalAction.payload.targetIceDefinitionId !==
            receipt.iceDefinitionId) ||
        receipt.subroutineCount !==
          (legalAction.subroutineIndexes?.length ?? 1) ||
        !Number.isSafeInteger(receipt.subroutineCount) ||
        receipt.subroutineCount <= 0 ||
        !Number.isSafeInteger(receipt.baseCredits) ||
        receipt.baseCredits < 0 ||
        receipt.sources.length === 0 ||
        !receipt.sources.every(
          (source) =>
            isCardDefinitionId(source.sourceDefinitionId) &&
            ["perSubroutine", "perActivation", "selected"].includes(
              source.scope,
            ) &&
            Number.isSafeInteger(source.credits) &&
            source.credits > 0 &&
            (source.scope !== "perSubroutine" ||
              source.credits % receipt.subroutineCount === 0),
        ) ||
        receipt.baseCredits +
          receipt.sources.reduce((sum, source) => sum + source.credits, 0) !==
          legalAction.payload?.breakerCreditsPaid
      )
        throw Error("public_break_cost_receipt_invalid");
      context.breakCostReceipt = receipt;
      const perSubroutine = receipt.sources.filter(
        (source) => source.scope === "perSubroutine",
      );
      if (perSubroutine.length) {
        context.breakSubroutineCostSourceDefinitionIds = perSubroutine
          .map((source) => source.sourceDefinitionId)
          .join(",");
        context.breakSubroutineCostPerSubroutine = perSubroutine.reduce(
          (sum, source) => sum + source.credits / receipt.subroutineCount,
          0,
        );
      }
    }
    for (const key of [
      "subroutineIndex",
      "targetIceDefinitionId",
      "targetIceTitle",
      "breakSubroutineBaseCost",
      "breakSubroutineAdditionalCost",
      "breakSubroutineTotalCost",
      "breakAbilityUseAdditionalCost",
      "breakAbilityUseCostSourceDefinitionIds",
      "breakSubroutineSelectedAdditionalCost",
      "breakSubroutineSelectedCostSourceDefinitionIds",
      "breakAllMatchingSubroutines",
      "breakerEndsRunAfterBreak",
      "breakerReturnedToGrip",
      "breakerDefinitionId",
      "breakerRemovedOnLeavingPlay",
      "randomBreakOutcomeKind",
      "randomBreakOutcomeRoll",
      "randomBreakOutcomeSuccess",
      "randomBreakOutcomeDamageAmount",
    ]) {
      const value = legalAction.payload?.[key];
      if (
        (key.startsWith("breakSubroutine") ||
          key.startsWith("breakAbilityUse")) &&
        legalAction.payload?.breakerCreditsPaid === undefined
      )
        continue;
      if (value !== undefined) context[key] = value;
    }
  }
}

export function applyPublicRunContinuationContext(
  state: GameState,
  legalAction: LegalAction & Pick<PublicEventPayload, "encounterStrengthRoll">,
  context: Record<string, unknown>,
): void {
  if (legalAction.encounterStrengthRoll)
    context.encounterStrengthRoll = legalAction.encounterStrengthRoll;
  if (typeof legalAction.payload?.hackCounterDecayTargetCount === "number")
    context.hackCounterDecayTargetCount =
      legalAction.payload.hackCounterDecayTargetCount;

  const payload = legalAction.payload;
  if (payload?.counterReserveEncounterDefinitionId !== undefined) {
    if (
      !isCardDefinitionId(payload.counterReserveEncounterDefinitionId) ||
      !Number.isSafeInteger(payload.counterReserveDiceCount) ||
      Number(payload.counterReserveDiceCount) < 0 ||
      typeof payload.counterReserveDiceResults !== "string" ||
      typeof payload.counterReserveDiceEndedRun !== "boolean"
    )
      throw Error("public_ice_reserve_roll_invalid");
    const results = payload.counterReserveDiceResults
      ? payload.counterReserveDiceResults.split(",")
      : [];
    if (
      results.length !== payload.counterReserveDiceCount ||
      results.some((value) => !/^[1-6]$/.test(value))
    )
      throw Error("public_ice_reserve_roll_count_invalid");
    context.counterReserveEncounterDefinitionId =
      payload.counterReserveEncounterDefinitionId;
    context.counterReserveDiceCount = payload.counterReserveDiceCount;
    context.counterReserveDiceResults = payload.counterReserveDiceResults;
    context.counterReserveDiceEndedRun = payload.counterReserveDiceEndedRun;
  }
  if (payload?.counterReserveDecayDefinitionId !== undefined) {
    if (
      !isCardDefinitionId(payload.counterReserveDecayDefinitionId) ||
      !Number.isSafeInteger(payload.counterReserveDecayRemoved) ||
      Number(payload.counterReserveDecayRemoved) < 0 ||
      !Number.isSafeInteger(payload.counterReserveDecayRemaining) ||
      Number(payload.counterReserveDecayRemaining) < 0 ||
      typeof payload.counterReserveDecayTrashed !== "boolean"
    )
      throw Error("public_ice_reserve_decay_invalid");
    context.counterReserveDecayDefinitionId =
      payload.counterReserveDecayDefinitionId;
    context.counterReserveDecayRemoved = payload.counterReserveDecayRemoved;
    context.counterReserveDecayRemaining = payload.counterReserveDecayRemaining;
    context.counterReserveDecayTrashed = payload.counterReserveDecayTrashed;
  }
  if (
    payload?.tagCreditOpenedSourceDefinitionId !== undefined ||
    payload?.tagCreditStatus !== undefined
  ) {
    for (const key of [
      "tagCreditOpenedSourceDefinitionId",
      "tagCreditSourceDefinitionId",
    ]) {
      const value = payload[key];
      if (value !== undefined) {
        if (!isCardDefinitionId(value))
          throw Error("public_tag_credit_source_invalid");
        context[key] = value;
      }
    }
    for (const key of [
      "tagCreditOfferedTags",
      "tagCreditOfferedCredits",
      "tagCreditReceivedTags",
      "tagCreditGainedCredits",
    ]) {
      const value = payload[key];
      if (value !== undefined) {
        if (!Number.isSafeInteger(value) || Number(value) < 0)
          throw Error("public_tag_credit_amount_invalid");
        context[key] = value;
      }
    }
    if (payload.tagCreditStatus !== undefined) {
      if (
        !isCardDefinitionId(payload.tagCreditSourceDefinitionId) ||
        !["declined", "pending", "received", "avoided"].includes(
          String(payload.tagCreditStatus),
        )
      )
        throw Error("public_tag_credit_result_invalid");
      context.tagCreditStatus = payload.tagCreditStatus;
    }
  }
  const rootChoice = state.pendingChoice;
  if (payload?.storedAccessLimitSourceDefinitionId !== undefined) {
    if (
      !isCardDefinitionId(payload.storedAccessLimitSourceDefinitionId) ||
      typeof payload.storedAccessLimitMaximum !== "number" ||
      !Number.isSafeInteger(payload.storedAccessLimitMaximum) ||
      payload.storedAccessLimitMaximum < 1 ||
      typeof payload.storedAccessLimitServerId !== "string"
    )
      throw Error("public_stored_access_limit_result_invalid");
    context.storedAccessLimitSourceDefinitionId =
      payload.storedAccessLimitSourceDefinitionId;
    context.storedAccessLimitMaximum = payload.storedAccessLimitMaximum;
    context.storedAccessLimitServerId = payload.storedAccessLimitServerId;
  }
  if (
    rootChoice?.source === "successful_run.tag_toll" &&
    rootChoice.stateVersion === state.stateVersion
  ) {
    const metadata = rootChoice.options[0]?.metadata;
    if (
      !isCardDefinitionId(rootChoice.sourceCardDefinitionId) ||
      typeof metadata?.creditCost !== "number" ||
      typeof metadata.amount !== "number" ||
      typeof metadata.targetServerId !== "string"
    )
      throw Error("public_tag_toll_source_missing");
    context.tagTollOpenedDefinitionId = rootChoice.sourceCardDefinitionId;
    context.tagTollOpenedServerId = metadata.targetServerId;
    context.tagTollCreditCost = metadata.creditCost;
    context.tagTollTagAmount = metadata.amount;
  }
  if (typeof payload?.tagTollStatus === "string") {
    if (!isCardDefinitionId(payload.tagTollSourceDefinitionId))
      throw Error("public_tag_toll_result_source_missing");
    for (const key of [
      "tagTollStatus",
      "tagTollSourceDefinitionId",
      "tagTollServerId",
      "tagTollCreditsPaid",
      "tagTollTagsRequested",
      "tagTollTagsAdded",
    ])
      if (payload[key] !== undefined) context[key] = payload[key];
  }
  if (
    rootChoice?.source === "successful_run.corp_root_to_hq" &&
    rootChoice.stateVersion === state.stateVersion
  ) {
    const server = rootChoice.options[0]?.metadata?.targetServerId;
    if (!isCardDefinitionId(rootChoice.sourceCardDefinitionId) || typeof server !== "string" || !server)
      throw Error("public_root_to_hq_source_missing");
    context.corpRootToHqOpenedDefinitionId = rootChoice.sourceCardDefinitionId;
    context.corpRootToHqOpenedServerId = server;
  }
  if (typeof payload?.corpRootToHqReturned === "boolean") {
    if (!isCardDefinitionId(payload.corpRootToHqSourceDefinitionId))
      throw Error("public_root_to_hq_result_source_missing");
    for (const key of [
      "corpRootToHqSourceDefinitionId",
      "corpRootToHqReturned",
      "corpRootToHqServerId",
      "corpRootToHqCreditsPaid",
      "corpRootToHqTargetPosition",
      "corpRootToHqTargetDefinitionId",
    ])
      if (payload[key] !== undefined) context[key] = payload[key];
  }
  if (payload?.temporaryEncounterTrashed === true) {
    if (!isCardDefinitionId(payload.temporaryIceDefinitionId))
      throw Error("public_temporary_encounter_cleanup_binding_missing");
    context.temporaryEncounterTrashed = true;
    context.temporaryIceDefinitionId = payload.temporaryIceDefinitionId;
    if (payload.successfulRunFinalizedAfterIntervention === true) {
      if (!isCardDefinitionId(payload.sourceDefinitionId))
        throw Error("public_temporary_encounter_source_missing");
      context.sourceDefinitionId = payload.sourceDefinitionId;
      context.successfulRunFinalizedAfterIntervention = true;
    }
  }
  if (payload?.encounterInstalledCardValue !== undefined) {
    if (
      !isCardDefinitionId(payload.encounterInstalledCardSourceDefinitionId) ||
      !Number.isSafeInteger(payload.encounterInstalledCardCount) ||
      Number(payload.encounterInstalledCardCount) < 0 ||
      !Number.isSafeInteger(payload.encounterInstalledCardValue) ||
      Number(payload.encounterInstalledCardValue) < 0
    )
      throw Error("public_encounter_installed_card_snapshot_invalid");
    if (payload.secretSpendGuessRunAutoPassedIce === true)
      context.secretSpendGuessRunAutoPassedIce = true;
    for (const key of [
      "encounterInstalledCardSourceDefinitionId",
      "encounterInstalledCardCount",
      "encounterInstalledCardValue",
    ])
      context[key] = payload[key]!;
  }
  if (payload?.encounterAgendaSubroutineCount !== undefined) {
    const ids = String(payload.encounterAgendaSourceDefinitionIds)
      .split(",")
      .map(Number);
    if (
      !isCardDefinitionId(payload.encounterAgendaTargetDefinitionId) ||
      ids.length !== payload.encounterAgendaSubroutineCount ||
      !ids.length ||
      ids.some((id) => !isCardDefinitionId(id))
    )
      throw Error("public_scored_encounter_subroutine_binding_invalid");
    context.encounterAgendaSourceDefinitionIds = ids.join(",");
    context.encounterAgendaTargetDefinitionId =
      payload.encounterAgendaTargetDefinitionId;
    context.encounterAgendaSubroutineCount = ids.length;
  }
  if (
    payload?.encounterAugmentationOpened === true ||
    typeof payload?.encounterAugmentationAccepted === "boolean"
  ) {
    if (!isCardDefinitionId(payload.encounterAugmentationSourceDefinitionId))
      throw Error("public_encounter_augmentation_source_missing");
    for (const key of [
      "sourceDefinitionId",
      "encounterAugmentationSourceDefinitionId",
      "encounterAugmentationOpened",
      "encounterAugmentationAccepted",
      "encounterAugmentationCounterAmount",
      "encounterAugmentationCounterTotal",
      "encounterAugmentationKind",
      "encounterAugmentationStrength",
      "encounterAugmentationDelayedCounterAmount",
    ])
      if (payload[key] !== undefined) context[key] = payload[key];
  }
  if (
    payload?.subroutineModeChoiceOpened === true ||
    typeof payload?.subroutineModeSelected === "string" ||
    (legalAction.type === "resolve_choice" &&
      typeof payload?.payOrEndRunSubroutinePayment === "number")
  ) {
    if (
      !isCardDefinitionId(payload.sourceDefinitionId) ||
      typeof payload.subroutineIndex !== "number" ||
      !Number.isSafeInteger(payload.subroutineIndex) ||
      payload.subroutineIndex < 0
    )
      throw new Error("public_subroutine_mode_binding_missing");
    // Only public mode/result facts; Choice option labels are never copied.
    for (const key of [
      "sourceDefinitionId",
      "subroutineIndex",
      "subroutineModeChoiceOpened",
      "subroutineModeSelected",
      "enteredMaintenance",
      "subroutinePaymentRequired",
      "payOrEndRunSubroutinePayment",
    ]) {
      const value = payload[key];
      if (value !== undefined) context[key] = value;
    }
  }
  if (
    legalAction.type === "jack_out" &&
    legalAction.payload?.runnerCostPenaltySupportWindowOpened !== true
  ) {
    if (typeof legalAction.payload?.serverId === "string")
      context.serverId = legalAction.payload.serverId;
    if (typeof legalAction.payload?.jackOutIcePosition === "number")
      context.jackOutIcePosition = legalAction.payload.jackOutIcePosition;
    if (legalAction.payload?.jackOutBeforeAccess === true)
      context.jackOutBeforeAccess = true;
  }
  if (legalAction.type === "continue_run") {
    context.result = state.run ? "continued" : "ended";
    if (state.run) {
      context.serverId = state.run.attackedServerId;
      // While the Corp chooses, the current ICE is still the source.
      if (legalAction.payload?.deflectorChoiceOpened !== true) {
        if (state.run.position.kind === "ice") {
          context.runDestination = "ice";
          context.runDestinationIcePosition = state.run.position.iceIndex + 1;
        } else {
          context.runDestination = "root";
        }
      }
      const attackedServerLabel = publicServerLabel(
        state,
        state.run.attackedServerId,
      );
      if (attackedServerLabel) context.serverLabel = attackedServerLabel;
    }
    if (typeof legalAction.payload?.trashedCardDefinitionId === "number")
      context.trashedCardDefinitionId =
        legalAction.payload.trashedCardDefinitionId;
    if (typeof legalAction.payload?.trashedCardType === "string")
      context.trashedCardType = legalAction.payload.trashedCardType;
    if (typeof legalAction.payload?.trashedCount === "number")
      context.trashedCount = legalAction.payload.trashedCount;
    if (legalAction.payload?.encounterContinue === true) {
      context.encounterContinue = true;
      context.unbrokenSubroutineCount =
        legalAction.payload.unbrokenSubroutineCount;
      context.encounterWillEndRun = legalAction.payload.encounterWillEndRun;
    }
    if (
      legalAction.payload?.corpPostPassIceAbility === "return_passed_ice_to_hq"
    ) {
      context.corpPostPassIceAbility = "return_passed_ice_to_hq";
      for (const key of [
        "sourceDefinitionId",
        "passedIceDefinitionId",
        "serverLabel",
        "decision",
        "paymentAmount",
        "paidCredits",
        "returnedToHq",
        "returnedCardDefinitionId",
        "gainCredits",
        "gainedCredits",
        "corpCreditsAfter",
      ]) {
        const value = legalAction.payload?.[key];
        if (value !== undefined) context[key] = value;
      }
    }
    if (
      legalAction.payload?.postPassFutureStrengthAbility ===
      "cancel_future_ice_strength_bonus"
    ) {
      for (const key of [
        "postPassFutureStrengthAbility",
        "sourceDefinitionId",
        "passedIceDefinitionId",
        "serverLabel",
        "decision",
        "paymentAmount",
        "paidCredits",
        "strengthBonusAmount",
        "futureEncounterIceStrengthBonus",
        "runnerCreditsAfter",
      ]) {
        const value = legalAction.payload?.[key];
        if (value !== undefined) context[key] = value;
      }
    }
    for (const key of [
      "unsuccessfulRunCorpCreditBonus",
      "corpCreditsGained",
      "corpCreditsAfter",
      "jackOutAdditionalCost",
      "temporaryTraceCredits",
      "temporaryTraceCreditsReturned",
      "temporaryTraceCreditsSourceDefinitionId",
      "temporaryCreditsReturned",
    ]) {
      const value = legalAction.payload?.[key];
      if (value !== undefined) context[key] = value;
    }
    if (legalAction.payload?.bartmossPostEncounterChecked === true) {
      context.bartmossPostEncounterChecked = true;
      context.bartmossPostEncounterOutcomes =
        legalAction.payload.bartmossPostEncounterOutcomes;
    }
  }
}
