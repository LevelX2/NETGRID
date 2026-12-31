/** Compare only independently re-quoted randomized selection previews.
 * Object-key order is irrelevant; candidate and other array order is not.
 * This is not a state hash, public serializer or quote validator. */
export function sameRandomizedSelectionPreview(left: unknown, right: unknown): boolean {
  return canonicalValue(left) === canonicalValue(right);
}

function canonicalValue(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value))
    return `[${value.map((entry) => canonicalValue(entry)).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalValue(record[key])}`)
    .join(",")}}`;
}
