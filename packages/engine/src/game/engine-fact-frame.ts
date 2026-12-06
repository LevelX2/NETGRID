import type { GameState } from "@netgrid/shared";

type FactEntry = { snapshot: string; values: Map<string, unknown> };
let activeFrame: WeakMap<GameState, FactEntry> | undefined;

/** Synchronous, decision-local reuse of native facts; never a supplied quote. */
export function withEngineFactFrame<T>(read: () => T): T {
  if (activeFrame) return read();
  activeFrame = new WeakMap();
  try {
    return read();
  } finally {
    activeFrame = undefined;
  }
}

export function invalidateEngineFactFrame(): void {
  if (activeFrame) activeFrame = new WeakMap();
}

/** Exact state equality, including hidden zones and history, prevents reuse
 * between different hypothetical outcomes at the same StateVersion. Results
 * are isolated from callers, including the first reader. */
export function readEngineFactInFrame<T>(
  state: GameState,
  key: string,
  produce: () => T,
): T {
  if (!activeFrame) return produce();
  const snapshot = JSON.stringify(state);
  let entry = activeFrame.get(state);
  if (!entry || entry.snapshot !== snapshot) {
    entry = { snapshot, values: new Map() };
    activeFrame.set(state, entry);
  }
  if (entry.values.has(key)) return structuredClone(entry.values.get(key) as T);
  const value = produce();
  if (JSON.stringify(state) !== snapshot)
    throw new Error("engine_fact_producer_mutated_source_state");
  entry.values.set(key, structuredClone(value));
  return value;
}
