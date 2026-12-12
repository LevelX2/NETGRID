import { validOptionalCardDefinitionIds } from "../card-definition-id-input";
import {
  type CorpOptionalRezChoiceQuote,
  type PublicAbilityFamily,
  type VisibleCorpIcePostRezRunQuote,
} from "@netgrid/shared";

const ALLOWED_ABILITY_FAMILIES: ReadonlySet<PublicAbilityFamily> = new Set([
  "agenda-scoring",
  "damage-prevention",
  "hidden-zone",
  "hosting-counters",
  "payment-costs",
  "random-effects",
  "run-access",
  "trace-tags",
]);

export function isPositiveSafeInteger(value: unknown): value is number {
  return isNonNegativeSafeInteger(value) && value > 0;
}

export function safeCreditTotal(
  base: number,
  quantity: number,
  creditsPerUnit: number,
): number | undefined {
  const additional = quantity * creditsPerUnit;
  const total = base + additional;
  return isNonNegativeSafeInteger(additional) && isNonNegativeSafeInteger(total)
    ? total
    : undefined;
}

export function optionalTrue(value: unknown): boolean {
  return value === undefined || value === true;
}

export function sanitizedCanonicalSubtypes(
  value: unknown,
): string[] | undefined {
  const subtypes = strictlySortedUniqueStrings(value);
  return subtypes &&
    subtypes.length > 0 &&
    subtypes.every((subtype) => /^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(subtype))
    ? subtypes
    : undefined;
}

export function isExistingRunServerId(
  value: unknown,
): value is Extract<
  VisibleCorpIcePostRezRunQuote,
  { complete: true }
>["targetServerId"] {
  return (
    value === "hq" ||
    value === "rd" ||
    value === "archives" ||
    (typeof value === "string" && /^r[1-9][0-9]*$/.test(value))
  );
}

export function isPlainObjectRecord(
  value: unknown,
): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function strictlySortedUniqueStrings(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.some((entry) => !isNonEmptyString(entry)))
    return undefined;
  const strings = value as string[];
  if (
    new Set(strings).size !== strings.length ||
    strings.some((entry, index) => index > 0 && strings[index - 1]! >= entry)
  )
    return undefined;
  return strings.slice();
}

export function sanitizedCardDefinitionIds(
  value: unknown,
  options?: { allowRepeats?: boolean },
): number[] | undefined {
  return Array.isArray(value) && validOptionalCardDefinitionIds(value, options)
    ? value.slice()
    : undefined;
}

export function modifierDefinitionIdListsAreDisjoint(
  reductionIds: readonly number[] | undefined,
  increaseIds: readonly number[] | undefined,
): boolean {
  if (!reductionIds || !increaseIds) return true;
  const reductions = new Set(reductionIds);
  return increaseIds.every((id) => !reductions.has(id));
}

export function isExistingCorpServerId(
  value: string,
): value is CorpOptionalRezChoiceQuote["targetServerId"] {
  return /^r[1-9][0-9]*$/.test(value);
}

export function sanitizeAllowedPrimitiveRecord(
  value: unknown,
  allowedKeys: ReadonlySet<string>,
): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  if (!value || typeof value !== "object" || Array.isArray(value))
    return result;
  for (const key of allowedKeys) {
    const sanitized = sanitizePrimitive(
      (value as Record<string, unknown>)[key],
    );
    if (sanitized !== undefined) result[key] = sanitized;
  }
  if (
    typeof result.abilityFamily === "string" &&
    !ALLOWED_ABILITY_FAMILIES.has(result.abilityFamily as PublicAbilityFamily)
  )
    delete result.abilityFamily;
  return result;
}

export function sanitizePrimitive(
  value: unknown,
): string | number | boolean | undefined {
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return undefined;
}

export function sanitizeStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const entries = value.filter(
    (entry): entry is string => typeof entry === "string",
  );
  return entries.length > 0 ? entries : undefined;
}

export function sanitizeNumberRecord(
  value: unknown,
  allowedKeys: ReadonlySet<string>,
): Record<string, number> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const result: Record<string, number> = {};
  for (const key of allowedKeys) {
    const candidate = (value as Record<string, unknown>)[key];
    if (typeof candidate === "number" && Number.isFinite(candidate))
      result[key] = candidate;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}
