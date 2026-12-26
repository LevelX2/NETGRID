import { applyPublicRezStateCostContext } from "./public-rez-state-cost-context";
import { applyPublicCorpResourceTrashContext } from "./public-corp-resource-trash-context";
import {
  isCardDefinitionId,
  isRandomPurposeCode,
  type LegalAction,
  type PublicEventPayload,
} from "@netgrid/shared";
import { applyPublicRunStartIceMoveContext } from "./public-run-start-ice-move-context";
import { applyPublicRunStartIceStrengthContext } from "./public-run-start-ice-strength-context";

export function applyPublicCardAbilityContext(
  legalAction: LegalAction,
  context: Record<string, unknown>,
): void {
  if (
    legalAction.type === "resolve_choice" &&
    legalAction.side === "runner" &&
    typeof legalAction.payload?.corpDeferredScoreBonus === "number" &&
    legalAction.payload.corpDeferredScoreBonus > 0
  )
    context.corpDeferredScoreBonus = legalAction.payload.corpDeferredScoreBonus;
  applyPublicRunStartIceMoveContext(legalAction, context);
  applyPublicRunStartIceStrengthContext(legalAction, context);
  applyPublicRezStateCostContext(legalAction, context);
  applyPublicCorpResourceTrashContext(legalAction, context);
  const shell = legalAction.payload;
  if (
    shell?.counterType === "shell" &&
    isCardDefinitionId(shell.sourceDefinitionId) &&
    isCardDefinitionId(shell.targetCardDefinitionId)
  ) {
    if (
      typeof shell.delayedInstallSubtype === "string" &&
      shell.delayedInstallInstalledTarget === true
    ) {
      context.delayedInstallSubtype = shell.delayedInstallSubtype;
      context.sourceDefinitionId = shell.sourceDefinitionId;
      context.targetCardDefinitionId = shell.targetCardDefinitionId;
    }
    if (shell.delayedInstallChoiceOpened === true) {
      context.delayedInstallChoiceOpened = true;
      context.sourceDefinitionId = shell.sourceDefinitionId;
      context.targetCardDefinitionId = shell.targetCardDefinitionId;
    }
  }
  if (
    legalAction.payload?.namedIceDerezSourceDefinitionId !== undefined ||
    legalAction.payload?.namedIceRezOpenedSourceDefinitionId !== undefined ||
    legalAction.payload?.namedIceRezResolvedSourceDefinitionId !== undefined
  ) {
    for (const key of [
      "namedIceDerezSourceDefinitionId",
      "namedIceDerezAdditionalCredits",
      "namedIceDerezCreditsPaidTotal",
      "namedIceDerezReceiptsJson",
      "namedIceRezOpenedSourceDefinitionId",
      "namedIceRezOpenedTargetDefinitionId",
      "namedIceRezOpenedServerId",
      "namedIceRezOpenedPosition",
      "namedIceRezResolvedSourceDefinitionId",
      "namedIceRezResolvedTargetDefinitionId",
      "namedIceRezResolvedServerId",
      "namedIceRezResolvedPosition",
      "namedIceRezResolved",
      "namedIceRezCreditsPaid",
    ] as const) {
      const value = legalAction.payload[key];
      if (value !== undefined) context[key] = value;
    }
  }

  if (
    isCardDefinitionId(
      legalAction.payload?.runnerTemporaryConnectionSourceDefinitionId,
    )
  ) {
    for (const key of [
      "runnerTemporaryConnectionSourceDefinitionId",
      "runnerTemporaryConnectionInstallResolved",
      "runnerTemporaryConnectionInstalled",
      "runnerTemporaryConnectionDefinitionId",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  }
  if (
    typeof legalAction.payload?.runnerTemporaryConnectionReturnsJson ===
    "string"
  )
    context.runnerTemporaryConnectionReturnsJson =
      legalAction.payload.runnerTemporaryConnectionReturnsJson;

  if (
    legalAction.type === "score_agenda" &&
    legalAction.side === "corp" &&
    typeof legalAction.payload?.sameTitleScorePreviouslyScored === "boolean"
  )
    for (const key of [
      "sameTitleScoreDifficultySourceDefinitionIds",
      "sameTitleScoreDifficultyIncrease",
      "sameTitleScorePreviouslyScored",
      "sameTitleScoreActualRequirement",
    ] as const)
      context[key] = legalAction.payload[key];
  if (
    legalAction.type === "score_agenda" &&
    legalAction.side === "corp" &&
    typeof legalAction.payload?.corpAgendaPointsAtScore === "number" &&
    typeof legalAction.payload.corpScoredAssetAgenda === "boolean"
  ) {
    context.corpAgendaPointsAtScore =
      legalAction.payload.corpAgendaPointsAtScore;
    context.corpScoredAssetAgenda = legalAction.payload.corpScoredAssetAgenda;
  }
  if (
    legalAction.type === "play_event" &&
    legalAction.side === "runner" &&
    legalAction.payload?.runnerLastCorpScorePayout === true
  ) {
    context.runnerLastCorpScorePayout = true;
    context.runnerLastCorpScoredPoints =
      legalAction.payload.runnerLastCorpScoredPoints;
    context.runnerLastCorpScorePayoutCredits =
      legalAction.payload.runnerLastCorpScorePayoutCredits;
  }

  if (
    isCardDefinitionId(legalAction.payload?.runnerRecombinedSourceDefinitionId)
  ) {
    for (const key of [
      "runnerRecombinedSourceDefinitionId",
      "runnerRecombinedUninstalledDefinitionIds",
      "runnerRecombinedUninstalledCount",
      "runnerRecombinedInstallResolved",
      "runnerRecombinedInstalled",
      "runnerRecombinedReserveSpent",
      "runnerRecombinedReserveReturned",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  }
  if (
    isCardDefinitionId(legalAction.payload?.badPublicityTradeSourceDefinitionId)
  ) {
    for (const key of [
      "badPublicityTradeSourceDefinitionId",
      "badPublicityTradeMode",
      "badPublicityTradeResolved",
      "badPublicityTradeRemoved",
      "badPublicityTradeAgendaPaid",
      "badPublicityTradeCreditsGained",
      "corpBadPublicityAfter",
      "actionDebtAdded",
      "corpActionDebtTotalAfter",
    ] as const) {
      const value = legalAction.payload?.[key];
      if (value !== undefined) context[key] = value;
    }
  }
  for (const key of [
    "runnerConsecutiveProgramInstallGrantSourceDefinitionId",
    "runnerEndProgramReturnSourceDefinitionId",
    "runnerEndProgramReturnedDefinitionId",
  ] as const)
    if (isCardDefinitionId(legalAction.payload?.[key]))
      context[key] = legalAction.payload![key];
  if (typeof legalAction.payload?.runnerEndTurnActionsForgone === "number")
    context.runnerEndTurnActionsForgone = legalAction.payload.runnerEndTurnActionsForgone;
  if (typeof legalAction.payload?.runnerEndProgramRollReceiptsJson === "string")
    context.runnerEndProgramRollReceiptsJson =
      legalAction.payload.runnerEndProgramRollReceiptsJson;
  for (const key of ["runnerCentralRunCreditBanksPaidJson", "runnerCentralRunCreditBanksExpiredJson"] as const) {
    const receipt = legalAction.payload?.[key];
    if (typeof receipt === "string") context[key] = receipt;
  }
  if (legalAction.payload?.runnerEndProgramReturned === true)
    context.runnerEndProgramReturned = true;
  if (
    legalAction.payload?.traceBidsRevealed === true &&
    isCardDefinitionId(
      legalAction.payload.traceBaseLinkDieSourceDefinitionId,
    ) &&
    typeof legalAction.payload.traceBaseLinkDieResult === "number"
  ) {
    context.traceBaseLinkDieSourceDefinitionId =
      legalAction.payload.traceBaseLinkDieSourceDefinitionId;
    context.traceBaseLinkDieResult = legalAction.payload.traceBaseLinkDieResult;
  }
  if (
    isCardDefinitionId(
      legalAction.payload?.runnerHardwareReserveRollSourceDefinitionId,
    )
  ) {
    for (const key of [
      "runnerHardwareReserveRollSourceDefinitionId",
      "runnerHardwareReserveRollDeclined",
      "runnerHardwareReserveRollDie",
      "runnerHardwareReserveCreditsLoaded",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  }
  if (
    typeof legalAction.payload?.runnerHardwareReserveCreditsExpiredJson ===
    "string"
  )
    context.runnerHardwareReserveCreditsExpiredJson =
      legalAction.payload.runnerHardwareReserveCreditsExpiredJson;

  if (
    legalAction.payload?.concealedRunnerResourceExposed === true &&
    isCardDefinitionId(legalAction.payload.sourceDefinitionId) &&
    isCardDefinitionId(legalAction.payload.publicRevealDefinitionId)
  ) {
    context.concealedRunnerResourceExposed = true;
    context.concealedRunnerResourceExposureSourceDefinitionId =
      legalAction.payload.sourceDefinitionId;
    context.publicRevealDefinitionId =
      legalAction.payload.publicRevealDefinitionId;
    context.hiddenResourceSlotId = legalAction.payload.hiddenResourceSlotId;
  }
  if (
    legalAction.payload?.scopedFortExposureResolved === true &&
    isCardDefinitionId(legalAction.payload.sourceDefinitionId)
  ) {
    context.scopedFortExposureResolved = true;
    context.scopedFortExposureSourceDefinitionId =
      legalAction.payload.sourceDefinitionId;
    context.scopedFortExposureCount = legalAction.payload.revealedCount;
    context.publicRevealDefinitionIds =
      legalAction.payload.publicRevealDefinitionIds;
    context.exposedServerIds = legalAction.payload.exposedServerIds;
    context.exposedPositionKeys = legalAction.payload.exposedPositionKeys;
  }
  if (
    legalAction.payload?.runStartSelfIceMoved === true &&
    isCardDefinitionId(legalAction.payload.runStartSelfIceSourceDefinitionId)
  ) {
    for (const key of [
      "runStartSelfIceMoved",
      "runStartSelfIceSourceDefinitionId",
      "runStartSelfIceFromFort",
      "runStartSelfIceToFort",
      "runStartSelfIceFromPosition",
      "runStartSelfIceToPosition",
      "runStartSelfIceRevealed",
    ] as const)
      context[key] = legalAction.payload[key];
  }
  if (
    isCardDefinitionId(legalAction.payload?.installedIceSwapSourceDefinitionId)
  ) {
    for (const key of [
      "installedIceSwapSourceDefinitionId",
      "installedIceSwapFromFort",
      "installedIceSwapSecondFort",
      "installedIceSwapFromPosition",
      "installedIceSwapSecondPosition",
    ] as const)
      context[key] = legalAction.payload[key];
  }
  if (
    isCardDefinitionId(legalAction.payload?.installedIceSwapRezDefinitionId)
  ) {
    context.installedIceSwapRezDefinitionId =
      legalAction.payload.installedIceSwapRezDefinitionId;
    context.installedIceSwapRezPaid =
      legalAction.payload.installedIceSwapRezPaid;
  }
  if (
    typeof legalAction.payload?.printedFortAdvanceResolved === "boolean" &&
    isCardDefinitionId(legalAction.payload.printedFortAdvanceSourceDefinitionId)
  ) {
    context.printedFortAdvanceResolved =
      legalAction.payload.printedFortAdvanceResolved;
    context.printedFortAdvanceSourceDefinitionId =
      legalAction.payload.printedFortAdvanceSourceDefinitionId;
  }
  if (
    legalAction.payload?.selectedIceKeywordApplied === true &&
    isCardDefinitionId(
      legalAction.payload.selectedIceKeywordSourceDefinitionId,
    ) &&
    isCardDefinitionId(
      legalAction.payload.selectedIceKeywordTargetDefinitionId,
    ) &&
    typeof legalAction.payload.selectedSubtype === "string"
  ) {
    context.selectedIceKeywordApplied = true;
    context.selectedIceKeywordSourceDefinitionId =
      legalAction.payload.selectedIceKeywordSourceDefinitionId;
    context.selectedIceKeywordTargetDefinitionId =
      legalAction.payload.selectedIceKeywordTargetDefinitionId;
    context.selectedIceKeyword = legalAction.payload.selectedSubtype;
  }
  if (
    legalAction.payload?.convertedIceSubtypeApplied === true &&
    isCardDefinitionId(legalAction.payload.sourceDefinitionId) &&
    isCardDefinitionId(legalAction.payload.targetIceDefinitionId)
  ) {
    context.convertedIceSubtypeApplied = true;
    context.convertedIceSubtypeFrom =
      legalAction.payload.convertedIceSubtypeFrom;
    context.convertedIceSubtypeTo = legalAction.payload.convertedIceSubtypeTo;
    context.convertedIceSubtypeSourceDefinitionId =
      legalAction.payload.sourceDefinitionId;
    context.convertedIceSubtypeTargetDefinitionId =
      legalAction.payload.targetIceDefinitionId;
  }
  if (
    isCardDefinitionId(
      legalAction.payload?.fullyBrokenIcePassCreditSourceDefinitionId,
    ) &&
    typeof legalAction.payload?.fullyBrokenIcePassCreditsGained === "number"
  ) {
    context.fullyBrokenIcePassCreditSourceDefinitionId =
      legalAction.payload.fullyBrokenIcePassCreditSourceDefinitionId;
    context.fullyBrokenIcePassCreditsGained =
      legalAction.payload.fullyBrokenIcePassCreditsGained;
  }
  if (
    typeof legalAction.payload?.iceEncounterSubtypeRolled === "string" &&
    isCardDefinitionId(
      legalAction.payload.iceEncounterSubtypeSourceDefinitionId,
    )
  ) {
    context.iceEncounterSubtypeRolled =
      legalAction.payload.iceEncounterSubtypeRolled;
    context.iceEncounterSubtypeSourceDefinitionId =
      legalAction.payload.iceEncounterSubtypeSourceDefinitionId;
    context.iceEncounterSubtypeDie = legalAction.payload.dieRoll;
  }
  if (legalAction.payload?.paidFortIceStrengthResolved === true) {
    for (const key of [
      "paidFortIceStrengthResolved",
      "paidFortIceStrengthSourceDefinitionId",
      "paidFortIceStrengthServerId",
      "paidFortIceStrengthCost",
      "paidFortIceStrengthAmount",
      "paidFortIceStrengthRunnerTurnSerial",
    ] as const)
      context[key] = legalAction.payload[key];
  }
  if (legalAction.payload?.runnerHardwareInstallGrantBought === true) {
    if (
      !isCardDefinitionId(
        legalAction.payload.runnerHardwareInstallGrantSourceDefinitionId,
      )
    )
      throw Error("public_runner_hardware_install_grant_source_unbound");
    context.runnerHardwareInstallGrantBought = true;
    context.runnerHardwareInstallGrantSourceDefinitionId =
      legalAction.payload.runnerHardwareInstallGrantSourceDefinitionId;
  }
  if (
    legalAction.type === "play_operation" &&
    typeof legalAction.payload?.corpOperationSurchargePaid === "number"
  ) {
    context.corpOperationSurchargePaid =
      legalAction.payload.corpOperationSurchargePaid;
    context.corpOperationSurchargeDefinitionIds =
      legalAction.payload.corpOperationSurchargeDefinitionIds;
  }
  if (legalAction.payload?.salvageResolved === true) {
    for (const key of [
      "sourceDefinitionId",
      "salvageDiscardDefinitionId",
      "salvageDiscardPrintedPrice",
      "salvageDiscardIsHardware",
      "salvageRewardCredits",
      "salvageCreditsAfter",
    ] as const)
      context[key] = legalAction.payload[key];
    context.salvageResolved = true;
  }
  if (legalAction.payload?.coreRepairResolved === true) {
    for (const key of [
      "sourceDefinitionId",
      "coreRepairBefore",
      "coreRepairAfter",
      "coreRepairHandLimitAfter",
      "coreRepairCreditsPaid",
    ] as const) {
      const value = legalAction.payload[key];
      if (typeof value !== "number")
        throw Error("core_damage_repair_public_receipt_missing");
      context[key] = value;
    }
    context.coreRepairResolved = true;
  }
  if (legalAction.payload?.runnerTrashRewardCreditsGained !== undefined) {
    for (const key of [
      "runnerTrashRewardSourceDefinitionIds",
      "runnerTrashRewardCreditsGained",
      "runnerTrashRewardTrashCount",
      "runnerTrashRewardTriggerCount",
      "runnerTrashRewardCreditsAfter",
    ] as const)
      context[key] = legalAction.payload[key];
  }
  if (legalAction.payload?.territoryUpkeepResult !== undefined) {
    for (const key of [
      "sourceDefinitionId",
      "territoryUpkeepResult",
      "territoryUpkeepCreditsPaid",
      "territoryUpkeepPrice",
    ] as const)
      context[key] = legalAction.payload[key];
  }
  if (typeof legalAction.payload?.territoryReplacedDefinitionIds === "string")
    context.territoryReplacedDefinitionIds =
      legalAction.payload.territoryReplacedDefinitionIds;
  for (const key of [
    "territoryRunnerHandSizeBefore",
    "territoryRunnerHandSizeAfter",
  ] as const) {
    const value = legalAction.payload?.[key];
    if (typeof value === "number") context[key] = value;
  }
  const costTrash = legalAction.payload;
  if (costTrash?.runnerRootTrashResult !== undefined) {
    for (const key of [
      "runnerRootTrashResult",
      "runnerDiscardForBlackIce",
      "runnerRootTrashDiscardDefinitionId",
      "runnerRootTrashTargetDefinitionId",
      "runnerRootTrashDiscardPrice",
      "runnerRootTrashThreshold",
    ] as const)
      if (costTrash[key] !== undefined) context[key] = costTrash[key];
  }
  if (legalAction.payload?.singleVirusCounterRemoved === 1) {
    const { sourceDefinitionId, singleVirusCounterCreditsPaid } =
      legalAction.payload;
    if (
      !isCardDefinitionId(sourceDefinitionId) ||
      typeof singleVirusCounterCreditsPaid !== "number"
    )
      throw Error("public_single_virus_counter_removal_unbound");
    Object.assign(context, {
      sourceDefinitionId,
      singleVirusCounterCreditsPaid,
    });
  }
  const revealedInstall = legalAction.payload;
  if (
    revealedInstall?.cardImplementationEffectKind ===
    "install_faceup_heap_program"
  ) {
    const {
      sourceDefinitionId,
      installedProgramDefinitionId,
      installCostPaid,
    } = revealedInstall;
    if (
      !isCardDefinitionId(sourceDefinitionId) ||
      !isCardDefinitionId(installedProgramDefinitionId) ||
      typeof installCostPaid !== "number"
    )
      throw Error("heap_install_public_result_missing");
    Object.assign(context, {
      sourceDefinitionId,
      installedProgramDefinitionId,
      installCostPaid,
      heapProgramInstalled: true,
    });
  }
  if (revealedInstall?.revealedStackInstallStatus !== undefined) {
    if (
      !["trash_prevention", "memory", "installed"].includes(
        String(revealedInstall.revealedStackInstallStatus),
      ) ||
      !isCardDefinitionId(
        revealedInstall.revealedStackInstallSourceDefinitionId,
      ) ||
      !isCardDefinitionId(
        revealedInstall.revealedStackInstallProgramDefinitionId,
      )
    )
      throw Error("public_revealed_stack_install_binding_missing");
    context.revealedStackInstallStatus =
      revealedInstall.revealedStackInstallStatus;
    context.revealedStackInstallSourceDefinitionId =
      revealedInstall.revealedStackInstallSourceDefinitionId;
    context.revealedStackInstallProgramDefinitionId =
      revealedInstall.revealedStackInstallProgramDefinitionId;
    if (
      revealedInstall.revealedStackInstallBackupSourceDefinitionId !== undefined
    ) {
      if (
        !isCardDefinitionId(
          revealedInstall.revealedStackInstallBackupSourceDefinitionId,
        )
      )
        throw Error("public_revealed_stack_install_backup_unbound");
      context.revealedStackInstallBackupSourceDefinitionId =
        revealedInstall.revealedStackInstallBackupSourceDefinitionId;
    }
    if (
      revealedInstall.revealedStackInstallPreventionSourceDefinitionId !==
      undefined
    ) {
      if (
        !isCardDefinitionId(
          revealedInstall.revealedStackInstallPreventionSourceDefinitionId,
        ) ||
        !["trashed", "returned", "retained"].includes(
          String(revealedInstall.revealedStackInstallPreventionDisposition),
        ) ||
        !Number.isSafeInteger(
          revealedInstall.revealedStackInstallPreventedCount,
        ) ||
        Number(revealedInstall.revealedStackInstallPreventedCount) < 1
      )
        throw Error("public_revealed_stack_install_prevention_unbound");
      context.revealedStackInstallPreventionSourceDefinitionId =
        revealedInstall.revealedStackInstallPreventionSourceDefinitionId;
      context.revealedStackInstallPreventionDisposition =
        revealedInstall.revealedStackInstallPreventionDisposition;
      context.revealedStackInstallPreventedCount =
        revealedInstall.revealedStackInstallPreventedCount;
      if (
        revealedInstall.revealedStackInstallPreventionPaidCredits !== undefined
      ) {
        if (
          !Number.isSafeInteger(
            revealedInstall.revealedStackInstallPreventionPaidCredits,
          ) ||
          Number(revealedInstall.revealedStackInstallPreventionPaidCredits) < 0
        )
          throw Error("public_revealed_stack_install_prevention_price_invalid");
        context.revealedStackInstallPreventionPaidCredits =
          revealedInstall.revealedStackInstallPreventionPaidCredits;
      }
    }
  }
  const replacement = legalAction.payload;
  if (replacement?.accessReplacementDecision !== undefined) {
    const ids = replacement.accessReplacementSourceDefinitionIds;
    if (
      !["offered", "declined"].includes(
        String(replacement.accessReplacementDecision),
      ) ||
      typeof ids !== "string" ||
      !/^\d+(,\d+)*$/u.test(ids) ||
      ids.split(",").some((id) => !isCardDefinitionId(Number(id)))
    )
      throw Error("public_access_replacement_window_binding_missing");
    context.accessReplacementDecision = replacement.accessReplacementDecision;
    context.accessReplacementSourceDefinitionIds = ids;
  }
  const handDiscard = legalAction.payload;
  if (handDiscard?.handDiscardStatus !== undefined) {
    if (
      !["pending", "resolved"].includes(
        String(handDiscard.handDiscardStatus),
      ) ||
      !isCardDefinitionId(handDiscard.sourceDefinitionId) ||
      !Number.isSafeInteger(handDiscard.discardCount) ||
      Number(handDiscard.discardCount) < 0 ||
      handDiscard.discardSide !== "runner" ||
      handDiscard.discardZone !== "heap"
    )
      throw Error("public_hand_discard_binding_invalid");
    for (const key of [
      "handDiscardStatus",
      "sourceDefinitionId",
      "discardCount",
      "discardSide",
      "discardZone",
    ])
      context[key] = handDiscard[key];
  }
  const tags = legalAction.payload;
  if (tags?.tagRemovalStatus !== undefined) {
    if (
      !isCardDefinitionId(tags.tagRemovalSourceDefinitionId) ||
      !["offered", "resolved"].includes(String(tags.tagRemovalStatus)) ||
      !Number.isSafeInteger(tags.tagRemovalMaximum) ||
      Number(tags.tagRemovalMaximum) < 0
    )
      throw Error("public_on_play_tag_choice_binding_invalid");
    context.tagRemovalStatus = tags.tagRemovalStatus;
    context.tagRemovalSourceDefinitionId = tags.tagRemovalSourceDefinitionId;
    context.tagRemovalMaximum = tags.tagRemovalMaximum;
  }
  const bundle = legalAction.payload;
  if (bundle?.hardwareInstallBundleStatus !== undefined) {
    if (
      !isCardDefinitionId(bundle.hardwareInstallBundleSourceDefinitionId) ||
      ![
        "drawing",
        "offered",
        "unavailable",
        "declined",
        "installing",
        "installed",
      ].includes(String(bundle.hardwareInstallBundleStatus)) ||
      !Number.isSafeInteger(bundle.hardwareInstallBundleRemaining) ||
      Number(bundle.hardwareInstallBundleRemaining) < 0 ||
      typeof bundle.hardwareInstallBundleDiscountAvailable !== "boolean"
    )
      throw Error("public_hardware_install_bundle_binding_invalid");
    for (const key of [
      "hardwareInstallBundleSourceDefinitionId",
      "hardwareInstallBundleStatus",
      "hardwareInstallBundleRemaining",
      "hardwareInstallBundleDiscountAvailable",
    ] as const)
      context[key] = bundle[key];
    if (bundle.hardwareInstallBundleStatus === "installed") {
      if (
        !isCardDefinitionId(bundle.hardwareInstallBundleTargetDefinitionId) ||
        !Number.isSafeInteger(bundle.hardwareInstallBundleCredits) ||
        Number(bundle.hardwareInstallBundleCredits) < 0 ||
        typeof bundle.hardwareInstallBundleDiscountUsed !== "boolean"
      )
        throw Error("public_hardware_install_bundle_result_invalid");
      for (const key of [
        "hardwareInstallBundleTargetDefinitionId",
        "hardwareInstallBundleCredits",
        "hardwareInstallBundleDiscountUsed",
      ] as const)
        context[key] = bundle[key];
    }
  }
  const drawInstall = legalAction.payload;
  if (drawInstall?.drawInstallStatus !== undefined) {
    if (
      !isCardDefinitionId(drawInstall.drawInstallSourceDefinitionId) ||
      ![
        "drawing",
        "offered",
        "unavailable",
        "declined",
        "installing",
        "installed",
      ].includes(String(drawInstall.drawInstallStatus)) ||
      !Number.isSafeInteger(drawInstall.drawInstallDrawnCount) ||
      Number(drawInstall.drawInstallDrawnCount) < 0
    )
      throw Error("public_runner_draw_install_binding_invalid");
    for (const key of [
      "drawInstallSourceDefinitionId",
      "drawInstallStatus",
      "drawInstallDrawnCount",
    ] as const)
      context[key] = drawInstall[key];
    if (drawInstall.drawInstallThenRun === true)
      context.drawInstallThenRun = true;
    if (drawInstall.drawInstallFromSearch === true)
      context.drawInstallFromSearch = true;
    if (drawInstall.drawInstallStatus === "installed") {
      if (
        !isCardDefinitionId(drawInstall.drawInstallTargetDefinitionId) ||
        !Number.isSafeInteger(drawInstall.drawInstallCredits) ||
        Number(drawInstall.drawInstallCredits) < 0
      )
        throw Error("public_runner_draw_install_result_invalid");
      context.drawInstallTargetDefinitionId =
        drawInstall.drawInstallTargetDefinitionId;
      context.drawInstallCredits = drawInstall.drawInstallCredits;
    }
  }
  const advance = legalAction.payload;
  if (
    legalAction.normalAdvanceOutcomes !== undefined &&
    (!advance || legalAction.normalAdvanceOutcomes.length === 0)
  )
    throw Error("public_normal_advance_outcomes_missing");
  if (
    advance &&
    (advance?.normalAdvanceOpenedSourceDefinitionId !== undefined ||
      legalAction.normalAdvanceOutcomes !== undefined)
  ) {
    for (const key of [
      "normalAdvanceOpenedSourceDefinitionId",
      "normalAdvanceTargetDefinitionId",
    ] as const) {
      const value = advance[key];
      if (value !== undefined) {
        if (!isCardDefinitionId(value))
          throw Error("public_normal_advance_identity_invalid");
        context[key] = value;
      }
    }
    for (const key of [
      "normalAdvanceRootPosition",
      "normalAdvanceOfferedAmount",
      "normalAdvanceCreditCost",
    ] as const) {
      const value = advance[key];
      if (value !== undefined) {
        if (!Number.isSafeInteger(value) || Number(value) < 0)
          throw Error("public_normal_advance_amount_invalid");
        context[key] = value;
      }
    }
    if (typeof advance.normalAdvanceServerId !== "string")
      throw Error("public_normal_advance_fort_missing");
    context.normalAdvanceServerId = advance.normalAdvanceServerId;
    if (legalAction.normalAdvanceOutcomes) {
      context.normalAdvanceOutcomes = legalAction.normalAdvanceOutcomes.map(
        (outcome) => {
          const effectIndex = legalAction.resolvedEffects?.findIndex(
            (effect) =>
              effect.effectId === outcome.placementEffectId &&
              effect.sourceDefinitionId === outcome.sourceDefinitionId &&
              effect.kind === "counter_change" &&
              effect.counterMutation?.counterType === "advancement",
          );
          if (
            !isCardDefinitionId(outcome.sourceDefinitionId) ||
            !["paid", "declined"].includes(outcome.status) ||
            !Number.isSafeInteger(outcome.paidCredits) ||
            outcome.paidCredits < 0 ||
            (outcome.status === "declined" &&
              (outcome.paidCredits !== 0 ||
                outcome.placementEffectId !== undefined)) ||
            (outcome.status === "paid" &&
              (effectIndex === undefined || effectIndex < 0))
          )
            throw Error("public_normal_advance_outcome_invalid");
          return {
            sourceDefinitionId: outcome.sourceDefinitionId,
            status: outcome.status,
            paidCredits: outcome.paidCredits,
            ...(outcome.status === "paid"
              ? { placementEffectId: effectIndex }
              : {}),
          };
        },
      );
    }
  }
  const damageDraw = legalAction.payload;
  if (
    damageDraw?.firstDamageDrawOpenedSourceDefinitionId !== undefined ||
    damageDraw?.firstDamageDrawStatus !== undefined
  ) {
    for (const key of [
      "firstDamageDrawOpenedSourceDefinitionId",
      "firstDamageDrawSourceDefinitionId",
    ] as const) {
      const value = damageDraw[key];
      if (value !== undefined) {
        if (!isCardDefinitionId(value))
          throw Error("public_first_damage_identity_invalid");
        context[key] = value;
      }
    }
    for (const key of [
      "firstDamageDrawOfferedAmount",
      "firstDamageDrawnCount",
    ] as const) {
      const value = damageDraw[key];
      if (value !== undefined) {
        if (!Number.isSafeInteger(value) || Number(value) < 0)
          throw Error("public_first_damage_count_invalid");
        context[key] = value;
      }
    }
    if (damageDraw.firstDamageDrawDecision === true)
      context.firstDamageDrawDecision = true;
    if (damageDraw.firstDamageDrawStatus !== undefined) {
      if (
        !["declined", "pending", "completed"].includes(
          String(damageDraw.firstDamageDrawStatus),
        )
      )
        throw Error("public_first_damage_status_invalid");
      context.firstDamageDrawStatus = damageDraw.firstDamageDrawStatus;
    }
  }
  const preventionRunEnd = legalAction.payload?.preventionRunEndSourceDefinitionId;
  if (preventionRunEnd !== undefined) {
    if (!isCardDefinitionId(preventionRunEnd))
      throw Error("public_prevention_run_end_source_invalid");
    context.preventionRunEndSourceDefinitionId = preventionRunEnd;
  }
  const revealedHardware = legalAction.payload;
  if (revealedHardware?.gripHardwareRevealStatus !== undefined) {
    const source = revealedHardware.gripHardwareRevealSourceDefinitionId;
    const revealed = revealedHardware.publicRevealDefinitionId;
    const status = revealedHardware.gripHardwareRevealStatus;
    if (!isCardDefinitionId(source) ||
        !["offered", "declined", "shown"].includes(String(status)) ||
        (status === "shown" ? !isCardDefinitionId(revealed) : revealed !== undefined))
      throw Error("public_grip_hardware_reveal_invalid");
    context.gripHardwareRevealSourceDefinitionId = source;
    context.gripHardwareRevealStatus = status;
    if (revealed !== undefined) context.publicRevealDefinitionId = revealed;
  }
  const freeMaintenance = legalAction.payload;
  if (freeMaintenance && (freeMaintenance.freeMaintenanceOpened === true || typeof freeMaintenance.freeMaintenanceResolved === "boolean")) {
    const source = freeMaintenance.freeMaintenanceSourceDefinitionId;
    const target = freeMaintenance.freeMaintenanceTargetDefinitionId;
    if (!isCardDefinitionId(source) || (target !== undefined && !isCardDefinitionId(target)))
      throw Error("public_free_maintenance_identity_invalid");
    context.freeMaintenanceSourceDefinitionId = source;
    if (freeMaintenance.freeMaintenanceOpened === true) context.freeMaintenanceOpened = true;
    if (typeof freeMaintenance.freeMaintenanceResolved === "boolean")
      context.freeMaintenanceResolved = freeMaintenance.freeMaintenanceResolved;
    if (target !== undefined) context.freeMaintenanceTargetDefinitionId = target;
  }
  for (const key of ["normalMaintenanceRunSourceDefinitionId", "normalMaintenanceWearSourceDefinitionId", "normalMaintenanceWearTargetDefinitionId", "runTagReceiptRemovalSourceDefinitionId"] as const) {
    const value = legalAction.payload?.[key];
    if (value !== undefined) {
      if (!isCardDefinitionId(value)) throw Error("public_maintenance_or_tag_source_invalid");
      context[key] = value;
    }
  }
  for (const key of ["normalMaintenanceWearAccepted", "runTagReceiptRemovalAccepted"] as const) {
    const value = legalAction.payload?.[key];
    if (typeof value === "boolean") context[key] = value;
  }
  const maintenance = legalAction.payload;
  if (
    maintenance?.normalMaintenanceDrawOpenedSourceDefinitionId !== undefined ||
    maintenance?.normalMaintenanceDrawStatus !== undefined
  ) {
    for (const key of [
      "normalMaintenanceDrawOpenedSourceDefinitionId",
      "normalMaintenanceDrawSourceDefinitionId",
      "normalMaintenanceTargetDefinitionId",
    ] as const) {
      const value = maintenance[key];
      if (value !== undefined) {
        if (!isCardDefinitionId(value))
          throw Error("public_normal_maintenance_identity_invalid");
        context[key] = value;
      }
    }
    for (const key of [
      "normalMaintenanceDrawOfferedAmount",
      "normalMaintenanceDrawnCount",
    ] as const) {
      const value = maintenance[key];
      if (value !== undefined) {
        if (!Number.isSafeInteger(value) || Number(value) < 0)
          throw Error("public_normal_maintenance_count_invalid");
        context[key] = value;
      }
    }
    if (maintenance.normalMaintenanceDrawStatus !== undefined) {
      if (
        !["declined", "pending", "completed"].includes(
          String(maintenance.normalMaintenanceDrawStatus),
        )
      )
        throw Error("public_normal_maintenance_status_invalid");
      context.normalMaintenanceDrawStatus =
        maintenance.normalMaintenanceDrawStatus;
    }
  }
  const installation = legalAction.payload;
  if (
    installation?.runnerInstallationDrawOpenedSourceDefinitionId !==
      undefined ||
    installation?.runnerInstallationDrawStatus !== undefined
  ) {
    for (const key of [
      "runnerInstallationDrawOpenedSourceDefinitionId",
      "runnerInstallationDrawSourceDefinitionId",
      "runnerInstallationTargetDefinitionId",
    ] as const) {
      const value = installation[key];
      if (value !== undefined) {
        if (!isCardDefinitionId(value))
          throw Error("public_runner_installation_identity_invalid");
        context[key] = value;
      }
    }
    for (const key of [
      "runnerInstallationDrawOfferedAmount",
      "runnerInstallationDrawnCount",
    ] as const) {
      const value = installation[key];
      if (value !== undefined) {
        if (!Number.isSafeInteger(value) || Number(value) < 0)
          throw Error("public_runner_installation_count_invalid");
        context[key] = value;
      }
    }
    if (installation.runnerInstallationDrawStatus !== undefined) {
      if (
        !["declined", "pending", "completed"].includes(
          String(installation.runnerInstallationDrawStatus),
        )
      )
        throw Error("public_runner_installation_status_invalid");
      context.runnerInstallationDrawStatus =
        installation.runnerInstallationDrawStatus;
      if (installation.runnerInstallationDrawDecision === true)
        context.runnerInstallationDrawDecision = true;
    }
  }
  if (
    legalAction.type === "play_operation" &&
    legalAction.payload?.cardImplementationEffectKind ===
      "repair_maintained_cards"
  ) {
    const {
      repairedCardCount,
      paidRepairCredits,
      maintenanceRepairTargetPublic,
      targetCardDefinitionId,
    } = legalAction.payload;
    if (
      (repairedCardCount !== 1 && repairedCardCount !== 2) ||
      typeof paidRepairCredits !== "number" ||
      !Number.isSafeInteger(paidRepairCredits) ||
      paidRepairCredits < 0 ||
      typeof maintenanceRepairTargetPublic !== "boolean" ||
      (maintenanceRepairTargetPublic &&
        !isCardDefinitionId(targetCardDefinitionId))
    )
      throw Error("public_operation_repair_result_binding_missing");
    context.repairedCardCount = repairedCardCount;
    context.paidRepairCredits = paidRepairCredits;
    for (const key of [
      "maintenanceRepairTargets",
      "maintenanceRepairTargetDefinitionIds",
      "maintenanceRepairDrawnCards",
      "maintenanceRepairDrawPending",
    ] as const) {
      const value = legalAction.payload[key];
      if (value !== undefined) context[key] = value;
    }
    if (maintenanceRepairTargetPublic)
      context.targetCardDefinitionId = targetCardDefinitionId;
  }
  const pairStrain = legalAction.payload?.maintenancePairStrainRepairResult;
  if (legalAction.type === "resolve_choice" && legalAction.side === "corp" &&
      (pairStrain === "declined" || pairStrain === "repaired")) {
    const source = legalAction.payload?.maintenancePairStrainRepairSourceDefinitionId;
    if (!isCardDefinitionId(source)) throw Error("public_maintenance_pair_repair_result_unbound");
    context.maintenancePairStrainRepairResult = pairStrain;
    context.maintenancePairStrainRepairSourceDefinitionId = source;
  }
  if (legalAction.payload?.rezSubtypeChosen === true) {
    if (
      typeof legalAction.payload.selectedSubtype !== "string" ||
      typeof legalAction.payload.selectedSubtypeCardInstanceId !== "string" ||
      !isCardDefinitionId(legalAction.payload.selectedSubtypeCardDefinitionId)
    )
      throw Error("public_rez_subtype_result_binding_missing");
    context.rezSubtypeChosen = true;
    context.selectedSubtype = legalAction.payload.selectedSubtype;
    context.selectedSubtypeCardInstanceId =
      legalAction.payload.selectedSubtypeCardInstanceId;
    context.selectedSubtypeCardDefinitionId =
      legalAction.payload.selectedSubtypeCardDefinitionId;
  }
  if (legalAction.payload?.rezSubtypeChoiceOpened === true) {
    if (
      typeof legalAction.payload.rezSubtypeChoiceCardInstanceId !== "string" ||
      !isCardDefinitionId(legalAction.payload.rezSubtypeChoiceCardDefinitionId)
    )
      throw Error("public_rez_subtype_choice_binding_missing");
    context.rezSubtypeChoiceOpened = true;
    context.rezSubtypeChoiceCardInstanceId =
      legalAction.payload.rezSubtypeChoiceCardInstanceId;
    context.rezSubtypeChoiceCardDefinitionId =
      legalAction.payload.rezSubtypeChoiceCardDefinitionId;
  }
  if (
    legalAction.payload?.cardImplementationEffectKind ===
      "return_installed_program_then_install_grip_program" ||
    legalAction.payload?.cardImplementationEffectKind ===
      "return_and_reinstall_same_program"
  ) {
    for (const key of [
      "returnedProgramDefinitionId",
      "installedProgramDefinitionId",
    ] as const) {
      const value = legalAction.payload[key];
      if (typeof value === "number") context[key] = value;
    }
    context.returnedToGrip = legalAction.payload.returnedToGrip === true;
    context.programInstallContinuationOpened =
      legalAction.payload.programInstallContinuationOpened === true;
  }
  if (legalAction.payload?.agendaAbility === "agenda_purge") {
    context.agendaAbility = "agenda_purge";
    context.hiddenZoneBarrier = true;
    for (const key of [
      "hiddenZoneAction",
      "sourceDefinitionId",
      "agendaPurgeInstallContract",
      "publicRevealDefinitionIds",
      "installedIceDefinitionIds",
      "installedIceServerLabels",
      "trashedDefinitionIds",
    ]) {
      const value = legalAction.payload[key];
      if (typeof value === "string") context[key] = value;
    }
    for (const key of [
      "revealedCount",
      "revealedIceCount",
      "pendingTrashCount",
      "installedIceCount",
      "trashedCount",
      "agendaPurgeTargetChoiceCount",
    ]) {
      const value = legalAction.payload[key];
      if (typeof value === "number") context[key] = value;
    }
    for (const key of [
      "agendaPurgeWaivesPrintedRezCosts",
      "agendaPurgeRunnerReviewOpened",
      "agendaPurgeRunnerReviewResolved",
      "agendaPurgeTargetChoiceOpened",
      "agendaPurgeTargetChoiceResolved",
    ]) {
      const value = legalAction.payload[key];
      if (typeof value === "boolean") context[key] = value;
    }
    context.redactedKind = "hidden_zone";
  }
  if (typeof legalAction.payload?.gainedActions === "number")
    context.gainedActions = legalAction.payload.gainedActions;
  if (
    legalAction.type === "activated_card_ability" &&
    legalAction.payload?.cardImplementationAbilityTiming === "runner_cost_penalty_support" &&
    typeof legalAction.payload.supportActivationFee === "number" &&
    typeof legalAction.payload.supportGainEffectId === "number"
  ) {
    context.paymentSupport = {
      gainEffectId: legalAction.payload.supportGainEffectId,
      paidCredits: legalAction.payload.supportActivationFee,
    } satisfies PublicEventPayload["paymentSupport"];
  }
  if (typeof legalAction.payload?.cardImplementationAbility === "string") {
    context.cardImplementationAbility =
      legalAction.payload.cardImplementationAbility;
    for (const key of [
      "cardImplementationAbilityTiming",
      "sourceDefinitionId",
      "gainedCredits",
      "drawnCards",
      "corpDrawFromBottom",
      "drawnCount",
      "repairedCardCount",
      "paidRepairCredits",
      "runnerCreditsAfter",
      "corpCreditsAfter",
      "runnerGripAfter",
      "counterType",
      "addedCounterAmount",
      "removedCounterAmount",
      "remainingCounters",
      "advancementCounterCount",
      "cardImplementationAdvancementCounterCost",
      "corpClicksAfter",
      "hostedCreditsAdded",
      "hostedCreditsTaken",
      "hostedCreditsAfter",
      "sourceTrashed",
      "trashedCardDefinitionId",
      "delayedEffectInstanceId",
      "nextAgendaAccessCreditGainAmount",
      "agendaPointBonus",
    ]) {
      const value = legalAction.payload[key];
      if (value !== undefined) context[key] = value;
    }
    if (legalAction.payload.iceStrengthBonusApplied !== undefined) {
      const {
        iceStrengthBonusApplied,
        iceStrengthBonusExpires,
        targetCardDefinitionId,
      } = legalAction.payload;
      if (
        typeof iceStrengthBonusApplied !== "number" ||
        !Number.isSafeInteger(iceStrengthBonusApplied) ||
        (iceStrengthBonusExpires === "encounter_end"
          ? iceStrengthBonusApplied === 0
          : iceStrengthBonusExpires !== "turn_end" ||
            iceStrengthBonusApplied < 0) ||
        !isCardDefinitionId(targetCardDefinitionId)
      )
        throw new Error("public_ice_strength_result_invalid");
      context.iceStrengthBonusApplied = iceStrengthBonusApplied;
      context.iceStrengthBonusExpires = iceStrengthBonusExpires;
      context.targetCardDefinitionId = targetCardDefinitionId;
    }
  }
  if (typeof legalAction.payload?.v1917AssetAbility === "string") {
    context.v1917AssetAbility = legalAction.payload.v1917AssetAbility;
    for (const key of [
      "spinnPublicRelationsPoolBefore",
      "spinnPublicRelationsPoolAfter",
      "counterType",
      "addedCounterAmount",
      "removedCounterAmount",
      "remainingCounters",
      "gainedCredits",
      "selfTrashed",
      "corpCreditsAfter",
    ]) {
      const value = legalAction.payload[key];
      if (value !== undefined) context[key] = value;
    }
  }
  if (typeof legalAction.payload?.runnerAbility === "string") {
    context.runnerAbility = legalAction.payload.runnerAbility;
    if (legalAction.payload.runnerAbility === "boost_icebreaker_for_run") {
      for (const key of [
        "sourceCardDefinitionId",
        "targetCardDefinitionId",
        "strengthBoostMode",
        "strengthBoostDuration",
        "strengthBonusApplied",
        "strengthBoostDieRoll",
        "selfTrashed",
      ]) {
        const value = legalAction.payload[key];
        if (value !== undefined) context[key] = value;
      }
    }
    for (const key of [
      "removedCounterAmount",
      "remainingCounters",
      "runnerCreditsAfter",
    ]) {
      const value = legalAction.payload[key];
      if (value !== undefined) context[key] = value;
    }
  }
  if (typeof legalAction.payload?.obligationDebtAbility === "string") {
    context.obligationDebtAbility = legalAction.payload.obligationDebtAbility;
    for (const key of [
      "agendaPointCost",
      "agendaPointCostPaid",
      "corpBonusAgendaPointsSpent",
      "forfeitedAgendaDefinitionIds",
      "spentAgendaDefinitionIds",
      "gainedCredits",
      "selfTrashed",
      "activeObligationDebtCount",
      "obligationDebtCountBefore",
      "obligationDebtCountAfter",
      "obligationDebtCreditCost",
      "obligationDebtPaymentDue",
      "obligationDebtPaymentPaid",
      "obligationDebtPaymentFailed",
      "obligationDebtScoreAgendaPoints",
      "gainedAgendaPoints",
      "corpBonusAgendaPointsAfter",
      "corpCreditsBefore",
      "corpCreditsAfter",
      "specialZone",
      "specialZoneVisibility",
      "specialZoneReason",
    ]) {
      const value = legalAction.payload[key];
      if (value !== undefined) context[key] = value;
    }
  }
  if (
    typeof legalAction.payload?.corpRunStartCounterRezzedDefinitionId ===
      "number" &&
    typeof legalAction.payload.corpRunStartCounterRezCredits === "number"
  ) {
    context.corpRunStartCounterRezzedDefinitionId =
      legalAction.payload.corpRunStartCounterRezzedDefinitionId;
    context.corpRunStartCounterRezCredits =
      legalAction.payload.corpRunStartCounterRezCredits;
  }
  if (
    typeof legalAction.payload?.fortIceStrengthTurnSourceDefinitionId ===
    "number"
  )
    for (const key of [
      "fortIceStrengthTurnSourceDefinitionId",
      "fortIceStrengthTurnTargetServerId",
      "fortIceStrengthTurnAmount",
      "fortIceStrengthTurnTotal",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  if (legalAction.payload?.fortIceStrengthTurnExpired === true)
    context.fortIceStrengthTurnExpired = true;
  if (
    legalAction.type === "decline_trash" &&
    typeof legalAction.payload?.agendaVoluntaryDeclineSourceDefinitionId ===
      "number"
  )
    context.agendaVoluntaryDeclineSourceDefinitionId =
      legalAction.payload.agendaVoluntaryDeclineSourceDefinitionId;
  if (
    typeof legalAction.payload?.runStartAdvanceSourceDefinitionIds === "string"
  )
    for (const key of [
      "runStartAdvanceSourceDefinitionIds",
      "runStartAdvanceGrantedCredits",
      "runStartAdvanceRepaymentDue",
      "runStartAdvanceRunNumber",
      "runStartAdvanceMeatDamageAtEnd",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  if (
    typeof legalAction.payload?.runnerHeapTopPlayGrantDefinitionId === "number"
  ) {
    context.runnerHeapTopPlayGrantDefinitionId =
      legalAction.payload.runnerHeapTopPlayGrantDefinitionId;
    if (legalAction.payload.runnerHeapTopPrepRemoved === true)
      context.runnerHeapTopPrepRemoved = true;
  }
  if (
    typeof legalAction.payload?.corpTrashedLicenseSourceDefinitionId ===
    "number"
  )
    for (const key of [
      "corpTrashedLicenseSourceDefinitionId",
      "licenseRunnerDrawStage",
      "licenseArchivesShuffleStage",
      "licenseArchivesShuffleCount",
      "licenseRunnerDrawnCount",
      "licenseBreakerTrashOfferedCount",
      "licenseBreakerTrashDecision",
      "licenseBreakerTrashAppliedCount",
      "licenseBreakerTrashedDefinitionIds",
      "licenseFreeHardwareInstallDecision",
      "licenseFreeHardwareInstalledDefinitionId",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  if (
    typeof legalAction.payload?.licenseActionDebtSourceDefinitionId === "number"
  )
    for (const key of [
      "licenseActionDebtSourceDefinitionId",
      "licenseActionDebtStage",
      "licenseActionDebtAdded",
      "licenseActionDebtPending",
      "licenseEncounterBreakSourceDefinitionId",
      "licenseEncounterBrokenCount",
      "licenseEncounterBrokenIceDefinitionId",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  if (typeof legalAction.payload?.licenseRdTrashedCount === "number")
    for (const key of [
      "licenseRdTrashSourceDefinitionId",
      "licenseRdTrashedCount",
      "licenseRdRemainingCount",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  if (typeof legalAction.payload?.licenseAgendaSubtype === "string")
    for (const key of [
      "licenseAgendaSubtype",
      "licenseAgendaSubtypeSourceDefinitionId",
      "licenseAgendaSubtypeStage",
      "licenseAgendaBonusSourceDefinitionId",
      "licenseAgendaBonusAmount",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  if (typeof legalAction.payload?.licenseRunSourceDefinitionId === "number")
    for (const key of [
      "licenseRunSourceDefinitionId",
      "licenseRunIceStrengthDelta",
      "licenseRunIceBaseStrengthZeroSubtype",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  if (typeof legalAction.payload?.protectedRunSourceDefinitionId === "number")
    for (const key of [
      "protectedRunSourceDefinitionId",
      "protectedRunEncounterStrengthIncrease",
      "protectedRunIgnoredApSubroutines",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  if (typeof legalAction.payload?.runRepaymentSourceDefinitionIds === "string")
    for (const key of [
      "runRepaymentSourceDefinitionIds",
      "runRepaymentCreditsDue",
      "runRepaymentCreditsPaid",
      "runRepaymentCreditsShortfall",
      "runRepaymentMeatDamage",
    ] as const)
      if (legalAction.payload[key] !== undefined)
        context[key] = legalAction.payload[key];
  if (
    typeof legalAction.payload?.runnerHardwareCollateralSourceDefinitionId ===
      "number" &&
    typeof legalAction.payload.runnerHardwareCollateralTrashedDefinitionIds ===
      "string"
  ) {
    context.runnerHardwareCollateralSourceDefinitionId =
      legalAction.payload.runnerHardwareCollateralSourceDefinitionId;
    context.runnerHardwareCollateralTrashedDefinitionIds =
      legalAction.payload.runnerHardwareCollateralTrashedDefinitionIds;
  }
  const runQuota = legalAction.payload;
  if (
    runQuota?.runnerRunQuotaStage === "granted" ||
    runQuota?.runnerRunQuotaStage === "removed" ||
    runQuota?.runnerRunQuotaStage === "met" ||
    runQuota?.runnerRunQuotaStage === "damage"
  )
    for (const key of [
      "runnerRunQuotaStage",
      "runnerRunQuotaSourceDefinitionId",
      "runnerRunQuotaRuns",
      "runnerRunQuotaMarkers",
      "runnerRunQuotaDamage",
      "runnerRunQuotaProgramDefinitionId",
    ] as const)
      if (runQuota[key] !== undefined) context[key] = runQuota[key];
  const hardwareDamage = legalAction.payload;
  if (
    hardwareDamage?.corpHardwareDamageStage === "choice" ||
    hardwareDamage?.corpHardwareDamageStage === "resolved"
  )
    for (const key of [
      "corpHardwareDamageStage",
      "corpHardwareDamageSelectedCount",
      "corpHardwareDamageTrashedCount",
      "corpHardwareDamageTrashedDefinitionIds",
      "sourceDefinitionId",
      "eligibleHardwareCount",
      "runnerInstalledMultiTrashMaximumTargets",
    ] as const)
      if (hardwareDamage[key] !== undefined) context[key] = hardwareDamage[key];
  const scoredToll = legalAction.payload;
  if (scoredToll?.scoredRunStartTollStatus !== undefined)
    for (const key of [
      "scoredRunStartTollStatus",
      "scoredRunStartTollSourceDefinitionId",
      "scoredRunStartTollCredits",
      "scoredRunStartTollCreditsPaid",
      "scoredRunStartTollTags",
      "scoredRunStartTollOutstanding",
      "scoredRunStartTollServer",
      "scoredRunStartTollNextCredits",
    ] as const)
      if (scoredToll[key] !== undefined) context[key] = scoredToll[key];
  if (typeof legalAction.payload?.runStartTaxCredits === "number")
    context.runStartTaxCredits = legalAction.payload.runStartTaxCredits;
  if (typeof legalAction.payload?.runStartTaxSourceDefinitionIds === "string")
    context.runStartTaxSourceDefinitionIds =
      legalAction.payload.runStartTaxSourceDefinitionIds;
  if (typeof legalAction.payload?.runStartLossCredits === "number")
    context.runStartLossCredits = legalAction.payload.runStartLossCredits;
  if (typeof legalAction.payload?.runStartLossApplied === "number")
    context.runStartLossApplied = legalAction.payload.runStartLossApplied;
  if (
    typeof legalAction.payload?.runStartAdvanceGrantedCredits === "number" &&
    typeof legalAction.payload?.runStartLossAfterAdvance === "boolean"
  )
    context.runStartLossAfterAdvance = legalAction.payload.runStartLossAfterAdvance;
  if (typeof legalAction.payload?.runStartLossSourceDefinitionIds === "string")
    context.runStartLossSourceDefinitionIds =
      legalAction.payload.runStartLossSourceDefinitionIds;
  if (typeof legalAction.payload?.v1918UpgradeAbility === "string") {
    context.v1918UpgradeAbility = legalAction.payload.v1918UpgradeAbility;
    if (typeof legalAction.payload.runStartTaxPaid === "number")
      context.runStartTaxPaid = legalAction.payload.runStartTaxPaid;
    if (typeof legalAction.payload.addedCounterAmount === "number")
      context.addedCounterAmount = legalAction.payload.addedCounterAmount;
    if (typeof legalAction.payload.remainingCounters === "number")
      context.remainingCounters = legalAction.payload.remainingCounters;
    if (typeof legalAction.payload.runnerTagsAfter === "number")
      context.runnerTagsAfter = legalAction.payload.runnerTagsAfter;
    if (typeof legalAction.payload.runStartTaxSourceDefinitionIds === "string")
      context.runStartTaxSourceDefinitionIds =
        legalAction.payload.runStartTaxSourceDefinitionIds;
  }
  if (legalAction.payload?.stealBlockedByCost === true)
    context.stealBlockedByCost = true;
  if (
    legalAction.type === "trash_accessed_card" &&
    legalAction.payload?.agendaTrashProgramResolved === true &&
    typeof legalAction.payload.agendaTrashProgramDefinitionId === "number" &&
    typeof legalAction.payload?.agendaTrashProgramReason === "string"
  ) {
    context.agendaTrashProgramDefinitionId =
      legalAction.payload.agendaTrashProgramDefinitionId;
    context.agendaTrashProgramReason =
      legalAction.payload.agendaTrashProgramReason;
  }
  if (
    legalAction.payload?.agendaAbility === "v1919_scored_agenda_reveal_rd_top"
  ) {
    context.agendaAbility = "v1919_scored_agenda_reveal_rd_top";
  }
  if (typeof legalAction.payload?.v1919OperationAbility === "string") {
    context.v1919OperationAbility = legalAction.payload.v1919OperationAbility;
    if (typeof legalAction.payload.targetCardId === "string")
      context.targetCardId = legalAction.payload.targetCardId;
    if (typeof legalAction.payload.targetCardDefinitionId === "number")
      context.targetCardDefinitionId =
        legalAction.payload.targetCardDefinitionId;
    if (typeof legalAction.payload.addedCounterAmount === "number")
      context.addedCounterAmount = legalAction.payload.addedCounterAmount;
    if (typeof legalAction.payload.remainingCounters === "number")
      context.remainingCounters = legalAction.payload.remainingCounters;
    if (typeof legalAction.payload.addedAdvancementCounters === "number")
      context.addedAdvancementCounters =
        legalAction.payload.addedAdvancementCounters;
    if (typeof legalAction.payload.targetCount === "number")
      context.targetCount = legalAction.payload.targetCount;
    if (typeof legalAction.payload.advancementCountersAfter === "number")
      context.advancementCountersAfter =
        legalAction.payload.advancementCountersAfter;
    if (typeof legalAction.payload.advancementCountersMoved === "number")
      context.advancementCountersMoved =
        legalAction.payload.advancementCountersMoved;
    if (
      typeof legalAction.payload.advancementCounterSourceDefinitionId ===
      "number"
    )
      context.advancementCounterSourceDefinitionId =
        legalAction.payload.advancementCounterSourceDefinitionId;
    if (
      typeof legalAction.payload.advancementCounterTargetDefinitionId ===
      "number"
    )
      context.advancementCounterTargetDefinitionId =
        legalAction.payload.advancementCounterTargetDefinitionId;
    if (typeof legalAction.payload.advancementCounterSourceAfter === "number")
      context.advancementCounterSourceAfter =
        legalAction.payload.advancementCounterSourceAfter;
    if (typeof legalAction.payload.advancementCounterTargetAfter === "number")
      context.advancementCounterTargetAfter =
        legalAction.payload.advancementCounterTargetAfter;
    if (typeof legalAction.payload.agendaPointCostPaid === "number")
      context.agendaPointCostPaid = legalAction.payload.agendaPointCostPaid;
    if (typeof legalAction.payload.forfeitedAgendaDefinitionId === "number")
      context.forfeitedAgendaDefinitionId =
        legalAction.payload.forfeitedAgendaDefinitionId;
    if (typeof legalAction.payload.specialZone === "string")
      context.specialZone = legalAction.payload.specialZone;
    if (typeof legalAction.payload.specialZoneVisibility === "string")
      context.specialZoneVisibility = legalAction.payload.specialZoneVisibility;
    if (typeof legalAction.payload.specialZoneReason === "string")
      context.specialZoneReason = legalAction.payload.specialZoneReason;
  }
  if (
    typeof legalAction.payload?.v1915RunnerProgramAbility === "string" ||
    legalAction.payload?.hiddenZoneAction ===
      "p3_38_look_top_stack_show_to_corp_then_install_matching"
  ) {
    context.v1915RunnerProgramAbility =
      legalAction.payload.v1915RunnerProgramAbility ?? "card_implementation";
    if (typeof legalAction.payload.revealCount === "number")
      context.revealCount = legalAction.payload.revealCount;
    if (typeof legalAction.payload.revealedCardDefinitionIds === "string")
      context.revealedCardDefinitionIds =
        legalAction.payload.revealedCardDefinitionIds;
    if (typeof legalAction.payload.revealedProgramCount === "number")
      context.revealedProgramCount = legalAction.payload.revealedProgramCount;
    if (typeof legalAction.payload.installedProgramDefinitionId === "number")
      context.installedProgramDefinitionId =
        legalAction.payload.installedProgramDefinitionId;
    if (typeof legalAction.payload.installedProgramCount === "number")
      context.installedProgramCount = legalAction.payload.installedProgramCount;
    if (typeof legalAction.payload.movedCardCount === "number")
      context.movedCardCount = legalAction.payload.movedCardCount;
    if (typeof legalAction.payload.selfTrashed === "boolean")
      context.selfTrashed = legalAction.payload.selfTrashed;
    if (legalAction.payload.programFound === false)
      context.programFound = false;
    if (typeof legalAction.payload.randomCounterAfter === "number")
      context.randomCounterAfter = legalAction.payload.randomCounterAfter;
  }
  if (
    typeof legalAction.payload?.v1922RunnerProgramAbility === "string" ||
    legalAction.payload?.runnerUtilityAbility ===
      "trash_fully_broken_passed_ice" ||
    legalAction.payload?.runnerUtilityAbility ===
      "derez_fully_broken_passed_ice"
  ) {
    if (typeof legalAction.payload?.runnerUtilityAbility === "string")
      context.runnerUtilityAbility = legalAction.payload.runnerUtilityAbility;
    if (typeof legalAction.payload?.enteredMaintenance === "boolean")
      context.enteredMaintenance = legalAction.payload.enteredMaintenance;
    if (typeof legalAction.payload?.abilityKind === "string")
      context.abilityKind = legalAction.payload.abilityKind;
    if (typeof legalAction.payload.v1922RunnerProgramAbility === "string")
      context.v1922RunnerProgramAbility =
        legalAction.payload.v1922RunnerProgramAbility;
    if (typeof legalAction.payload.gainedCredits === "number")
      context.gainedCredits = legalAction.payload.gainedCredits;
    if (typeof legalAction.payload.runnerCreditsAfter === "number")
      context.runnerCreditsAfter = legalAction.payload.runnerCreditsAfter;
    if (typeof legalAction.payload.rezCostPaid === "number")
      context.rezCostPaid = legalAction.payload.rezCostPaid;
    if (typeof legalAction.payload.trashedCount === "number")
      context.trashedCount = legalAction.payload.trashedCount;
    if (typeof legalAction.payload.trashedCardDefinitionId === "number")
      context.trashedCardDefinitionId =
        legalAction.payload.trashedCardDefinitionId;
    if (typeof legalAction.payload.targetIceDefinitionId === "number")
      context.targetIceDefinitionId = legalAction.payload.targetIceDefinitionId;
    if (legalAction.payload.sourceAbilityExhausted === true)
      context.sourceAbilityExhausted = true;
    if (typeof legalAction.payload.futureActionDebtAdded === "number")
      context.futureActionDebtAdded = legalAction.payload.futureActionDebtAdded;
    if (typeof legalAction.payload.futureActionDebtPending === "number")
      context.futureActionDebtPending =
        legalAction.payload.futureActionDebtPending;
  }
  if (typeof legalAction.payload?.v1922RunnerHardwareAbility === "string") {
    context.v1922RunnerHardwareAbility =
      legalAction.payload.v1922RunnerHardwareAbility;
    if (typeof legalAction.payload.hostedProgramCount === "number")
      context.hostedProgramCount = legalAction.payload.hostedProgramCount;
    if (typeof legalAction.payload.hostedProgramCountAfter === "number")
      context.hostedProgramCountAfter =
        legalAction.payload.hostedProgramCountAfter;
    if (typeof legalAction.payload.returnedCardDefinitionId === "number")
      context.returnedCardDefinitionId =
        legalAction.payload.returnedCardDefinitionId;
    if (legalAction.payload.returnedToGrip === true)
      context.returnedToGrip = true;
  }
  if (typeof legalAction.payload?.v1919RunnerProgramAbility === "string") {
    context.v1919RunnerProgramAbility =
      legalAction.payload.v1919RunnerProgramAbility;
    if (typeof legalAction.payload.sourceDefinitionId === "number")
      context.sourceDefinitionId = legalAction.payload.sourceDefinitionId;
    if (typeof legalAction.payload.serverLabel === "string")
      context.serverLabel = legalAction.payload.serverLabel;
    if (typeof legalAction.payload.addedCounterAmount === "number")
      context.addedCounterAmount = legalAction.payload.addedCounterAmount;
    if (typeof legalAction.payload.remainingCounters === "number")
      context.remainingCounters = legalAction.payload.remainingCounters;
    if (typeof legalAction.payload.serverAgendaCostCounters === "number")
      context.serverAgendaCostCounters =
        legalAction.payload.serverAgendaCostCounters;
  }
  if (typeof legalAction.payload?.v1919RunnerEventAbility === "string") {
    context.v1919RunnerEventAbility =
      legalAction.payload.v1919RunnerEventAbility;
    if (typeof legalAction.payload.agendaPointCostPaid === "number")
      context.agendaPointCostPaid = legalAction.payload.agendaPointCostPaid;
    if (typeof legalAction.payload.removedTags === "number")
      context.removedTags = legalAction.payload.removedTags;
    if (typeof legalAction.payload.runnerTagsAfter === "number")
      context.runnerTagsAfter = legalAction.payload.runnerTagsAfter;
    if (typeof legalAction.payload.futureAgendaPointForfeitPaid === "number")
      context.futureAgendaPointForfeitPaid =
        legalAction.payload.futureAgendaPointForfeitPaid;
    if (typeof legalAction.payload.futureAgendaPointForfeitPending === "number")
      context.futureAgendaPointForfeitPending =
        legalAction.payload.futureAgendaPointForfeitPending;
    if (typeof legalAction.payload.spentAgendaCardId === "string")
      context.spentAgendaCardId = legalAction.payload.spentAgendaCardId;
    if (legalAction.payload.specialZone)
      context.specialZone = legalAction.payload.specialZone;
    if (legalAction.payload.specialZoneVisibility)
      context.specialZoneVisibility = legalAction.payload.specialZoneVisibility;
    if (legalAction.payload.specialZoneReason)
      context.specialZoneReason = legalAction.payload.specialZoneReason;
  }
  if (typeof legalAction.payload?.flatlineReplacementAbility === "string") {
    context.flatlineReplacementAbility =
      legalAction.payload.flatlineReplacementAbility;
    if (typeof legalAction.payload.agendaPointCostPaid === "number")
      context.agendaPointCostPaid = legalAction.payload.agendaPointCostPaid;
    if (typeof legalAction.payload.removedTags === "number")
      context.removedTags = legalAction.payload.removedTags;
    if (typeof legalAction.payload.runnerTagsAfter === "number")
      context.runnerTagsAfter = legalAction.payload.runnerTagsAfter;
    if (typeof legalAction.payload.futureAgendaPointForfeitPaid === "number")
      context.futureAgendaPointForfeitPaid =
        legalAction.payload.futureAgendaPointForfeitPaid;
    if (typeof legalAction.payload.futureAgendaPointForfeitPending === "number")
      context.futureAgendaPointForfeitPending =
        legalAction.payload.futureAgendaPointForfeitPending;
    if (legalAction.payload.specialZone)
      context.specialZone = legalAction.payload.specialZone;
    if (legalAction.payload.specialZoneVisibility)
      context.specialZoneVisibility = legalAction.payload.specialZoneVisibility;
    if (legalAction.payload.specialZoneReason)
      context.specialZoneReason = legalAction.payload.specialZoneReason;
  }
  if (typeof legalAction.payload?.v1920AssetAbility === "string") {
    context.v1920AssetAbility = legalAction.payload.v1920AssetAbility;
    if (typeof legalAction.payload.gainedActions === "number")
      context.gainedActions = legalAction.payload.gainedActions;
    if (typeof legalAction.payload.gainedCredits === "number")
      context.gainedCredits = legalAction.payload.gainedCredits;
    if (typeof legalAction.payload.corpCreditsAfter === "number")
      context.corpCreditsAfter = legalAction.payload.corpCreditsAfter;
    if (legalAction.payload.selfTrashed === true) context.selfTrashed = true;
    if (typeof legalAction.payload.runStartTaxPaid === "number")
      context.runStartTaxPaid = legalAction.payload.runStartTaxPaid;
    if (typeof legalAction.payload.runnerCreditsAfter === "number")
      context.runnerCreditsAfter = legalAction.payload.runnerCreditsAfter;
    if (typeof legalAction.payload.corpClicksAfter === "number")
      context.corpClicksAfter = legalAction.payload.corpClicksAfter;
    if (typeof legalAction.payload.agendaPointCost === "number")
      context.agendaPointCost = legalAction.payload.agendaPointCost;
    if (typeof legalAction.payload.agendaPointCostPaid === "number")
      context.agendaPointCostPaid = legalAction.payload.agendaPointCostPaid;
    if (typeof legalAction.payload.corpBonusAgendaPointsSpent === "number")
      context.corpBonusAgendaPointsSpent =
        legalAction.payload.corpBonusAgendaPointsSpent;
    if (typeof legalAction.payload.spentAgendaDefinitionIds === "string")
      context.spentAgendaDefinitionIds =
        legalAction.payload.spentAgendaDefinitionIds;
  }
  if (typeof legalAction.payload?.v1920RunnerRunLockAbility === "string") {
    context.v1920RunnerRunLockAbility =
      legalAction.payload.v1920RunnerRunLockAbility;
    if (typeof legalAction.payload.runnerRunLockCreditCost === "number")
      context.runnerRunLockCreditCost =
        legalAction.payload.runnerRunLockCreditCost;
    if (legalAction.payload.runnerRunLockCleared === true)
      context.runnerRunLockCleared = true;
    if (typeof legalAction.payload.runnerCreditsAfter === "number")
      context.runnerCreditsAfter = legalAction.payload.runnerCreditsAfter;
  }
  if (typeof legalAction.payload?.v1921AssetAbility === "string") {
    context.v1921AssetAbility = legalAction.payload.v1921AssetAbility;
    if (typeof legalAction.payload.v1921DieRoll === "number")
      context.v1921DieRoll = legalAction.payload.v1921DieRoll;
    if (typeof legalAction.payload.runnerTags === "number")
      context.runnerTags = legalAction.payload.runnerTags;
    if (typeof legalAction.payload.tagThresholdMet === "boolean")
      context.tagThresholdMet = legalAction.payload.tagThresholdMet;
    if (legalAction.payload.selfTrashed === true) context.selfTrashed = true;
    if (typeof legalAction.payload.randomCounterAfter === "number")
      context.randomCounterAfter = legalAction.payload.randomCounterAfter;
    if (isRandomPurposeCode(legalAction.payload.randomPurpose))
      context.randomPurpose = legalAction.payload.randomPurpose;
  }
  if (typeof legalAction.payload?.v1921UpgradeAbility === "string") {
    context.v1921UpgradeAbility = legalAction.payload.v1921UpgradeAbility;
    if (typeof legalAction.payload.v1921DieRoll === "number")
      context.v1921DieRoll = legalAction.payload.v1921DieRoll;
    if (typeof legalAction.payload.sourceDefinitionId === "number")
      context.sourceDefinitionId = legalAction.payload.sourceDefinitionId;
    if (typeof legalAction.payload.passedIceDefinitionId === "number")
      context.passedIceDefinitionId = legalAction.payload.passedIceDefinitionId;
    if (typeof legalAction.payload.serverLabel === "string")
      context.serverLabel = legalAction.payload.serverLabel;
    if (typeof legalAction.payload.rioRunEnded === "boolean")
      context.rioRunEnded = legalAction.payload.rioRunEnded;
    if (typeof legalAction.payload.randomCounterAfter === "number")
      context.randomCounterAfter = legalAction.payload.randomCounterAfter;
    if (isRandomPurposeCode(legalAction.payload.randomPurpose))
      context.randomPurpose = legalAction.payload.randomPurpose;
  }
  if (typeof legalAction.payload?.v1921RunnerProgramAbility === "string") {
    context.v1921RunnerProgramAbility =
      legalAction.payload.v1921RunnerProgramAbility;
    if (typeof legalAction.payload.v1921DieRoll === "number")
      context.v1921DieRoll = legalAction.payload.v1921DieRoll;
    if (typeof legalAction.payload.runStartRandomStrength === "number")
      context.runStartRandomStrength =
        legalAction.payload.runStartRandomStrength;
    if (typeof legalAction.payload.sourceDefinitionId === "number")
      context.sourceDefinitionId = legalAction.payload.sourceDefinitionId;
    if (typeof legalAction.payload.randomCounterAfter === "number")
      context.randomCounterAfter = legalAction.payload.randomCounterAfter;
    if (isRandomPurposeCode(legalAction.payload.randomPurpose))
      context.randomPurpose = legalAction.payload.randomPurpose;
  }
  if (typeof legalAction.payload?.v1922RunnerEventAbility === "string") {
    context.v1922RunnerEventAbility =
      legalAction.payload.v1922RunnerEventAbility;
    if (typeof legalAction.payload.removedTags === "number")
      context.removedTags = legalAction.payload.removedTags;
    if (typeof legalAction.payload.runnerTagsAfter === "number")
      context.runnerTagsAfter = legalAction.payload.runnerTagsAfter;
    if (typeof legalAction.payload.returnedToGrip === "boolean")
      context.returnedToGrip = legalAction.payload.returnedToGrip;
    if (typeof legalAction.payload.paidCredits === "number")
      context.paidCredits = legalAction.payload.paidCredits;
    if (typeof legalAction.payload.runnerCreditsAfter === "number")
      context.runnerCreditsAfter = legalAction.payload.runnerCreditsAfter;
    if (typeof legalAction.payload.runnerClicksAfter === "number")
      context.runnerClicksAfter = legalAction.payload.runnerClicksAfter;
    if (typeof legalAction.payload.temporaryProgramInstallCredits === "number")
      context.temporaryProgramInstallCredits =
        legalAction.payload.temporaryProgramInstallCredits;
    if (
      typeof legalAction.payload.valuPakProgramInstallActionsRemaining ===
      "number"
    ) {
      context.valuPakProgramInstallActionsRemaining =
        legalAction.payload.valuPakProgramInstallActionsRemaining;
    }
    if (
      typeof legalAction.payload.valuPakTemporaryProgramInstallCreditsAfter ===
      "number"
    ) {
      context.valuPakTemporaryProgramInstallCreditsAfter =
        legalAction.payload.valuPakTemporaryProgramInstallCreditsAfter;
    }
    if (legalAction.payload.valuPakInstallActionSpent === true)
      context.valuPakInstallActionSpent = true;
    if (legalAction.payload.valuPakSequenceStopped === true)
      context.valuPakSequenceStopped = true;
    if (
      typeof legalAction.payload.valuPakRestrictedActionsForgone === "number"
    ) {
      context.valuPakRestrictedActionsForgone =
        legalAction.payload.valuPakRestrictedActionsForgone;
    }
    if (
      typeof legalAction.payload.valuPakTemporaryCreditsReturned === "number"
    ) {
      context.valuPakTemporaryCreditsReturned =
        legalAction.payload.valuPakTemporaryCreditsReturned;
    }
    if (typeof legalAction.payload.derezzedCount === "number")
      context.derezzedCount = legalAction.payload.derezzedCount;
    if (typeof legalAction.payload.targetCardDefinitionId === "number")
      context.targetCardDefinitionId =
        legalAction.payload.targetCardDefinitionId;
    if (typeof legalAction.payload.targetServerLabel === "string")
      context.targetServerLabel = legalAction.payload.targetServerLabel;
    if (typeof legalAction.payload.targetIcePositionLabel === "string")
      context.targetIcePositionLabel =
        legalAction.payload.targetIcePositionLabel;
    if (typeof legalAction.payload.targetVisibility === "string")
      context.targetVisibility = legalAction.payload.targetVisibility;
    if (typeof legalAction.payload.corpDecision === "string")
      context.corpDecision = legalAction.payload.corpDecision;
    if (typeof legalAction.payload.rezCostPaid === "number")
      context.rezCostPaid = legalAction.payload.rezCostPaid;
    if (typeof legalAction.payload.trashedCount === "number")
      context.trashedCount = legalAction.payload.trashedCount;
    if (typeof legalAction.payload.retainedCount === "number")
      context.retainedCount = legalAction.payload.retainedCount;
    if (typeof legalAction.payload.discardedCount === "number")
      context.discardedCount = legalAction.payload.discardedCount;
    if (typeof legalAction.payload.corpCreditsAfter === "number")
      context.corpCreditsAfter = legalAction.payload.corpCreditsAfter;
  }
  if (typeof legalAction.payload?.v1922CorpOperationAbility === "string") {
    context.v1922CorpOperationAbility =
      legalAction.payload.v1922CorpOperationAbility;
    if (typeof legalAction.payload.gainedActions === "number")
      context.gainedActions = legalAction.payload.gainedActions;
    if (
      typeof legalAction.payload.edgerunnerTempsInstallActionsRemaining ===
      "number"
    ) {
      context.edgerunnerTempsInstallActionsRemaining =
        legalAction.payload.edgerunnerTempsInstallActionsRemaining;
    }
    if (typeof legalAction.payload.corpClicksAfter === "number")
      context.corpClicksAfter = legalAction.payload.corpClicksAfter;
  }
  if (typeof legalAction.payload?.v1922CorpIceAbility === "string") {
    context.v1922CorpIceAbility = legalAction.payload.v1922CorpIceAbility;
    if (typeof legalAction.payload.breakSubroutineBaseCost === "number")
      context.breakSubroutineBaseCost =
        legalAction.payload.breakSubroutineBaseCost;
    if (typeof legalAction.payload.breakSubroutineAdditionalCost === "number")
      context.breakSubroutineAdditionalCost =
        legalAction.payload.breakSubroutineAdditionalCost;
    if (typeof legalAction.payload.breakSubroutineTotalCost === "number")
      context.breakSubroutineTotalCost =
        legalAction.payload.breakSubroutineTotalCost;
    if (typeof legalAction.payload.sourceDefinitionId === "number")
      context.sourceDefinitionId = legalAction.payload.sourceDefinitionId;
    if (typeof legalAction.payload.runLockActionsAdded === "number")
      context.runLockActionsAdded = legalAction.payload.runLockActionsAdded;
    if (typeof legalAction.payload.runLockActionsPending === "number")
      context.runLockActionsPending = legalAction.payload.runLockActionsPending;
    if (typeof legalAction.payload.jackOutAdditionalCost === "number")
      context.jackOutAdditionalCost = legalAction.payload.jackOutAdditionalCost;
    if (
      typeof legalAction.payload.viral15ProgramTrashChoiceOpened === "boolean"
    )
      context.viral15ProgramTrashChoiceOpened =
        legalAction.payload.viral15ProgramTrashChoiceOpened;
    if (
      typeof legalAction.payload.viral15ProgramTrashCandidateCount === "number"
    )
      context.viral15ProgramTrashCandidateCount =
        legalAction.payload.viral15ProgramTrashCandidateCount;
    if (typeof legalAction.payload.trashedCount === "number")
      context.trashedCount = legalAction.payload.trashedCount;
    if (typeof legalAction.payload.runnerCreditsAfter === "number")
      context.runnerCreditsAfter = legalAction.payload.runnerCreditsAfter;
  }
  if (legalAction.payload?.v1922EdgerunnerTempsInstallAction === true) {
    context.v1922CorpOperationAbility = "install_action_bundle";
    if (legalAction.payload.edgerunnerTempsInstallActionSpent === true)
      context.edgerunnerTempsInstallActionSpent = true;
    if (
      typeof legalAction.payload.edgerunnerTempsInstallActionsRemaining ===
      "number"
    ) {
      context.edgerunnerTempsInstallActionsRemaining =
        legalAction.payload.edgerunnerTempsInstallActionsRemaining;
    }
  }
  if (typeof legalAction.payload?.v1921RunnerEventAbility === "string") {
    context.v1921RunnerEventAbility =
      legalAction.payload.v1921RunnerEventAbility;
    if (typeof legalAction.payload.v1921DieRoll === "number")
      context.v1921DieRoll = legalAction.payload.v1921DieRoll;
    if (
      Array.isArray(legalAction.payload.randomDiceLoopRolls) ||
      typeof legalAction.payload.randomDiceLoopRolls === "string"
    )
      context.randomDiceLoopRolls = legalAction.payload.randomDiceLoopRolls;
    for (const key of [
      "randomDiceSplitGainedCredits",
      "randomDiceSplitSetAsideDice",
      "randomDiceLoopRolledDice",
      "randomDiceLoopQueuedBeforeRolls",
      "randomDiceLoopQueuedAfterRolls",
      "randomDiceLoopRemainingDice",
      "gainedCredits",
      "runnerCreditsAfter",
    ]) {
      const value = legalAction.payload[key];
      if (typeof value === "number") context[key] = value;
    }
    if (typeof legalAction.payload.randomDiceSplitChoiceOpened === "boolean")
      context.randomDiceSplitChoiceOpened =
        legalAction.payload.randomDiceSplitChoiceOpened;
    if (typeof legalAction.payload.randomDiceLoopComplete === "boolean")
      context.randomDiceLoopComplete =
        legalAction.payload.randomDiceLoopComplete;
    if (typeof legalAction.payload.randomCounterAfter === "number")
      context.randomCounterAfter = legalAction.payload.randomCounterAfter;
    if (isRandomPurposeCode(legalAction.payload.randomPurpose))
      context.randomPurpose = legalAction.payload.randomPurpose;
  }
  if (typeof legalAction.payload?.v1921RunnerResourceAbility === "string") {
    context.v1921RunnerResourceAbility =
      legalAction.payload.v1921RunnerResourceAbility;
    if (typeof legalAction.payload.v1921DieRoll === "number")
      context.v1921DieRoll = legalAction.payload.v1921DieRoll;
    if (typeof legalAction.payload.randomCounterAfter === "number")
      context.randomCounterAfter = legalAction.payload.randomCounterAfter;
    if (isRandomPurposeCode(legalAction.payload.randomPurpose))
      context.randomPurpose = legalAction.payload.randomPurpose;
  }
}
