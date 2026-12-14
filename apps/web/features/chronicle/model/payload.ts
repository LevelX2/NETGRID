import {
  type PublicResolvedGameEffect,
  isPublicResolvedGameEffectId,
  type CardDefinitionId,
  type Side,
} from "@netgrid/shared";
import { cardDefinitionIdValue } from "../../cards/card-definition-id";

export function isISpySuccessfulRunFollowupPayload(
  payload: Record<string, unknown>,
): boolean {
  return payload.runnerUtilityAbility === "i_spy_put_spy_counter";
}

export function resolvedEffectsFromPayload(
  value: unknown,
): PublicResolvedGameEffect[] {
  if (!Array.isArray(value)) return [];
  return value.filter((effect): effect is PublicResolvedGameEffect => {
    if (!effect || typeof effect !== "object") return false;
    const candidate = effect as Partial<PublicResolvedGameEffect>;
    return (
      isPublicResolvedGameEffectId(candidate.effectId) &&
      typeof candidate.kind === "string" &&
      typeof candidate.visibility === "string"
    );
  });
}

export function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

export function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

export function payloadNumberValue(
  payload: Record<string, unknown>,
  key: string,
): number | undefined {
  return (
    numberValue(payload[key]) ?? numberValueFromRecord(payload.amounts, key)
  );
}

export function payloadBooleanValue(
  payload: Record<string, unknown>,
  key: string,
): boolean | undefined {
  const direct = payload[key];
  if (typeof direct === "boolean") return direct;
  const targets = payload.targets;
  if (!targets || typeof targets !== "object") return undefined;
  const nested = (targets as Record<string, unknown>)[key];
  return typeof nested === "boolean" ? nested : undefined;
}

export function numberValueFromRecord(
  value: unknown,
  key: string,
): number | undefined {
  if (!value || typeof value !== "object") return undefined;
  return numberValue((value as Record<string, unknown>)[key]);
}

export function definitionIdFromRecord(
  value: unknown,
  key: string,
): CardDefinitionId | undefined {
  if (!value || typeof value !== "object") return undefined;
  return cardDefinitionIdValue((value as Record<string, unknown>)[key]);
}

export function stringValueFromRecord(
  value: unknown,
  key: string,
): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  return stringValue((value as Record<string, unknown>)[key]);
}

export function numberArrayValue(value: unknown): number[] {
  if (typeof value === "string")
    return value
      .split(",")
      .map((item) => Number(item.trim()))
      .filter((item) => Number.isFinite(item));
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is number => typeof item === "number" && Number.isFinite(item),
  );
}

export function publicRevealTitleList(value: unknown): string[] {
  return (
    stringValue(value)
      ?.split("||")
      .map((item) => item.trim())
      .filter(Boolean) ?? []
  );
}

export function positiveIntegerValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : undefined;
}

export function sideValue(value: unknown): Side | undefined {
  return value === "corp" || value === "runner" ? value : undefined;
}
