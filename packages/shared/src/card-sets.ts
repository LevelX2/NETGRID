import { GENERATED_CARD_SET_METADATA } from "./generated/card-set-metadata";

export type CardSetLocale = "de" | "en" | "fr";
export type CardSetMetadata = {
  setId: string;
  displayNames: Readonly<Record<CardSetLocale, string>>;
  cardPoolRole: "base" | "addon" | "internal";
  sortOrder: number;
};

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
