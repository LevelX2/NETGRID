import type { GameJournalEvent } from "@netgrid/shared";

type ImmutableEventSnapshot = { readonly event: GameJournalEvent };
const immutableEvents = new WeakMap<object, ImmutableEventSnapshot>();

/** Speculative transitions copy the journal array but share prior events.
 * Only detached, recursively frozen event data may be compared by identity. */
export function copyFactFrameHistory(
  history: GameJournalEvent[],
): GameJournalEvent[] {
  const copy = structuredClone(history);
  for (const event of copy) {
    freezeEventData(event);
    immutableEvents.set(event, { event });
  }
  return copy;
}

function freezeEventData(value: unknown): void {
  if (value === null || typeof value !== "object") {
    snapshotPrimitive(value);
    return;
  }
  // structuredClone has normalized ordinary records, including cross-realm data.
  if (
    !Array.isArray(value) &&
    Object.prototype.toString.call(value) !== "[object Object]"
  )
    throw new Error("engine_fact_snapshot_value_invalid");
  if (Object.isFrozen(value)) return;
  Object.freeze(value);
  for (const child of Object.values(value)) freezeEventData(child);
}

/** Exact snapshots retain ordered keys and include mutable history. */
export type EngineFactSnapshot =
  | undefined
  | null
  | boolean
  | number
  | string
  | ImmutableEventSnapshot
  | {
      arrayLength: number | undefined;
      keys: string[];
      values: EngineFactSnapshot[];
    };

function snapshotPrimitive(value: unknown) {
  if (
    value === undefined ||
    value === null ||
    typeof value === "boolean" ||
    typeof value === "number" ||
    typeof value === "string"
  )
    return value;
  throw new Error("engine_fact_snapshot_value_invalid");
}

export function captureEngineFactSnapshot(value: unknown): EngineFactSnapshot {
  if (value === null || typeof value !== "object") return snapshotPrimitive(value);
  const record = value as Record<string, unknown>;
  const immutable = immutableEvents.get(record);
  if (immutable) return immutable;
  const keys = Object.keys(record);
  return {
    arrayLength: Array.isArray(value) ? value.length : undefined,
    keys,
    values: keys.map((key) => captureEngineFactSnapshot(record[key])),
  };
}

export function matchesEngineFactSnapshot(
  value: unknown,
  snapshot: EngineFactSnapshot,
): boolean {
  if (snapshot === null || typeof snapshot !== "object")
    return Object.is(value, snapshot);
  if ("event" in snapshot) return value === snapshot.event;
  if (value === null || typeof value !== "object") return false;
  if (snapshot.arrayLength === undefined) {
    if (Array.isArray(value)) return false;
  } else if (!Array.isArray(value) || value.length !== snapshot.arrayLength)
    return false;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== snapshot.keys.length) return false;
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index]!;
    if (
      key !== snapshot.keys[index] ||
      !matchesEngineFactSnapshot(record[key], snapshot.values[index])
    )
      return false;
  }
  return true;
}
