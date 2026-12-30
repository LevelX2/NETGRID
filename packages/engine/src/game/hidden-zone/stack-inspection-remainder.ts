import { assertStackInspectionOrigin, requireStackInspectionCursor } from "./stack-inspection-origin";
import { isChoiceSourceOf, bindChoiceSource } from "@netgrid/shared";
import type {
  CardDefinition,
  CardInstanceId,
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { selectedHiddenCardChoiceIds } from "../choices/hidden-zone-choice";

type StackInspectionRemainderHost = {
  state: Pick<GameState, "runner" | "pendingChoice" | "stateVersion" | "cardInstances" | "specialZones">;
  cards: { definitionFor: (cardId: CardInstanceId) => CardDefinition };
  choice: ChoiceRequest;
  output?: import("../../mechanics/chronicle-output-context").ChronicleOutputContext;
  playerAction: PlayerAction;
  legalAction: LegalAction;
};

export const STACK_INSPECTION_REMAINDER =
  "p3_37.look_top_stack_order_remainder";

/** Keep the inspected instances in the stack until the exact private permutation
 * is committed. No random draw, temporary public zone or replacement draw. */
export function finishStackInspectionRemainder(
  host: StackInspectionRemainderHost,
  remainingIds: readonly CardInstanceId[],
  source: { sourceCardId: CardInstanceId; sourceDefinitionId: number },
): boolean {
  if (remainingIds.length < 2) {
    putRemainderAtBottom(host, remainingIds, remainingIds);
    return false;
  }
  host.state.pendingChoice = {
    choiceId: `stack_inspection_remainder_${host.state.stateVersion + 1}`,
    source: bindChoiceSource(STACK_INSPECTION_REMAINDER, {
      sourceCardId: source.sourceCardId,
      stateVersion: host.state.stateVersion + 1,
    }),
    sourceCardInstanceId: source.sourceCardId,
    sourceCardDefinitionId: source.sourceDefinitionId,
    ...(host.choice.stackInspectionOrigin ? { stackInspectionOrigin: host.choice.stackInspectionOrigin } : {}),
    ...(host.choice.stackInspectionChronicle ? { stackInspectionChronicle: host.choice.stackInspectionChronicle } : {}),
    side: "runner",
    prompt: "Angesehene Karten unter dem Stack anordnen",
    kind: "select_cards",
    options: remainingIds.map((id) => ({
      id: `card_${id}`,
      value: id,
      label: host.cards.definitionFor(id).title,
    })),
    minSelections: remainingIds.length,
    maxSelections: remainingIds.length,
    selectionOrdering: "ordered",
    deckTopOrderPresentation: {
      deck: "stack",
      drawCount: 0,
      placement: "bottom",
    },
    stateVersion: host.state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  } satisfies ChoiceRequest;
  return true;
}

function putRemainderAtBottom(
  host: StackInspectionRemainderHost,
  expected: readonly CardInstanceId[],
  ordered: readonly CardInstanceId[],
): void {
  if (
    expected.length !== ordered.length ||
    new Set(ordered).size !== ordered.length ||
    ordered.some((id) => !expected.includes(id)) ||
    expected.some((id, index) => host.state.runner.stack[index] !== id)
  )
    throw Error("STACK_INSPECTION_REMAINDER_BINDING_INVALID");
  host.state.runner.stack = [
    ...host.state.runner.stack.slice(expected.length),
    ...ordered,
  ];
}

export function resolveStackInspectionRemainder(
  host: StackInspectionRemainderHost,
) {
  const { choice } = host;
  if (!isChoiceSourceOf(choice.source, "p3_37.look_top_stack_order_remainder"))
    return { handled: false };
  assertStackInspectionOrigin(host.state, choice, host.cards.definitionFor);
  const cursor = requireStackInspectionCursor(host.state, choice, 1);
  if (!host.output || host.output.originStateVersion !== host.state.stateVersion + 1)
    throw Error("stack_inspection_current_output_missing");
  if (
    choice.side !== "runner" ||
    choice.sourceCardDefinitionId === undefined ||
    choice.deckTopOrderPresentation?.placement !== "bottom"
  )
    throw Error("STACK_INSPECTION_REMAINDER_SOURCE_INVALID");
  const expected = choice.options.map((o) => o.value as CardInstanceId);
  const ordered = selectedHiddenCardChoiceIds(
    host.playerAction.selectedChoices,
    choice,
  );
  putRemainderAtBottom(host, expected, ordered);
  host.output.reportStackInspection({
    cursor, sourceDefinitionId: choice.sourceCardDefinitionId,
    facts: { phase: "ordered", remainderCount: ordered.length },
  });
  const resolvedPayload = {
    hiddenZoneBarrier: true,
    hiddenZoneAction: "stack_inspection_remainder",
    sourceDefinitionId: choice.sourceCardDefinitionId,
    stackRemainderCount: ordered.length,
    stackRemainderPending: false,
    shufflePerformed: false,
  };
  host.legalAction.payload = {
    ...host.legalAction.payload,
    ...resolvedPayload,
  };
  return {
    handled: true,
    stateChanged: true,
    deletePendingChoice: true,
    resolvedPayload,
  };
}
