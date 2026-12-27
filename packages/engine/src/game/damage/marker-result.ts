import type { GameState, ImminentEvent, MarkerResult } from "@netgrid/shared";
import type { DamageSummary } from "./damage-runtime-context";

export function markerResult(summary: DamageSummary): MarkerResult {
  return {
    kind: summary.deferred
      ? "deferred"
      : summary.ignoredRunDamage
        ? "ignored"
        : summary.amount > 0
          ? "suffered"
          : "prevented",
    amount: summary.amount,
    cardsTrashed: summary.cardsTrashed,
    ...(summary.coreDamageAfter !== undefined ? { coreDamageAfter: summary.coreDamageAfter } : {}),
    ...(summary.runnerMaxHandSizeAfter !== undefined ? { runnerMaxHandSizeAfter: summary.runnerMaxHandSizeAfter } : {}),
    ...(summary.runnerGripBefore !== undefined ? { runnerGripBefore: summary.runnerGripBefore } : {}),
    ...(summary.runnerGripAfter !== undefined ? { runnerGripAfter: summary.runnerGripAfter } : {}),
  };
}

/** The result is consumed on the resolving action, even after flatline removed the run. */
export function recordMarkerResult(
  state: GameState,
  event: ImminentEvent,
  summary: DamageSummary | "replaced",
) {
  const frame = state.executionStack?.at(-1);
  if (frame?.kind !== "run_start_damage" || frame.step !== "finish_damage")
    return;
  if (frame.result || frame.damageId !== event.payload.damageId)
    throw Error("run_start_damage_result_unbound");
  frame.result =
    summary === "replaced" ? { kind: "replaced" } : markerResult(summary);
}

export function markerSequenceKey(
  order: NonNullable<NonNullable<GameState["run"]>["startDamage"]>["order"],
) {
  return order.map(({ counterType, count, completed }) =>
    `${counterType}:${count}${completed === undefined ? "" : ":" + completed}`,
  ).join(",");
}

export function markerDamageId(
  runId: number,
  counterType: string,
  ordinal: number,
  order: NonNullable<NonNullable<GameState["run"]>["startDamage"]>["order"],
) {
  const sequence = markerSequenceKey(order);
  return `${runId}.${counterType}_counter_${ordinal}_start_damage.${sequence}`;
}
