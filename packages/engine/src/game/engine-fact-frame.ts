import type { GameState } from "@netgrid/shared";
import {
  captureEngineFactSnapshot,
  copyFactFrameHistory,
  matchesEngineFactSnapshot,
  type EngineFactSnapshot,
} from "./engine-fact-snapshot";

type FactEntry = { snapshot: EngineFactSnapshot; values: Map<string, unknown> };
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

/** Owns the journal prefix shared by hypothetical transitions during this read. */
export function withEngineFactFrameForState<T>(
  state: GameState,
  read: (source: GameState) => T,
): T {
  return withEngineFactFrame(() =>
    read({ ...state, eventLog: copyFactFrameHistory(state.eventLog) }),
  );
}

export function invalidateEngineFactFrame(): void {
  if (activeFrame) activeFrame = new WeakMap();
}

/** Reuse a previously generated native selection only for the exact state.
 * A miss leaves the producing owner and the normal fact key untouched. */
export function selectExistingEngineFactInFrame<T, R>(
  state: GameState,
  key: string,
  select: (value: T) => R,
): R | undefined {
  const entry = activeFrame?.get(state);
  if (
    !entry?.values.has(key) ||
    !matchesEngineFactSnapshot(state, entry.snapshot)
  )
    return;
  return structuredClone(select(entry.values.get(key) as T));
}

/** Exact state equality, including hidden zones and history, prevents reuse
 * between different hypothetical outcomes at the same StateVersion. Results
 * are isolated from callers, including the first reader. A pure selector
 * lets a reader copy just the part of the stored fact it needs. */
export function readEngineFactInFrame<T>(
  state: GameState,
  key: string,
  produce: () => T,
): T;
export function readEngineFactInFrame<T, R>(
  state: GameState,
  key: string,
  produce: () => T,
  select: (value: T) => R,
): R;
export function readEngineFactInFrame<T, R>(
  state: GameState,
  key: string,
  produce: () => T,
  select: (value: T) => T | R = (value) => value,
): T | R {
  if (!activeFrame) return select(produce());
  let entry = activeFrame.get(state);
  if (!entry || !matchesEngineFactSnapshot(state, entry.snapshot)) {
    entry = { snapshot: captureEngineFactSnapshot(state), values: new Map() };
    activeFrame.set(state, entry);
  }
  const snapshot = entry.snapshot;
  if (entry.values.has(key))
    return structuredClone(select(entry.values.get(key) as T));
  const value = produce();
  if (!matchesEngineFactSnapshot(state, snapshot))
    throw new Error("engine_fact_producer_mutated_source_state");
  entry.values.set(key, structuredClone(value));
  return select(value);
}
