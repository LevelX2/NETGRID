import { isChoiceSourceOf, bindChoiceSource } from "@netgrid/shared";
import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";

const PREFIX = "pre_access.top_rd_reorder_prefix";

function barrier(action: LegalAction | undefined, count: number) {
  if (action)
    action.payload = {
      ...action.payload,
      hiddenZoneBarrier: true,
      hiddenZoneAction: "successful_run_rd_prefix_reorder",
      arrangedCount: count,
    };
}

/** Suspend before constructing the breach, so every access sees the new order. */
export function startSuccessfulRunRdReorder(
  state: GameState,
  action?: LegalAction,
): boolean {
  const run = state.run;
  const count = run?.successfulRunRdTopReorderCount;
  if (count === undefined) return false;
  if (
    !run ||
    !Number.isSafeInteger(count) ||
    count < 1 ||
    run.attackedServerId !== "rd" ||
    !run.successfulRunSourceCardId ||
    !run.successfulRunSourceDefinitionId ||
    definitionFor(state, run.successfulRunSourceCardId).id !==
      run.successfulRunSourceDefinitionId ||
    state.pendingChoice ||
    run.breach ||
    run.accessedCardId
  )
    throw Error("RUN_RD_REORDER_BINDING_INVALID");
  delete run.successfulRunRdTopReorderCount;
  const ids = state.corp.rd.slice(0, count);
  barrier(action, ids.length);
  if (!ids.length) return false;
  state.run = { ...run, phase: "access", successful: true };
  state.pendingChoice = {
    choiceId: `successful_run_rd_reorder:${run.runId}:${state.stateVersion + 1}`,
    source: bindChoiceSource(PREFIX, {
      runId: run.runId,
      stateVersion: state.stateVersion + 1,
    }),
    sourceCardInstanceId: run.successfulRunSourceCardId,
    sourceCardDefinitionId: run.successfulRunSourceDefinitionId,
    side: "runner",
    kind: "select_cards",
    presentationKey: "generic_select_cards",
    prompt:
      "F&E-Spitze vor den Zugriffen in der gewünschten Reihenfolge anordnen",
    options: ids.map((id) => ({
      id,
      value: id,
      label: definitionFor(state, id).title,
      publicLabel: "Karte",
      metadata: {
        targetCardInstanceId: id,
        targetDefinitionId: definitionFor(state, id).id,
      },
    })),
    minSelections: ids.length,
    maxSelections: ids.length,
    selectionOrdering: "ordered",
    deckTopOrderPresentation: { deck: "rd", drawCount: 0 },
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  return true;
}

/** Validate the exact private prefix and complete permutation before mutation. */
export function resolveSuccessfulRunRdReorder(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
  selectedIds: string[],
): boolean {
  const choice = state.pendingChoice;
  if (!isChoiceSourceOf(choice?.source, PREFIX)) return false;
  const run = state.run;
  const ids = choice.options.map((o) => o.id);
  if (
    !run ||
    run.attackedServerId !== "rd" ||
    !run.successful ||
    run.phase !== "access" ||
    run.breach ||
    run.accessedCardId ||
    choice.source !==
      bindChoiceSource(PREFIX, {
        runId: run.runId,
        stateVersion: state.stateVersion,
      }) ||
    choice.stateVersion !== state.stateVersion ||
    choice.sourceCardInstanceId !== run.successfulRunSourceCardId ||
    choice.sourceCardDefinitionId !== run.successfulRunSourceDefinitionId ||
    choice.side !== "runner" ||
    playerAction.side !== "runner" ||
    choice.kind !== "select_cards" ||
    choice.selectionOrdering !== "ordered" ||
    choice.minSelections !== ids.length ||
    choice.maxSelections !== ids.length ||
    ids.length < 1 ||
    new Set(ids).size !== ids.length ||
    ids.some(
      (id, i) => state.corp.rd[i] !== id || choice.options[i]?.value !== id,
    ) ||
    selectedIds.length !== ids.length ||
    new Set(selectedIds).size !== ids.length ||
    selectedIds.some((id) => !ids.includes(id))
  )
    throw Error("RUN_RD_REORDER_PERMUTATION_INVALID");
  state.corp.rd.splice(0, ids.length, ...selectedIds);
  delete state.pendingChoice;
  barrier(action, ids.length);
  return true;
}
