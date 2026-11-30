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
  drawCorpCards(state, sequence.drawCount, {
    kind: "corp_hand_archive",
    sourceCardId: sequence.sourceId,
    sourceDefinitionId: sequence.sourceDefinitionId,
  });
  if (!state.pendingCorpDraw) delete state.corpHandArchiveSequence;
}

/** Choose the prefix length before exposing any of its identities. */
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
    stage: "count",
  };
  state.corpHandArchiveSequence = sequence;
  if (!sequence.topCardIds.length) {
    drawAfterReorder(state, action, sequence, 0);
    return;
  }
  state.pendingChoice = {
    choiceId: `corp_rd_look_count:${sourceId}:${state.stateVersion + 1}`,
    source: `corp_hand_archive.rd_reorder_draw:${sourceId}`,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: sequence.sourceDefinitionId,
    side: "corp",
    kind: "select_option",
    presentationKey: "generic_select_option",
    prompt: "Wie viele der obersten F&E-Karten möchtest du ansehen?",
    options: Array.from(
      { length: sequence.topCardIds.length + 1 },
      (_, count) => ({
        id: `count_${count}`,
        value: count,
        label: `${count} Karte(n) ansehen`,
      }),
    ),
    minSelections: 1,
    maxSelections: 1,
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
    sequence.stage === "drawing" ||
    choice.sourceCardInstanceId !== sequence.sourceId ||
    choice.sourceCardDefinitionId !== sequence.sourceDefinitionId ||
    sequence.topCardIds.some((id, i) => state.corp.rd[i] !== id)
  )
    throw Error("corp_rd_reorder_draw_prefix_changed");
  if (sequence.stage === "count") {
    const count = choice.options.find((o) => o.id === ids[0])?.value;
    if (
      choice.kind !== "select_option" ||
      ids.length !== 1 ||
      typeof count !== "number" ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      count > sequence.topCardIds.length ||
      count > sequence.maxLookCount
    )
      throw Error("corp_rd_reorder_draw_count_invalid");
    sequence.topCardIds = sequence.topCardIds.slice(0, count);
    if (count < 2) {
      drawAfterReorder(state, action, sequence, count);
      return;
    }
    sequence.stage = "arrange";
    state.pendingChoice = {
      choiceId: `corp_rd_reorder:${sequence.sourceId}:${state.stateVersion + 1}`,
      source: choice.source,
      sourceCardInstanceId: sequence.sourceId,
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
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
    markBarrier(action, 0);
    return;
  }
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
