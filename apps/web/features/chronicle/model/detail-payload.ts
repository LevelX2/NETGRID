import { cardDefinitionIdValue } from "../../cards/card-definition-id";
import type { CardDefinitionId } from "@netgrid/shared";

export function quantity(n: unknown): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
}

export function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function string(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function firstDefinitionId(
  p: Record<string, unknown>,
  keys: readonly string[],
): CardDefinitionId | undefined {
  return keys
    .map((key) => cardDefinitionIdValue(p[key]))
    .find((id) => id !== undefined);
}

export function firstString(
  p: Record<string, unknown>,
  keys: string[],
): string | undefined {
  for (const key of keys) {
    const value = string(p[key]) ?? string(record(p.targets)?.[key]);
    if (value !== undefined) return value;
  }
  return undefined;
}

export function firstNumber(
  p: Record<string, unknown>,
  keys: string[],
): number | undefined {
  for (const key of keys)
    for (const value of [p[key], record(p.amounts)?.[key]])
      if (typeof value === "number" && Number.isFinite(value)) return value;
  return undefined;
}

export function boolean(
  p: Record<string, unknown>,
  key: string,
): boolean | undefined {
  const value = p[key] ?? record(p.targets)?.[key];
  return typeof value === "boolean" ? value : undefined;
}

export function publicTitles(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : typeof value === "string"
      ? value.split("||").filter(Boolean)
      : [];
}
