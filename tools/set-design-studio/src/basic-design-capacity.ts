import { ensure } from "./validation.ts";

/** Delivery size and watchdog share one plan for all rough-design orders. */
export const BASIC_DESIGN_CARDS_PER_PART = 4;
export function basicDesignCapacity(targetCount: number) {
  ensure(
    Number.isSafeInteger(targetCount) && targetCount > 0,
    "BASIC_DESIGN_SCOPE_MISMATCH",
    "Der Kapazitätsplan benötigt eine positive gebundene Kartenzahl.",
    422,
  );
  const partCount = Math.ceil(targetCount / BASIC_DESIGN_CARDS_PER_PART);
  return {
    cardsPerPart: BASIC_DESIGN_CARDS_PER_PART,
    partCount,
    timeLimitMinutes: Math.max(45, partCount * 15),
  };
}
