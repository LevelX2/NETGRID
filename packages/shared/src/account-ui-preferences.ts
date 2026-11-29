export type ChronicleWidth = "off" | "wide" | "medium" | "narrow";

export type ApiAccountUiPreferences = Readonly<{
  chronicleWidth: ChronicleWidth;
}>;

export function isChronicleWidth(value: unknown): value is ChronicleWidth {
  return (
    value === "off" ||
    value === "wide" ||
    value === "medium" ||
    value === "narrow"
  );
}

export function isApiAccountUiPreferences(
  value: unknown,
): value is ApiAccountUiPreferences {
  return (
    value !== null &&
    typeof value === "object" &&
    "chronicleWidth" in value &&
    isChronicleWidth(value.chronicleWidth)
  );
}
