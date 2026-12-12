import { GENERATED_CARD_SET_METADATA } from "./generated/card-set-metadata";

import type { CardSetLocale, CardSetMetadata } from "./card-set-types";

export type { CardSetLocale, CardSetMetadata } from "./card-set-types";

/** Presentation-only projection of canonical SetSpecs; no card mechanics. */
export const CARD_SETS: readonly CardSetMetadata[] =
  GENERATED_CARD_SET_METADATA;
export const SELECTABLE_CARD_SETS = CARD_SETS.filter(
  (set) => set.cardPoolRole !== "internal",
);
export const BASE_CARD_SET_ID = "originalset-v1";

export function cardSetDisplayName(
  setId: string,
  locale: CardSetLocale,
): string {
  const set = CARD_SETS.find((candidate) => candidate.setId === setId);
  if (!set) throw new Error(`card_set_metadata_missing:${setId}`);
  return set.displayNames[locale];
}
