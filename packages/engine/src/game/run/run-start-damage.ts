import { openMarkerOrder, remainingMarkers } from "./marker-order";
import { selectedChoiceIds } from "../choices/choice-validation";
import { appendDeferredDamageReceipts } from "../damage/turn-end-deferred-damage";
import type {
  GameState,
  LegalAction,
  MarkerResult,
  PlayerAction,
  RunStartDamageFrame,
  RunState,
} from "@netgrid/shared";
import { suspendDamageCaller } from "../../mechanics/suspend-damage-caller";
import { cardCounter } from "../state/turn-flags-counters";
import {
  runnerTraceCounterEffectDefinitions,
  traceCounterEffectDefinitionFor,
} from "../trace/runner-counter-effects";
import {
  createDamageImminentEvent,
  openDamageResolutionWindow,
  resolveDamageImminentEvent,
  setDamagePayload,
} from "../damage/damage-core";
import { markerResult, markerDamageId } from "../damage/marker-result";

type Order = NonNullable<RunState["startDamage"]>["order"];

export function finishRunStart(
  state: GameState,
  suspended: boolean,
  proceed: () => void,
) {
  if (state.winner || suspended) return;
  if (!state.run) throw Error("run_start_missing");
  if (!state.run.endAfterPrevention) proceed();
}

export function applyRunnerTraceCounterRunStartEffects(
  state: GameState,
  action?: LegalAction,
) {
  const order: Order = [];
  for (const rule of runnerTraceCounterEffectDefinitions()) {
    if (!rule.runStart) continue;
    const count = cardCounter(state, state.runner.identity, rule.counterType);
    if (count > 0) order.push({ counterType: rule.counterType, count });
  }
  if (!order.length) return false;
  if (!action) throw Error("run_start_damage_action_missing");
  return resolveMarkers(state, action, order);
}

export function resumeRunnerTraceCounterRunStartEffects(
  state: GameState,
  action: LegalAction,
  frame: RunStartDamageFrame,
) {
  const pending = state.run?.startDamage;
  if (
    !state.winner &&
    (!pending ||
      state.run?.runId !== frame.runId ||
      pending.damageId !== frame.damageId)
  )
    throw Error("run_start_damage_return_unbound");
  if (frame.step === "finish_damage") {
    if (!frame.result) throw Error("run_start_damage_result_missing");
    publishPacket(state, action, frame, frame.result);
    if (state.winner) return false;
    if (waitForReaction(state, frame, pending!.order)) return true;
  }
  if (state.winner) return false;
  delete state.run!.startDamage;
  if (state.run!.endAfterPrevention) return false;
  const completed = pending!.order.find(
    (entry) => entry.counterType === frame.counterType,
  )!;
  completed.completed = frame.ordinal;
  return resolveMarkers(state, action, pending!.order);
}

function waitForReaction(
  state: GameState,
  frame: RunStartDamageFrame,
  order: Order,
) {
  if (!state.pendingFirstDamageRewards) return false;
  const {
    kind,
    runId,
    turnSerial,
    damageId,
    sourceDefinitionId,
    counterType,
    ordinal,
  } = frame;
  state.run!.startDamage = { damageId, order };
  suspendDamageCaller(state, {
    kind,
    runId,
    turnSerial,
    damageId,
    sourceDefinitionId,
    counterType,
    ordinal,
    step: "continue_effects",
  });
  return true;
}

/** The pending-choice boundary checked the exact run, version and remaining multiset. */
export function resolveMarkerOrder(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const order = state.run!.startDamage!.order;
  const [id] = selectedChoiceIds(player.selectedChoices);
  const option = state.pendingChoice!.options.find((o) => o.id === id);
  const entry = remainingMarkers(order).find(
    (row) => row.counterType === option?.value,
  );
  if (!entry || player.side !== "corp" || action.side !== "corp")
    throw Error("run_start_marker_selection_invalid");
  delete state.pendingChoice;
  delete state.run!.startDamage;
  state.activeSide = "runner";
  return resolveMarkers(state, action, order, entry);
}

function resolveMarkers(
  state: GameState,
  action: LegalAction,
  order: Order,
  selected?: Order[number],
): boolean {
  const run = state.run;
  if (!run || state.turnSerial === undefined)
    throw Error("run_start_damage_unbound");
  const remaining = remainingMarkers(order);
  if (!selected && remaining.length > 1) {
    openMarkerOrder(state, action, order);
    return true;
  }
  const entry = selected ?? remaining[0];
  if (!entry) return false;
  const { counterType, count } = entry;
  const rule = traceCounterEffectDefinitionFor(counterType);
  if (!rule?.runStart) throw Error("run_start_damage_definition_missing");
  const { sourceDefinitionId } = rule;
  const damageType = rule.runStart.damageType === "brain" ? "core" : "net";
  for (let ordinal = (entry.completed ?? 0) + 1; ordinal <= count; ordinal++) {
    const damageId = markerDamageId(run.runId, counterType, ordinal, order);
    const frame: RunStartDamageFrame = {
      kind: "run_start_damage",
      runId: run.runId,
      turnSerial: state.turnSerial,
      damageId,
      sourceDefinitionId,
      counterType,
      ordinal,
      step: "finish_damage",
    };
    const event = createDamageImminentEvent(state, {
      damageId,
      damageType,
      amount: rule.runStart.amountPerCounter,
      source: `counter:${sourceDefinitionId}`,
      randomSource: ["c", sourceDefinitionId],
    });
    event.payload.markerOrdinal = ordinal;
    event.source = { kind: "game_rule", definitionId: sourceDefinitionId };
    const payload = (action.payload ??= {});
    payload[`${counterType}CounterCount`] = count;
    if (openDamageResolutionWindow(state, event, action)) {
      const windowAmount = state.imminentEvent?.payload.amount;
      if (typeof windowAmount !== "number")
        throw Error("run_start_damage_window_missing");
      run.startDamage = { damageId, order, windowAmount };
      suspendDamageCaller(state, frame);
      return true;
    }
    const summary = resolveDamageImminentEvent(state, event);
    setDamagePayload(action, summary);
    publishPacket(state, action, frame, markerResult(summary));
    if (state.winner) return false;
    if (waitForReaction(state, frame, order)) return true;
    entry.completed = ordinal;
    // One answer selects one packet. The last homogeneous tail needs no further answers.
    if (selected) return resolveMarkers(state, action, order);
  }
  return false;
}

function publishPacket(
  state: GameState,
  action: LegalAction,
  frame: RunStartDamageFrame,
  result: MarkerResult,
) {
  const { counterType, sourceDefinitionId, ordinal } = frame;
  const payload = (action.payload ??= {});
  payload.markerSourceDefinitionId = sourceDefinitionId;
  payload.damageSourceOrdinal = ordinal;
  payload.markerOutcome = result.kind;
  if (result.kind === "replaced") {
    payload.replacedMarkerDefinitionId = sourceDefinitionId;
    payload.replacedMarkerOrdinal = ordinal;
    return;
  }
  if (result.kind === "deferred") {
    appendDeferredDamageReceipts(state, action);
    return;
  }
  const rule = traceCounterEffectDefinitionFor(counterType);
  if (!rule?.runStart) throw Error("run_start_damage_definition_missing");
  const effects = (action.resolvedEffects ??= []);
  effects.push({
    effectId: `${counterType}:run_start_damage:${ordinal}`,
    kind: "damage",
    reason: "runner_counter_run_start_damage",
    visibility: "public",
    sourceDefinitionId,
    counterType,
    side: "runner",
    markerOrdinal: ordinal,
    markerOutcome: result.kind,
    flatline: action.payload?.flatline === true,
    damageType: rule.runStart.damageType === "brain" ? "core" : "net",
    amount: result.amount,
    cardsTrashed: result.cardsTrashed,
    ...(result.coreDamageAfter !== undefined ? { coreDamageAfter: result.coreDamageAfter } : {}),
    ...(result.runnerMaxHandSizeAfter !== undefined ? { runnerMaxHandSizeAfter: result.runnerMaxHandSizeAfter } : {}),
    ...(result.runnerGripBefore !== undefined ? { runnerGripBefore: result.runnerGripBefore } : {}),
    ...(result.runnerGripAfter !== undefined ? { runnerGripAfter: result.runnerGripAfter } : {}),
  });
  payload.counterType = counterType;
}
