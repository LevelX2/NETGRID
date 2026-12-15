import type { CorpRunRezSurchargeDefinition } from "@netgrid/shared";

/** The printed rule and every consumer retain the same independent amount. */
export function isCorpRunRezSurchargeDefinition(
  value: unknown,
): value is CorpRunRezSurchargeDefinition {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const rule = value as Record<string, unknown>;
  if (rule.kind === "matching_printed_rez_cost") return true;
  if (rule.kind === "fixed")
    return (
      typeof rule.amount === "number" &&
      Number.isSafeInteger(rule.amount) &&
      rule.amount >= 0
    );
  return (
    rule.kind === "per_other_fort_with_rezzed_ice" &&
    typeof rule.amountPerFort === "number" &&
    Number.isSafeInteger(rule.amountPerFort) &&
    rule.amountPerFort > 0
  );
}
