import {
  type GameState,
  type LegalAction,
  type PendingChoice,
  type RunState,
  bindChoiceSource,
} from "@netgrid/shared";
import { traceCounterEffectDefinitionFor } from "../trace/runner-counter-effects";
import { markerSequenceKey } from "../damage/marker-result";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";

export type MarkerOrder = NonNullable<RunState["startDamage"]>["order"];

export function validMarkerOrder(order: MarkerOrder) {
  return (
    Array.isArray(order) &&
    order.length > 0 &&
    order.every(
      (row, i) =>
        !!row &&
        Number.isSafeInteger(row.count) &&
        row.count > 0 &&
        (row.completed === undefined ||
          (Number.isSafeInteger(row.completed) &&
            row.completed > 0 &&
            row.completed <= row.count)) &&
        !!traceCounterEffectDefinitionFor(row.counterType)?.runStart &&
        order.findIndex((other) => other.counterType === row.counterType) === i,
    )
  );
}

export function remainingMarkers(order: MarkerOrder) {
  return order.filter((entry) => entry.completed !== entry.count);
}

function markerChoice(
  run: RunState,
  order: MarkerOrder,
  version: number,
): PendingChoice {
  return {
    choiceId: `corp_marker_order_${run.runId}_${version}`,
    stateVersion: version,
    side: "corp",
    source: bindChoiceSource("corp_run_start.marker_order", {
      runId: run.runId,
    }),
    presentationKey: "corp_run_start_marker_order",
    prompt: "Welcher Marker wird als Nächstes aufgelöst?",
    kind: "select_option",
    visibility: "public",
    minSelections: 1,
    maxSelections: 1,
    options: remainingMarkers(order).map(
      ({ counterType, count, completed }) => {
        const rule = traceCounterEffectDefinitionFor(counterType)!;
        const { amountPerCounter, damageType } = rule.runStart!;
        const title = CARD_DEFINITIONS_BY_ID[rule.sourceDefinitionId]!.title;
        return {
          id: `marker_${counterType}`,
          value: counterType,
          label: title,
          metadata: {
            sourceDefinitionId: rule.sourceDefinitionId,
            optionKind: damageType === "brain" ? "core" : "net",
            amount: amountPerCounter,
            secondaryAmount: count - (completed ?? 0),
          },
        };
      },
    ),
  };
}

function orderId(run: RunState, order: MarkerOrder, turn: number) {
  return `${turn}.${run.runId}.marker_order.${markerSequenceKey(order)}`;
}

export function openMarkerOrder(
  state: GameState,
  action: LegalAction,
  order: MarkerOrder,
) {
  const run = state.run!;
  run.startDamage = { order, damageId: orderId(run, order, state.turnSerial!) };
  state.pendingChoice = markerChoice(run, order, state.stateVersion + 1);
  state.activeSide = "corp";
  (action.resolvedEffects ??= []).push({
    effectId: `marker_order:${run.runId}:${state.stateVersion + 1}`,
    kind: "damage_pending",
    reason: "run_start_marker_order",
    side: "corp",
    visibility: "public",
  });
}

/** Only the captured counts may authorize the next packet. Never recount the identity. */
export function markerOrderBound(state: GameState) {
  const { run, pendingChoice: choice } = state;
  const waiting = run?.startDamage;
  if (
    !run ||
    !waiting ||
    !choice ||
    state.activeSide !== "corp" ||
    state.winner ||
    state.phase !== "run" ||
    run.phase !== "approach_ice" ||
    run.successful ||
    run.endAfterPrevention ||
    run.approachedIceId ||
    run.accessedCardId ||
    state.executionStack ||
    state.pendingFirstDamageRewards ||
    state.pendingRunStartSourceOrder ||
    state.imminentEvent ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.turnSerial === undefined ||
    waiting.windowAmount !== undefined ||
    !validMarkerOrder(waiting.order) ||
    waiting.damageId !== orderId(run, waiting.order, state.turnSerial)
  )
    return false;
  const expected = markerChoice(run, waiting.order, state.stateVersion);
  return (
    choice.choiceId === expected.choiceId &&
    choice.source === expected.source &&
    choice.stateVersion === expected.stateVersion &&
    choice.side === expected.side &&
    choice.kind === expected.kind &&
    choice.presentationKey === expected.presentationKey &&
    choice.visibility === expected.visibility &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    expected.options.length > 1 &&
    Array.isArray(choice.options) &&
    choice.options.length === expected.options.length &&
    expected.options.every((o, i) => {
      const got = choice.options[i];
      return (
        got?.id === o.id &&
        got.value === o.value &&
        got.selectable !== false &&
        got.metadata?.sourceDefinitionId === o.metadata!.sourceDefinitionId &&
        got.metadata?.optionKind === o.metadata!.optionKind &&
        got.metadata?.amount === o.metadata!.amount &&
        got.metadata?.secondaryAmount === o.metadata!.secondaryAmount
      );
    })
  );
}
