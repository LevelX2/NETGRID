/** Personal presentation setting. Only reinforced hold affects Engine windows. */
export type WindowHoldMode = "off" | "normal" | "reinforced";

export function isWindowHoldMode(value: unknown): value is WindowHoldMode {
  return value === "off" || value === "normal" || value === "reinforced";
}
