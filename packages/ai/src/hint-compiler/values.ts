import {
  type KnownHintStrategySupportPairRole,
  KNOWN_HINT_STRATEGY_SUPPORT_PAIR_ROLES,
} from "../hint-ontology";
import type { AiRuntimeValueHints } from "../ai-hint-contracts";

export function countAddressableEngineNodes(
  value: unknown,
  capabilityKey: string,
): number {
  if (Array.isArray(value))
    return value.reduce(
      (count, entry) =>
        count + countAddressableEngineNodes(entry, capabilityKey),
      0,
    );
  if (!isRecord(value)) return 0;
  return (
    (value.capabilityKey === capabilityKey ? 1 : 0) +
    Object.values(value).reduce<number>(
      (count, entry) =>
        count + countAddressableEngineNodes(entry, capabilityKey),
      0,
    )
  );
}

export function appendUniqueStrings(
  base: readonly string[],
  additions: readonly string[],
): string[] {
  const result = [...base];
  for (const addition of additions)
    if (!result.includes(addition)) result.push(addition);
  return result;
}

export function appendUniqueObjects<const Value>(
  base: readonly Value[],
  additions: readonly Value[],
): Value[] {
  const result = [...base];
  const seen = new Set(base.map((value) => JSON.stringify(value)));
  for (const addition of additions) {
    const key = JSON.stringify(addition);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(addition);
  }
  return result;
}

export function strategySupportRole(
  value: string,
): KnownHintStrategySupportPairRole {
  const role = KNOWN_HINT_STRATEGY_SUPPORT_PAIR_ROLES.find(
    (candidate) => candidate === value,
  );
  if (role === undefined)
    throw new Error(`card_spec_unknown_strategy_support_role: ${value}`);
  return role;
}

export function closedPlanningValue<const Values extends readonly string[]>(
  value: string,
  allowed: Values,
  field: string,
): Values[number] {
  const result = allowed.find((candidate) => candidate === value);
  if (result === undefined)
    throw new Error(`card_spec_unknown_${field}: ${value}`);
  return result;
}

export function closedPlanningValues<const Values extends readonly string[]>(
  values: readonly string[],
  allowed: Values,
  field: string,
): Values[number][] {
  return values.map((value) => closedPlanningValue(value, allowed, field));
}

export function valueHintKey(axis: string): keyof AiRuntimeValueHints {
  if (axis === "economy") return "economy";
  if (axis === "remote_root_value") return "remoteRootValue";
  throw new Error(`card_spec_unknown_value_axis: ${axis}`);
}

export function addressableEngineNode(
  value: unknown,
  capabilityKey: string,
): Record<string, unknown> | undefined {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const match = addressableEngineNode(entry, capabilityKey);
      if (match !== undefined) return match;
    }
    return undefined;
  }
  if (!isRecord(value)) return undefined;
  if (value.capabilityKey === capabilityKey) return value;
  for (const entry of Object.values(value)) {
    const match = addressableEngineNode(entry, capabilityKey);
    if (match !== undefined) return match;
  }
  return undefined;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function additionalClickAmount(costs: unknown): number {
  if (!isRecord(costs) || costs.additionalClicks === undefined) return 0;
  if (costs.additionalClicks !== 0 && costs.additionalClicks !== 1)
    throw new Error("card_spec_unknown_additional_click_cost");
  return costs.additionalClicks;
}

export function requiredFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error(`card_spec_required_number_missing: ${field}`);
  return value;
}
