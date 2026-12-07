/** Exact snapshots of Engine data, including ordered keys and mutable history.
 * Strings are retained as values instead of repeatedly escaping the complete
 * event journal. No source object or array is retained as a trusted revision. */
export type EngineFactSnapshot =
  | undefined
  | null
  | boolean
  | number
  | string
  | {
      arrayLength: number | undefined;
      keys: string[];
      values: EngineFactSnapshot[];
    };

export function captureEngineFactSnapshot(value: unknown): EngineFactSnapshot {
  if (value === null || typeof value !== "object") {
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
  const record = value as Record<string, unknown>;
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
