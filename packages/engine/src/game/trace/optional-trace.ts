import { returnActingSide } from "../../mechanics/acting-side";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
  TraceSuccessEffect,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";

export const OPTIONAL_TRACE_SOURCE = "card_effect.optional_trace";

/** Opens no trace and triggers no trace-start effects before the Corp accepts. */
export function offerOptionalTrace(
  state: GameState,
  action: LegalAction,
  sourceCardInstanceId: CardInstanceId,
  sourceCardDefinitionId: CardDefinitionId,
  traceLimit: number,
  successEffect: TraceSuccessEffect,
): Record<string, string | number | boolean> {
  if (
    state.trace ||
    state.pendingChoice ||
    !Number.isSafeInteger(traceLimit) ||
    traceLimit < 0 ||
    state.cardInstances[sourceCardInstanceId]?.definitionId !==
      sourceCardDefinitionId
  )
    throw Error("optional_trace_offer_invalid");
  state.pendingChoice = {
    choiceId: `optional_trace:${sourceCardInstanceId}:${state.stateVersion + 1}`,
    source: OPTIONAL_TRACE_SOURCE,
    sourceCardInstanceId,
    sourceCardDefinitionId,
    side: "corp",
    prompt: "Optionalen Trace durchführen?",
    presentationKey: "optional_trace",
    kind: "select_option",
    options: [
      {
        id: "trace",
        label: `Trace ${traceLimit} durchführen`,
        value: "trace",
        metadata: { amount: traceLimit },
      },
      { id: "decline", label: "Auf den Trace verzichten", value: "decline" },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion,
    visibility: "public",
    continuation: {
      family: "optional_trace",
      originActionId: action.actionId,
      sourceCardInstanceId,
      sourceCardDefinitionId,
      traceLimit,
      successEffect,
      returnActiveSide: state.activeSide,
      createdAtStateVersion: state.stateVersion + 1,
    },
  };
  state.activeSide = "corp";
  const payload = {
    optionalTraceOffered: true,
    sourceCardId: sourceCardInstanceId,
    sourceDefinitionId: sourceCardDefinitionId,
    traceLimit,
  };
  action.payload = { ...action.payload, ...payload };
  return payload;
}

export function resolveOptionalTrace(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
  start: (
    definitionId: CardDefinitionId,
    limit: number,
    success: TraceSuccessEffect,
  ) => void,
): void {
  const choice = state.pendingChoice;
  const receipt = choice?.continuation;
  const selected = selectedChoiceIds(playerAction.selectedChoices);
  if (
    !choice ||
    choice.source !== OPTIONAL_TRACE_SOURCE ||
    receipt?.family !== "optional_trace" ||
    choice.side !== "corp" ||
    playerAction.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    receipt.createdAtStateVersion !== state.stateVersion ||
    choice.choiceId !== playerAction.selectedChoices?.choiceId ||
    choice.choiceId !== action.payload?.choiceId ||
    choice.sourceCardInstanceId !== receipt.sourceCardInstanceId ||
    choice.sourceCardDefinitionId !== receipt.sourceCardDefinitionId ||
    state.cardInstances[receipt.sourceCardInstanceId]?.definitionId !==
      receipt.sourceCardDefinitionId ||
    selected.length !== 1 ||
    !["trace", "decline"].includes(selected[0]!) ||
    !choice.options.some((option) => option.id === selected[0]) ||
    state.trace
  )
    throw Error("optional_trace_choice_binding_invalid");
  delete state.pendingChoice;
  returnActingSide(state, receipt.returnActiveSide);
  action.payload = {
    ...action.payload,
    cardId: receipt.sourceCardInstanceId,
    sourceCardId: receipt.sourceCardInstanceId,
    sourceDefinitionId: receipt.sourceCardDefinitionId,
    traceLimit: receipt.traceLimit,
    optionalTraceDecision: selected[0]!,
  };
  if (selected[0] === "trace")
    start(
      receipt.sourceCardDefinitionId,
      receipt.traceLimit,
      receipt.successEffect,
    );
}
