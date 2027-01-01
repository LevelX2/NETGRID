import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { actionCreditCost } from "../../mechanics/action-cost";
import { publicInstallationOf } from "../state/public-installation";
import { copyPublicFields, type PublicPayload } from "./public-field-copy";
import { PUBLIC_HIDDEN_ZONE_FIELDS } from "./public-hidden-zone-fields";

type PublicContext = Record<string, unknown>;

export function applyPublicHiddenZoneContext(
  legalAction: LegalAction,
  context: PublicContext,
  state: GameState,
): void {
  const payload = legalAction.payload;
  if (!payload) return;
  applyRunnerPileShuffle(payload, context);
  applyRecoveryChronicle(legalAction, payload, context);
  applyScoredAgendaFreeRez(payload, context);
  applyNewRemoteScoreOffer(legalAction, payload, context);
  applyRdReorderDraw(payload, context);
  applyRunnerRdInspectionDecision(payload, context);
  if (payload.hiddenZoneBarrier !== true) return;

  context.hiddenZoneBarrier = true;
  context.hiddenZoneAction = payload.hiddenZoneAction;
  context.redactedKind = "hidden_zone";
  copyPublicFields(payload, context, PUBLIC_HIDDEN_ZONE_FIELDS);
  applyPublicCardReferences(payload, context, state);
  applyRestrictedValues(payload, context);
  HIDDEN_ZONE_ACTIONS[String(payload.hiddenZoneAction)]?.(
    payload,
    context,
    legalAction,
  );
}

function applyRunnerPileShuffle(
  payload: PublicPayload,
  context: PublicContext,
): void {
  const pile = payload.runnerPileShuffled;
  if (
    (pile !== "stack" && pile !== "heap") ||
    typeof payload.runnerPileShuffleCount !== "number"
  )
    return;
  context.runnerPileShuffled = pile;
  context.runnerPileShuffleCount = payload.runnerPileShuffleCount;
}

function applyRecoveryChronicle(
  legalAction: LegalAction,
  payload: PublicPayload,
  context: PublicContext,
): void {
  const gripReturn = legalAction.runnerGripReturnChronicle?.receipt;
  const archives = legalAction.corpArchivesRecoveryChronicle?.receipt;
  if (gripReturn || archives?.phase === "opened")
    copyPublicFields(payload, context, { number: ["normalCreditsSpent"] });
  if (
    gripReturn?.sourceZone === "hosted_on_source" &&
    typeof payload.normalCreditsSpent === "number"
  )
    context.hostedProgramCountAfter = gripReturn.hostedProgramCountAfter;
  if (archives?.phase === "completed")
    copyPublicFields(payload, context, {
      flag: ["corpArchivesRecoveryReveal"],
    });
}

/** Only the chosen, revealed ICE and its public position are observable. Never
 * publish the physical target id from the private selection. */
function applyScoredAgendaFreeRez(
  payload: PublicPayload,
  context: PublicContext,
): void {
  if (typeof payload.scoredAgendaFreeRezChoiceOpened === "boolean")
    copyPublicFields(payload, context, {
      boolean: ["scoredAgendaFreeRezChoiceOpened"],
      number: ["scoredAgendaFreeRezCandidateCount"],
    });
  if (typeof payload.scoredAgendaFreeRezFreeRez !== "boolean") return;
  copyPublicFields(payload, context, {
    boolean: ["scoredAgendaFreeRezFreeRez"],
    number: ["scoredAgendaFreeRezSourceDefinitionId"],
    flag: ["scoredAgendaFreeRezDeclined"],
  });
  if (!payload.scoredAgendaFreeRezFreeRez) return;
  context.scoredAgendaFreeRezTargetDefinitionId =
    payload.scoredAgendaFreeRezTargetDefinitionId;
  context.scoredAgendaFreeRezPosition = payload.scoredAgendaFreeRezPosition;
  copyPublicFields(payload, context, { flag: ["archivesIceHostChoiceOpened"] });
}

function applyNewRemoteScoreOffer(
  legalAction: LegalAction,
  payload: PublicPayload,
  context: PublicContext,
): void {
  if (
    legalAction.type !== "score_agenda" ||
    typeof payload.hqToNewRemoteInstallRezChoiceOpened !== "boolean"
  )
    return;
  copyPublicFields(payload, context, {
    boolean: ["hqToNewRemoteInstallRezChoiceOpened"],
    number: [
      "newDataFortLockSourceDefinitionId",
      "installedCount",
      "temporaryCreditsProvided",
      "temporaryCreditsSpent",
      "temporaryCreditsReturned",
      "corpCreditsSpent",
    ],
  });
}

function applyRdReorderDraw(
  payload: PublicPayload,
  context: PublicContext,
): void {
  if (
    payload.corpRdReorderDrawResolved !== true &&
    payload.corpRdReorderDrawPending !== true
  )
    return;
  requireBound(
    isInteger(payload.corpRdReorderSourceDefinitionId),
    "public_rd_reorder_source_unbound",
  );
  copyPublicFields(payload, context, {
    boolean: ["corpRdReorderDrawResolved", "corpRdReorderDrawPending"],
    number: [
      "corpRdReorderSourceDefinitionId",
      "corpRdReorderArrangedCount",
      "corpRdReorderDrawnCount",
      "arrangedCount",
    ],
  });
}

function applyRunnerRdInspectionDecision(
  payload: PublicPayload,
  context: PublicContext,
): void {
  const decision = payload.runnerRdInspectionDecision;
  if (decision !== "shuffled" && decision !== "declined") return;
  requireBound(
    isInteger(payload.sourceDefinitionId) &&
      isInteger(payload.runnerInspectionCount) &&
      isInteger(payload.runnerRdShuffleDeckCount) &&
      payload.runnerRdShuffleCreditsPaid === (decision === "shuffled" ? 1 : 0),
    "public_runner_rd_inspection_shuffle_unbound",
  );
  copyPublicFields(payload, context, {
    string: ["runnerRdInspectionDecision"],
    number: [
      "sourceDefinitionId",
      "runnerInspectionCount",
      "runnerRdShuffleDeckCount",
      "runnerRdShuffleCreditsPaid",
    ],
  });
}

/** Instance ids leave the engine only as references to a public position. */
function applyPublicCardReferences(
  payload: PublicPayload,
  context: PublicContext,
  state: GameState,
): void {
  if (typeof payload.revealedInstalledCardInstanceId === "string")
    context.revealedInstalledCardInstanceId = publicInstallationOf(
      state,
      payload.revealedInstalledCardInstanceId,
    );
  if (typeof payload.exposedCardInstanceIds === "string")
    context.exposedCardInstanceIds = payload.exposedCardInstanceIds
      .split(",")
      .filter(Boolean)
      .map((id) => publicInstallationOf(state, id))
      .join(",");
}

function applyRestrictedValues(
  payload: PublicPayload,
  context: PublicContext,
): void {
  const { trashedCardType, exposedArea, exposedIndex } = payload;
  if (
    trashedCardType === "program" ||
    trashedCardType === "hardware" ||
    trashedCardType === "daemon"
  )
    context.trashedCardType = trashedCardType;
  if (exposedArea === "root" || exposedArea === "ice")
    context.exposedArea = exposedArea;
  if (Number.isInteger(exposedIndex) && Number(exposedIndex) >= 0)
    context.exposedIndex = exposedIndex;
}

type HiddenZoneActionContext = (
  payload: PublicPayload,
  context: PublicContext,
  legalAction: LegalAction,
) => void;

/** Facts that only one hidden-zone action publishes. An incomplete result is an
 * engine error and must not be published in part. */
const HIDDEN_ZONE_ACTIONS: Readonly<
  Record<string, HiddenZoneActionContext | undefined>
> = {
  hq_to_new_remote_install_sequence: applyCreatedServer,
  hq_to_new_remote_rez_sequence: applyCreatedServer,
  license_trash_rd_top: (payload, context) =>
    applyLicenseRdChange(
      payload,
      context,
      payload.hiddenZoneMutationKind === "move" &&
        payload.hiddenZoneAffectedCardCount === 1,
    ),
  license_archives_into_rd: (payload, context) =>
    applyLicenseRdChange(
      payload,
      context,
      payload.hiddenZoneMutationKind === "shuffle" &&
        typeof payload.hiddenZoneOrderChanged === "boolean",
    ),
  runner_start_private_inspection: applyRunnerPrivateInspection,
  trash_rd_for_income: (payload, context) => {
    requireBound(
      isInteger(payload.trashedCardsCount, 0) &&
        isInteger(payload.operationRdTrashCredits),
      "public_rd_trash_income_unbound",
    );
    copyPublicFields(payload, context, {
      number: ["trashedCardsCount", "operationRdTrashCredits"],
    });
  },
  corp_draw_then_order_hq_on_rd: (payload, context) => {
    requireBound(
      (payload.orderedHqOnRdStatus === "offered" ||
        payload.orderedHqOnRdStatus === "placed") &&
        isInteger(payload.orderedHqOnRdCount, 1) &&
        (payload.orderedHqOnRdDrawnCount === undefined ||
          isInteger(payload.orderedHqOnRdDrawnCount)),
      "public_ordered_hq_on_rd_unbound",
    );
    copyPublicFields(payload, context, {
      string: ["orderedHqOnRdStatus"],
      number: ["orderedHqOnRdCount", "orderedHqOnRdDrawnCount"],
    });
  },
  operation_install_hq_ice_innermost: (payload, context) => {
    requireBound(
      typeof payload.operationInnermostIceServerId === "string" &&
        payload.operationInnermostIceInstalledCount === 1 &&
        payload.operationInnermostIceInstallCostPaid === 0 &&
        payload.operationInnermostIcePosition === 1,
      "public_innermost_ice_install_unbound",
    );
    copyPublicFields(payload, context, {
      string: ["operationInnermostIceServerId"],
      number: [
        "operationInnermostIceInstalledCount",
        "operationInnermostIceInstallCostPaid",
        "operationInnermostIcePosition",
      ],
    });
  },
  p3_37_search_stack_to_grip: applyStackSearch,
  draw_discard: applyCorpDiscardResult,
  discard_gain_draw: applyCorpDiscardResult,
  archives_bottom: (payload, context, legalAction) => {
    requireBound(
      isInteger(payload.sourceDefinitionId),
      "public_archives_bottom_source_unbound",
    );
    context.sourceDefinitionId = payload.sourceDefinitionId;
    requireBound(
      legalAction.type !== "resolve_choice" ||
        isInteger(payload.targetCardDefinitionId),
      "public_archives_bottom_target_unbound",
    );
  },
  access_recovery: (payload, context) => {
    requireBound(
      typeof payload.accessRecoveryUsed === "boolean" &&
        isInteger(payload.accessRecoveryCreditsPaid) &&
        isInteger(payload.accessRecoveryTargetDefinitionId) &&
        isInteger(payload.sourceDefinitionId),
      "public_access_recovery_result_invalid",
    );
    copyPublicFields(payload, context, {
      boolean: ["accessRecoveryUsed"],
      number: [
        "sourceDefinitionId",
        "accessRecoveryCreditsPaid",
        "accessRecoveryTargetDefinitionId",
      ],
    });
  },
  upgrade_exchange: (payload, context) =>
    copyPublicFields(payload, context, {
      boolean: ["upgradeExchangeRezzed"],
      number: [
        "upgradeExchangeSourceDefinitionId",
        "upgradeExchangePredecessorDefinitionId",
        "upgradeExchangeCreditsPaid",
        "upgradeExchangeReplacementDefinitionId",
        "revealedInstalledCardDefinitionId",
      ],
      string: [
        "upgradeExchangeServerId",
        "upgradeExchangeStatus",
        "revealedInstalledServerId",
      ],
    }),
  hq_upgrade_install: (payload, context) =>
    copyPublicFields(payload, context, {
      number: [
        "upgradeBuildSourceDefinitionId",
        "upgradeBuildInstalledCount",
        "upgradeBuildCreditsPaid",
        "upgradeBuildDrawCount",
      ],
      string: ["upgradeBuildStatus", "upgradeBuildServerId"],
    }),
  score_draw_or_install: applyScoreBuild,
  scored_ice_install: applyScoreBuild,
  schematics_search_engine_expose_installed_cards: applyInstalledExposure,
  schematics_search_engine_expose_installed_cards_review:
    applyInstalledExposure,
  schematics_search_engine_expose_installed_cards_finish:
    applyInstalledExposure,
  ordered_fort_rebuild_sequence: (payload, context, legalAction) => {
    copyPublicFields(payload, context, {
      boolean: ["orderedFortRebuildChoiceOpened"],
      number: ["removedCardCount"],
    });
    if (legalAction.type === "rez_card")
      context.rezCostPaid = actionCreditCost(legalAction);
  },
};

function applyCreatedServer(
  payload: PublicPayload,
  context: PublicContext,
): void {
  copyPublicFields(payload, context, { string: ["createdServerId"] });
}

function applyLicenseRdChange(
  payload: PublicPayload,
  context: PublicContext,
  matchesAction: boolean,
): void {
  requireBound(
    matchesAction &&
      isInteger(payload.hiddenZoneAffectedCardCount, 1) &&
      payload.hiddenZoneContentsChanged === true &&
      payload.hiddenZoneChangesRd === true,
    "public_license_hidden_rd_change_unbound",
  );
  copyPublicFields(payload, context, {
    string: ["hiddenZoneMutationKind"],
    number: ["hiddenZoneAffectedCardCount"],
    boolean: [
      "hiddenZoneContentsChanged",
      "hiddenZoneChangesRd",
      "hiddenZoneOrderChanged",
    ],
  });
}

function applyRunnerPrivateInspection(
  payload: PublicPayload,
  context: PublicContext,
): void {
  requireBound(
    isInteger(payload.runnerInspectionCount) &&
      (payload.runnerInspectionStatus === "shown" ||
        payload.runnerInspectionStatus === "done"),
    "public_runner_inspection_unbound",
  );
  copyPublicFields(payload, context, {
    number: ["runnerInspectionCount"],
    string: ["runnerInspectionStatus"],
    boolean: ["runnerRdInspectionShuffleOffered"],
  });
  const zone = payload.runnerInspectionZone;
  if (zone === "stack" || zone === "rd") context.runnerInspectionZone = zone;
}

/** A search names its result only when the card text makes it public. */
function applyStackSearch(
  payload: PublicPayload,
  context: PublicContext,
): void {
  const { searchFilter, sourceDefinitionId } = payload;
  const revealsHardware =
    searchFilter === "hardware" &&
    typeof sourceDefinitionId === "number" &&
    engineCardByDefinitionId(sourceDefinitionId)?.engine.runnerTerritory;
  if (
    searchFilter !== "cyberpunk_resource" &&
    searchFilter !== "resource" &&
    !revealsHardware
  )
    return;
  copyPublicFields(payload, context, {
    string: ["searchFilter", "revealedCardDefinitionIds"],
  });
}

function applyCorpDiscardResult(
  payload: PublicPayload,
  context: PublicContext,
): void {
  requireBound(
    isInteger(payload.sourceDefinitionId) &&
      isInteger(payload.corpDiscardCreditsGained) &&
      typeof payload.corpDiscardCreditGainPending === "boolean",
    "public_corp_discard_result_unbound",
  );
  copyPublicFields(payload, context, {
    number: ["sourceDefinitionId", "corpDiscardCreditsGained"],
    boolean: ["corpDiscardCreditGainPending"],
  });
}

function applyScoreBuild(payload: PublicPayload, context: PublicContext): void {
  copyPublicFields(payload, context, {
    number: [
      "scoreBuildSourceDefinitionId",
      "scoreBuildDrawCount",
      "scoreBuildCreditsPaid",
      "scoreBuildIcePosition",
    ],
    string: ["scoreBuildStatus", "scoreBuildServerId", "scoreBuildPlacement"],
  });
}

function applyInstalledExposure(
  payload: PublicPayload,
  context: PublicContext,
): void {
  if (payload.effectSide === "runner") context.effectSide = "runner";
  if (typeof payload.breachId === "string")
    copyPublicFields(payload, context, {
      string: ["breachId", "accessServerId"],
    });
}

function requireBound(valid: boolean, code: string): void {
  if (!valid) throw Error(code);
}

function isInteger(
  value: unknown,
  minimum = Number.MIN_SAFE_INTEGER,
): value is number {
  return Number.isSafeInteger(value) && Number(value) >= minimum;
}
