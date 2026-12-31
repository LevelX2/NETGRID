// Reverse object keys recursively while preserving the order of every array.
export function reorderObjectKeys<T>(value: T): T {
  if (Array.isArray(value))
    return value.map((entry) => reorderObjectKeys(entry)) as T;
  if (value !== null && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .reverse()
        .map(([key, entry]) => [key, reorderObjectKeys(entry)]),
    ) as T;
  return value;
}
