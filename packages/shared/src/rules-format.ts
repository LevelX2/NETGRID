/** Classical deck and in-play rules; independent of sets and match sequence. */
export const RULES_FORMAT_IDS = [
  "unlimited",
  "revised_constructed",
  "one_fifteenth",
] as const;
export type RulesFormatId = (typeof RULES_FORMAT_IDS)[number];
export const RULES_FORMAT_REVISION = "classic-2026-12-06";
export const DEFAULT_RULES_FORMAT: RulesFormatId = "unlimited";

export function isRulesFormatId(value: unknown): value is RulesFormatId {
  return RULES_FORMAT_IDS.some((id) => id === value);
}

export const RULES_FORMAT_PRESENTATION: Record<
  RulesFormatId,
  {
    name: string;
    symbol: string;
  }
> = {
  unlimited: { name: "Unlimited", symbol: "∞" },
  revised_constructed: { name: "Revised Constructed", symbol: "RC" },
  one_fifteenth: { name: "1/15", symbol: "1/15" },
};
