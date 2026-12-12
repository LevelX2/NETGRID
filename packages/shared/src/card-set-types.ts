export type CardSetLocale = "de" | "en" | "fr";
export type CardSetMetadata = {
  setId: string;
  displayNames: Readonly<Record<CardSetLocale, string>>;
  cardPoolRole: "base" | "addon" | "internal";
  sortOrder: number;
};
