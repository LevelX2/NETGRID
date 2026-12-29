import {
  CHRONICLE_START_SLOTS,
  isChoiceSourceOf,
  isValidDrawInstallReceipt,
  readPublicChroniclePart,
  type GameState,
  type LegalAction,
  type PublicEventPayload,
} from "@netgrid/shared";
import { revealedSearchInstallEffect } from "../install/runner-draw-install-state";

/** The canonical draw/install facts remain in their existing payload fields. */
export function publicRunnerDrawInstallContext(
  before: GameState,
  state: GameState,
  action: LegalAction,
) : Pick<PublicEventPayload, "chronicleParts" | "revealedSearchInstall"> {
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
function publicRevealedSearchInstallContext(before: GameState, state: GameState, action: LegalAction): Pick<PublicEventPayload, "chronicleParts" | "revealedSearchInstall"> {
  const report = action.revealedSearchInstallChronicle;
  const previous = before.pendingChoice, next = state.pendingChoice;
  const p = action.payload;
  const previousSearch = before.pendingRunnerDrawInstall?.searchResult;
  const nextSearch = state.pendingRunnerDrawInstall?.searchResult;
  const opening = action.type === "play_event" && next && isChoiceSourceOf(next.source, "p3_37.search_stack_to_grip") &&
    next.sourceCardDefinitionId !== undefined && next.cardSearchPresentation?.selectableFilter !== undefined &&
    revealedSearchInstallEffect(next.sourceCardDefinitionId, next.cardSearchPresentation.selectableFilter);
  const resolving = action.type === "resolve_choice" && previous && isChoiceSourceOf(previous.source, "p3_37.search_stack_to_grip") &&
    previous.sourceCardDefinitionId !== undefined && previous.cardSearchPresentation?.selectableFilter !== undefined &&
    revealedSearchInstallEffect(previous.sourceCardDefinitionId, previous.cardSearchPresentation.selectableFilter);
  const continuing = p?.drawInstallFromSearch === true &&
    previousSearch !== undefined && before.pendingRunnerDrawInstall !== undefined &&
    revealedSearchInstallEffect(before.pendingRunnerDrawInstall.sourceDefinitionId, previousSearch.filter);
  if (!report) {
    if (opening || resolving || continuing) throw Error("public_revealed_search_install_report_missing");
    return {};
  }
  const { cursor, sourceDefinitionId, receipt } = report;
  const { phase } = receipt;
  if (cursor.startId !== CHRONICLE_START_SLOTS.revealedSearchInstall || cursor.lastReportedStateVersion !== state.stateVersion)
    throw Error("public_revealed_search_install_origin_invalid");
  const matches = (stored: typeof cursor | undefined) => stored?.originStateVersion === cursor.originStateVersion && stored.startId === cursor.startId;
  if (phase === "opened") {
    if (!opening || next.sourceCardDefinitionId !== sourceDefinitionId ||
        !matches(next.revealedSearchInstallChronicle) || cursor.step !== 0 ||
        cursor.originStateVersion !== state.stateVersion)
      throw Error("public_revealed_search_install_open_invalid");
  } else if (cursor.step === 1) {
    if (!resolving || previous.sourceCardDefinitionId !== sourceDefinitionId ||
        !matches(previous.revealedSearchInstallChronicle) ||
        p?.selectedCount !== receipt.foundDefinitionIds.length || p.movedCardCount !== receipt.foundDefinitionIds.length ||
        p.shufflePerformed !== true ||
        (receipt.foundDefinitionIds.length > 0 &&
          (p.publicRevealKind !== "reveal" || p.revealedCount !== receipt.foundDefinitionIds.length ||
           p.publicRevealDefinitionId !== receipt.foundDefinitionIds[0] ||
           (receipt.foundDefinitionIds.length > 1 && p.publicRevealDefinitionIds !== receipt.foundDefinitionIds.join(",")))))
      throw Error("public_revealed_search_install_result_invalid");
  } else {
    if (!continuing || before.pendingRunnerDrawInstall?.sourceDefinitionId !== sourceDefinitionId ||
        !matches(previousSearch?.chronicle) ||
        JSON.stringify(previousSearch?.targetCardIds.map(id => before.cardInstances[id]?.definitionId)) !== JSON.stringify(receipt.foundDefinitionIds) ||
        (nextSearch && !matches(nextSearch.chronicle)))
      throw Error("public_revealed_search_install_continuation_invalid");
  }
  const part = readPublicChroniclePart({
    originStateVersion: cursor.originStateVersion, startId: cursor.startId, step: cursor.step,
    owner: "runner", sourceDefinitionId,
    status: phase === "declined" ? "declined" : phase === "installed" || phase === "empty" || phase === "unavailable" ? "completed" : "open",
    receipt,
  });
  if (!part) throw Error("public_revealed_search_install_receipt_invalid");
  return { revealedSearchInstall: true, chronicleParts: [part] };
}
