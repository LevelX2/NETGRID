import type { GameState } from "@netgrid/shared";

export function cloneGameStateForAction(state: GameState): GameState {
  const copy = copyActionData(
    { ...state, eventLog: [] },
    new Map(),
  ) as GameState;
  copy.eventLog = state.eventLog.slice();
  return copy;
}

/** GameState consists of plain records, arrays and scalar values. Preserve
 * aliases within this branch, including pending choices and continuations.
 * Only prior journal entries are shared with the source. */
function copyActionData(value: unknown, copies: Map<object, object>): unknown {
  if (value === null || typeof value !== "object") {
    if (typeof value === "function" || typeof value === "symbol")
      throw new Error("action_state_value_invalid");
    return value;
  }
  const previous = copies.get(value);
  if (previous) return previous;
  const array = Array.isArray(value);
  if (!array && Object.prototype.toString.call(value) !== "[object Object]")
    throw new Error("action_state_record_invalid");
  const copy = (array ? new Array(value.length) : {}) as Record<
    string,
    unknown
  >;
  copies.set(value, copy);
  for (const key of Object.keys(value)) {
    const child = copyActionData(
      (value as Record<string, unknown>)[key],
      copies,
    );
    if (key === "__proto__") {
      Object.defineProperty(copy, key, {
        value: child,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    } else copy[key] = child;
  }
  return copy;
}
