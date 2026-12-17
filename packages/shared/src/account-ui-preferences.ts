import { isProfileOptions, type ProfileOptions } from "./profile-options";
export * from "./profile-options";
export type ChronicleWidth = "off" | "wide" | "medium" | "narrow";

export type ApiAccountUiPreferences = Readonly<{
  chronicleWidth: ChronicleWidth;
  options?: ProfileOptions;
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
    isChronicleWidth(value.chronicleWidth) &&
    (!("options" in value) || isProfileOptions(value.options))
  );
}
