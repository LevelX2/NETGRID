export const modeFactNatural = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export const modeFactId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

export const modeFactRecord = (
  value: unknown,
): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

export const modeFactClosed = (
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean => Object.keys(value).every((key) => keys.includes(key));

export const modeFactIds = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.every(modeFactId) &&
  new Set(value).size === value.length;

export function modeFactRepair(value: unknown): boolean {
  return (
    modeFactRecord(value) &&
    modeFactClosed(value, ["actions", "credits"]) &&
    modeFactNatural(value.actions) &&
    modeFactNatural(value.credits)
  );
}
