import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";

export const CORP_ORDERED_HQ_ON_RD = "corp.ordered_hq_on_rd";
type State = Pick<
  GameState,
  "corp" | "cardInstances" | "activeSide" | "stateVersion" | "pendingChoice"
>;
function utility(state: State, sourceCardId: CardInstanceId) {
  const instance = state.cardInstances[sourceCardId];
  const rule =
    instance &&
    engineCardByDefinitionId(instance.definitionId)?.engine.corpUtility;
  if (
    !instance ||
    instance.owner !== "corp" ||
    !state.corp.archives.includes(sourceCardId) ||
    rule?.kind !== "draw_corp_cards_then_order_hq_on_rd" ||
    !Number.isSafeInteger(rule.putBackCount) ||
    rule.putBackCount < 1
  )
    throw Error("corp_ordered_hq_on_rd_source_invalid");
  return { instance, rule };
}

export function startCorpOrderedHqOnRd(
  state: GameState,
  action: LegalAction,
  sourceCardId: CardInstanceId,
  drawnCount: number,
) {
  const { instance, rule } = utility(state, sourceCardId);
  if (
    state.pendingChoice ||
    state.activeSide !== "corp" ||
    state.corp.hq.length < rule.putBackCount ||
    !Number.isSafeInteger(drawnCount) ||
    drawnCount < 0
  )
    throw Error("corp_ordered_hq_on_rd_window_invalid");
  state.pendingChoice = {
    side: "corp",
    source: CORP_ORDERED_HQ_ON_RD,
    choiceId: `corp_ordered_hq_rd_${state.stateVersion + 1}`,
    sourceCardInstanceId: sourceCardId,
    sourceCardDefinitionId: instance.definitionId,
    prompt: "HQ-Karten in Reihenfolge oben auf F&E legen",
    kind: "select_cards",
    selectionOrdering: "ordered",
    deckTopOrderPresentation: { deck: "rd", drawCount: 0 },
    minSelections: rule.putBackCount,
    maxSelections: rule.putBackCount,
    options: state.corp.hq.map((id) => ({
      id: `card_${id}`,
      value: id,
      label: definitionFor(state, id).title,
    })),
    visibility: "hidden_info_barrier",
    stateVersion: state.stateVersion + 1,
  };
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "corp_draw_then_order_hq_on_rd",
    sourceDefinitionId: instance.definitionId,
    orderedHqOnRdStatus: "offered",
    orderedHqOnRdDrawnCount: drawnCount,
    orderedHqOnRdCount: rule.putBackCount,
  };
}
export function resolveCorpOrderedHqOnRd(
  state: State,
  action: LegalAction,
  player: PlayerAction,
  remove: (id: CardInstanceId) => void,
) {
  const choice = state.pendingChoice,
    source = choice?.sourceCardInstanceId;
  if (
    !source ||
    choice?.source !== CORP_ORDERED_HQ_ON_RD ||
    choice.stateVersion !== state.stateVersion ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    player.selectedChoices?.choiceId !== choice.choiceId
  )
    throw Error("corp_ordered_hq_on_rd_stale_choice");
  const { instance, rule } = utility(state, source);
  const ids = selectedChoiceIds(player.selectedChoices).map(
    (key) => choice.options.find((o) => o.id === key)?.value,
  );
  if (
    instance.definitionId !== choice.sourceCardDefinitionId ||
    ids.length !== rule.putBackCount ||
    new Set(ids).size !== ids.length ||
    ids.some(
      (id) =>
        typeof id !== "string" ||
        !state.corp.hq.includes(id) ||
        state.cardInstances[id]?.zone.zone !== "hq",
    )
  )
    throw Error("corp_ordered_hq_on_rd_target_invalid");
  const selected = ids as CardInstanceId[];
  for (const id of selected) {
    const card = state.cardInstances[id]!;
    remove(id);
    state.cardInstances[id] = {
      ...card,
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "rd" },
    };
  }
  state.corp.rd.unshift(...selected);
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "corp_draw_then_order_hq_on_rd",
    sourceDefinitionId: instance.definitionId,
    orderedHqOnRdStatus: "placed",
    orderedHqOnRdCount: selected.length,
    hiddenZoneMutationKind: "reorder",
    hiddenZoneAffectedCardCount: selected.length,
    hiddenZoneContentsChanged: true,
  };
  return selected;
}
