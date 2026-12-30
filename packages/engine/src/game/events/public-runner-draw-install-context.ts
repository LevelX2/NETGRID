import {
  CHRONICLE_START_SLOTS,
  isChoiceSourceOf,
  isValidDrawInstallReceipt,
  readPublicChroniclePart,
  type GameState,
  type LegalAction,
  type PublicEventPayload,
} from "@netgrid/shared";
import { gripTrashSearchCapability, revealedSearchInstallEffect, searchOnlyChoiceProfile } from "../install/runner-draw-install-state";

/** The canonical draw/install facts remain in their existing payload fields. */
export function publicRunnerDrawInstallContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
) : Pick<PublicEventPayload, "chronicleParts" | "revealedSearchInstall" | "revealedSearchActivationPaidCredits"> {
  const search = publicRevealedSearchInstallContext(before, state, action);
  const payload = action.payload;
  const cursor = action.drawInstallChronicle;
  if (cursor === undefined) return search;
  if (!payload) throw Error("public_draw_install_receipt_missing");
  const { originStateVersion, startId, step, lastReportedStateVersion } = cursor;
  const phase = payload.drawInstallStatus;
  const part = readPublicChroniclePart({
    originStateVersion, startId, step,
    owner: "runner",
    sourceDefinitionId: payload.drawInstallSourceDefinitionId,
    status: phase === "installed" ? "completed" : phase === "declined" ? "declined" : "open",
    receipt: { kind: "drawInstall" },
  });
  const bound = [before.pendingRunnerDrawInstall, state.pendingRunnerDrawInstall].some(pending =>
    pending !== undefined && pending.chronicle !== undefined &&
    pending.chronicle.originStateVersion === originStateVersion &&
    pending.chronicle.startId === startId &&
    pending.sourceDefinitionId === payload.drawInstallSourceDefinitionId);
  if (!part || !bound || lastReportedStateVersion !== state.stateVersion ||
      !isValidDrawInstallReceipt(payload))
    throw Error("public_draw_install_receipt_invalid");
  return { ...search, chronicleParts: [...(search.chronicleParts ?? []), part] };
}

/** Publish only the source and actual authorized revealed definitions from the native owner. */
function publicRevealedSearchInstallContext(before: GameState, state: GameState, action: LegalAction): Pick<PublicEventPayload, "chronicleParts" | "revealedSearchInstall" | "revealedSearchActivationPaidCredits"> {
  const report = action.revealedSearchInstallChronicle;
  const previous = before.pendingChoice, next = state.pendingChoice;
  const p = action.payload;
  const previousSearch = before.pendingRunnerDrawInstall?.searchResult;
  const nextSearch = state.pendingRunnerDrawInstall?.searchResult;
  const openingChoice = next && (isChoiceSourceOf(next.source, "p3_37.search_stack_to_grip") ||
    isChoiceSourceOf(next.source, "p3_37.search_trash_to_grip")) &&
    next.sourceCardDefinitionId !== undefined && next.cardSearchPresentation?.selectableFilter !== undefined;
  const openingInstall = (action.type === "play_event" || action.type === "activated_card_ability") && openingChoice &&
    isChoiceSourceOf(next.source, "p3_37.search_stack_to_grip") && next.cardSearchPresentation!.installFoundCard === true &&
    revealedSearchInstallEffect(next.sourceCardDefinitionId!, next.cardSearchPresentation!.selectableFilter);
  const openingSearchOnly = (action.type === "play_event" || action.type === "activated_card_ability") && openingChoice &&
    searchOnlyChoiceProfile(next);
  const opening = openingInstall || openingSearchOnly;
  const source = before.cardInstances[action.source];
  const gripTrashSearch = action.type === "play_event" && p?.runnerCostPenaltySupportWindowOpened !== true &&
    source && gripTrashSearchCapability(source.definitionId);
  const trashedIds = gripTrashSearch ? before.runner.grip.filter(id => id !== action.source) : [];
  const searchCount = Math.min(trashedIds.length, before.runner.stack.length);
  const direct = gripTrashSearch && searchCount === 0;
  if (gripTrashSearch && (action.side !== "runner" || p?.sourceDefinitionId !== source!.definitionId ||
      p.trashedCount !== trashedIds.length || p.searchedCount !== searchCount ||
      p.movedToGripCount !== 0 || p.stackShuffled !== !!direct ||
      trashedIds.some(id => !state.runner.heap.includes(id))))
    throw Error("public_revealed_search_prerequisite_invalid");
  const resolvingChoice = action.type === "resolve_choice" && previous &&
    (isChoiceSourceOf(previous.source, "p3_37.search_stack_to_grip") ||
      isChoiceSourceOf(previous.source, "p3_37.search_trash_to_grip")) &&
    previous.sourceCardDefinitionId !== undefined && previous.cardSearchPresentation?.selectableFilter !== undefined;
  const resolvingInstall = resolvingChoice && isChoiceSourceOf(previous.source, "p3_37.search_stack_to_grip") &&
    revealedSearchInstallEffect(previous.sourceCardDefinitionId!, previous.cardSearchPresentation!.selectableFilter);
  const resolvingSearchOnly = resolvingChoice && searchOnlyChoiceProfile(previous);
  const resolving = resolvingInstall || resolvingSearchOnly;
  const continuing = p?.drawInstallFromSearch === true &&
    previousSearch !== undefined && before.pendingRunnerDrawInstall !== undefined &&
    revealedSearchInstallEffect(before.pendingRunnerDrawInstall.sourceDefinitionId, previousSearch.filter);
  if (!report) {
    if (opening || resolving || continuing || direct) throw Error("public_revealed_search_install_report_missing");
    return {};
  }
  const { cursor, sourceDefinitionId, receipt } = report;
  const { phase } = receipt;
  const gripTrashedCount = "gripTrashedCount" in receipt ? receipt.gripTrashedCount : undefined;
  if (cursor.startId !== CHRONICLE_START_SLOTS.revealedSearchInstall || cursor.lastReportedStateVersion !== state.stateVersion)
    throw Error("public_revealed_search_install_origin_invalid");
  const matches = (stored: typeof cursor | undefined) => stored?.originStateVersion === cursor.originStateVersion && stored.startId === cursor.startId;
  if (phase === "searched" && cursor.step === 0) {
    if (!direct || next || source!.definitionId !== sourceDefinitionId ||
        cursor.originStateVersion !== state.stateVersion || receipt.searchVisibility !== "private" ||
        receipt.foundCount !== 0 || receipt.gripTrashedCount !== trashedIds.length ||
        p?.hiddenZoneAction !== "p3_37_search_stack_to_grip" || p.searchedZone !== "runner_stack" ||
        p.searchDestination !== "runner_grip" || p.selectedCount !== 0 || p.movedCardCount !== 0 ||
        p.shufflePerformed !== true || p.shuffled !== true ||
        p.publicRevealKind !== undefined || p.publicRevealDefinitionId !== undefined ||
        p.publicRevealDefinitionIds !== undefined || p.revealedCount !== undefined)
      throw Error("public_revealed_search_install_result_invalid");
  } else if (phase === "opened") {
    if (!opening || !next || next.sourceCardDefinitionId !== sourceDefinitionId ||
        !matches(next.revealedSearchInstallChronicle) || cursor.step !== 0 ||
        gripTrashedCount !== (gripTrashSearch ? trashedIds.length : undefined) ||
        next.revealedSearchOrigin?.gripTrashedCount !== gripTrashedCount ||
        (receipt.searchOnly === true) !== !!openingSearchOnly ||
        (receipt.searchVisibility === "private") !== (openingSearchOnly === "private") ||
        (receipt.searchSourceZone === "heap") !== (openingSearchOnly === "heap") ||
        (openingSearchOnly === "heap" && (receipt.shuffled !== false || action.type !== "play_event" ||
          p?.searchedZone !== "runner_heap" || p?.shufflePerformed !== false ||
          next.revealedSearchOrigin?.searchSourceZone !== "heap" || next.revealedSearchOrigin.shuffleAfterwards !== false)) ||
        (next.revealedSearchOrigin?.sourceCardInstanceId !== action.source ||
          next.revealedSearchOrigin?.sourceActionType !== action.type) ||
        cursor.originStateVersion !== state.stateVersion)
      throw Error("public_revealed_search_install_open_invalid");
  } else if (cursor.step === 1) {
    if (!resolving || !previous || previous.sourceCardDefinitionId !== sourceDefinitionId ||
        (phase === "searched") !== !!resolvingSearchOnly ||
        (receipt.searchVisibility === "private") !== (resolvingSearchOnly === "private") ||
        (receipt.searchSourceZone === "heap") !== (resolvingSearchOnly === "heap") ||
        (resolvingSearchOnly === "heap" && (receipt.shuffled !== false ||
          p?.searchedZone !== "runner_heap" || previous.revealedSearchOrigin?.searchSourceZone !== "heap" ||
          previous.revealedSearchOrigin.shuffleAfterwards !== false)) ||
        (resolvingSearchOnly && (previous.revealedSearchOrigin === undefined || nextSearch)) ||
        !matches(previous.revealedSearchInstallChronicle) || p?.shufflePerformed !== (resolvingSearchOnly !== "heap"))
      throw Error("public_revealed_search_install_result_invalid");
    if (receipt.searchVisibility === "private") {
      if (receipt.gripTrashedCount !== undefined || p.selectedCount !== receipt.foundCount || p.movedCardCount !== receipt.foundCount ||
          p.publicRevealKind !== undefined || p.publicRevealDefinitionId !== undefined ||
          p.publicRevealDefinitionIds !== undefined || (p.revealedCount !== undefined && p.revealedCount !== 0))
        throw Error("public_revealed_search_install_result_invalid");
    } else if (p.selectedCount !== receipt.foundDefinitionIds.length || p.movedCardCount !== receipt.foundDefinitionIds.length ||
        (receipt.foundDefinitionIds.length > 0 &&
          (p.publicRevealKind !== "reveal" || p.revealedCount !== receipt.foundDefinitionIds.length ||
           p.publicRevealDefinitionId !== receipt.foundDefinitionIds[0] ||
           (receipt.foundDefinitionIds.length > 1 && p.publicRevealDefinitionIds !== receipt.foundDefinitionIds.join(",")))))
      throw Error("public_revealed_search_install_result_invalid");
  } else {
    if (receipt.searchVisibility === "private" || !continuing || before.pendingRunnerDrawInstall?.sourceDefinitionId !== sourceDefinitionId ||
        !matches(previousSearch?.chronicle) ||
        JSON.stringify(previousSearch?.targetCardIds.map(id => before.cardInstances[id]?.definitionId)) !== JSON.stringify(receipt.foundDefinitionIds) ||
        (nextSearch && !matches(nextSearch.chronicle)))
      throw Error("public_revealed_search_install_continuation_invalid");
  }
  const part = readPublicChroniclePart({
    originStateVersion: cursor.originStateVersion, startId: cursor.startId, step: cursor.step,
    owner: "runner", sourceDefinitionId,
    status: phase === "declined" ? "declined" : phase === "installed" || phase === "empty" || phase === "unavailable" || phase === "searched" ? "completed" : "open",
    receipt,
  });
  if (!part) throw Error("public_revealed_search_install_receipt_invalid");
  const activationPayment = phase === "opened" && action.type === "activated_card_ability"
    ? p?.revealedSearchActivationPaidCredits : undefined;
  if (phase === "opened" && action.type === "activated_card_ability" &&
      (typeof activationPayment !== "number" || !Number.isSafeInteger(activationPayment) || activationPayment < 0))
    throw Error("public_revealed_search_activation_payment_missing");
  return { revealedSearchInstall: true, chronicleParts: [part],
    ...(typeof activationPayment === "number" ? { revealedSearchActivationPaidCredits: activationPayment } : {}) };
}
