import { bindChoiceSource } from "@netgrid/shared";
import type { CorpHandArchiveEffectImplementation } from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import { drawCorpCards } from "../state/draw-random";

type Sequence = Extract<
  NonNullable<GameState["corpHandArchiveSequence"]>,
  { kind: "rd_reorder_draw" }
>;
type Effect = Extract<
  CorpHandArchiveEffectImplementation,
  { kind: "corp_rd_top_reorder_then_draw" }
>;

function markBarrier(action: LegalAction, arrangedCount: number) {
  action.payload = {
    ...(action.payload ?? {}),
    hiddenZoneBarrier: true,
    hiddenZoneAction: "rd_reorder_draw",
    arrangedCount,
  };
}

function drawAfterReorder(
  state: GameState,
  action: LegalAction,
  sequence: Sequence,
  arrangedCount: number,
) {
  delete state.pendingChoice;
  sequence.stage = "drawing";
  markBarrier(action, arrangedCount);
  const hqBefore = state.corp.hq.length;
  drawCorpCards(state, sequence.drawCount, {
    kind: "corp_hand_archive",
    sourceCardId: sequence.sourceId,
    sourceDefinitionId: sequence.sourceDefinitionId,
  });
  if (!state.pendingCorpDraw) {
    recordCorpRdReorderDrawResult(action, sequence, state.corp.hq.length - hqBefore);
    delete state.corpHandArchiveSequence;
  } else {
    action.payload = { ...action.payload, corpRdReorderDrawPending: true,
      corpRdReorderSourceDefinitionId: sequence.sourceDefinitionId };
  }
}

/** Publishes only actual count results from the ordinary draw continuation. */
export function recordCorpRdReorderDrawResult(action: LegalAction, sequence: Sequence, drawnCount: number) {
  if (!Number.isSafeInteger(drawnCount) || drawnCount < 0)
    throw Error("corp_rd_reorder_draw_result_missing");
  action.payload = { ...action.payload, corpRdReorderDrawResolved: true,
    corpRdReorderSourceDefinitionId: sequence.sourceDefinitionId,
    corpRdReorderArrangedCount: sequence.topCardIds.length,
    corpRdReorderDrawnCount: drawnCount };
}

/** Inspect the entire available prefix, capped by the printed maximum. */
export function startCorpRdReorderDraw(
  state: GameState,
  action: LegalAction,
  sourceId: string,
  effect: Effect,
) {
  if (
    !Number.isSafeInteger(effect.maxLookCount) ||
    effect.maxLookCount < 1 ||
    !Number.isSafeInteger(effect.drawCount) ||
    effect.drawCount < 1 ||
    effect.visibility !== "hidden_info_barrier"
  )
    throw Error("corp_rd_reorder_draw_contract_invalid");
  const sequence: Sequence = {
    kind: "rd_reorder_draw",
    sourceId,
    sourceDefinitionId: definitionFor(state, sourceId).id,
    maxLookCount: effect.maxLookCount,
    drawCount: effect.drawCount,
    topCardIds: state.corp.rd.slice(0, effect.maxLookCount),
    stage: "arrange",
  };
  state.corpHandArchiveSequence = sequence;
  const count = sequence.topCardIds.length;
  if (count < 2) {
    drawAfterReorder(state, action, sequence, count);
    return;
  }
  state.pendingChoice = {
    choiceId: `corp_rd_reorder:${sourceId}:${state.stateVersion + 1}`,
    source: bindChoiceSource("corp_hand_archive.rd_reorder_draw", {
      sourceCardId: sourceId,
    }),
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: sequence.sourceDefinitionId,
    side: "corp",
    kind: "select_cards",
    presentationKey: "generic_select_cards",
    prompt: "F&E-Spitze in der gewünschten Reihenfolge anordnen",
    options: sequence.topCardIds.map((id) => ({
      id,
      value: id,
      label: definitionFor(state, id).title,
      publicLabel: "Karte",
      metadata: {
        targetCardInstanceId: id,
        targetDefinitionId: definitionFor(state, id).id,
      },
    })),
    minSelections: count,
    maxSelections: count,
    selectionOrdering: "ordered",
    deckTopOrderPresentation: { deck: "rd", drawCount: sequence.drawCount },
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  markBarrier(action, 0);
}

/** The hand/archive owner has already validated source and current option IDs. */
export function resolveCorpRdReorderDraw(
  state: GameState,
  action: LegalAction,
  sequence: Sequence,
  ids: string[],
) {
  const choice = state.pendingChoice;
  if (
    !choice ||
    sequence.stage !== "arrange" ||
    choice.sourceCardInstanceId !== sequence.sourceId ||
    choice.sourceCardDefinitionId !== sequence.sourceDefinitionId ||
    sequence.topCardIds.length !==
      Math.min(sequence.maxLookCount, state.corp.rd.length) ||
    sequence.topCardIds.some((id, i) => state.corp.rd[i] !== id)
  )
    throw Error("corp_rd_reorder_draw_prefix_changed");
  if (
    choice.kind !== "select_cards" ||
    choice.selectionOrdering !== "ordered" ||
    ids.length !== sequence.topCardIds.length ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !sequence.topCardIds.includes(id))
  )
    throw Error("corp_rd_reorder_draw_permutation_invalid");
  state.corp.rd.splice(0, ids.length, ...ids);
  drawAfterReorder(state, action, sequence, ids.length);
}
