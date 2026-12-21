import type {
  ConditionalIcebreakerStrengthQuote,
  VisibleCard,
} from "@netgrid/shared";
import { conditionalBreakerStrengthModifier } from "./conditional-breaker-strength-facts";

const integer = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0;

export function sanitizeConditionalIcebreakerStrengthQuote(
  value: unknown,
): ConditionalIcebreakerStrengthQuote {
  const q = value as ConditionalIcebreakerStrengthQuote | undefined;
  if (
    !q ||
    q.schemaVersion !== 1 ||
    !integer(q.stateVersion) ||
    !id(q.iceInstanceId) ||
    !integer(q.iceDefinitionId) ||
    q.iceDefinitionId === 0 ||
    q.assumption !== "current_rig_encountering_this_ice" ||
    !Array.isArray(q.sourceCardInstanceIds) ||
    !q.sourceCardInstanceIds.length ||
    !q.sourceCardInstanceIds.every(id) ||
    new Set(q.sourceCardInstanceIds).size !== q.sourceCardInstanceIds.length ||
    !Array.isArray(q.contributions) ||
    q.contributions.some(
      (c) =>
        !c ||
        !id(c.sourceCardInstanceId) ||
        !q.sourceCardInstanceIds.includes(c.sourceCardInstanceId) ||
        !id(c.targetCardInstanceId) ||
        !integer(c.amount) ||
        c.amount === 0,
    ) ||
    new Set(
      q.contributions.map((c) =>
        JSON.stringify([c.sourceCardInstanceId, c.targetCardInstanceId]),
      ),
    ).size !== q.contributions.length
  )
    throw Error("invalid_conditional_icebreaker_strength_quote");
  return {
    schemaVersion: 1,
    stateVersion: q.stateVersion,
    iceInstanceId: q.iceInstanceId,
    iceDefinitionId: q.iceDefinitionId,
    assumption: q.assumption,
    sourceCardInstanceIds: [...q.sourceCardInstanceIds],
    contributions: q.contributions.map((c) => ({
      sourceCardInstanceId: c.sourceCardInstanceId,
      targetCardInstanceId: c.targetCardInstanceId,
      amount: c.amount,
    })),
  };
}

/** Remove only the Engine-declared conditional component. Pumps and other
 * contributions retain their independently quoted lifetime. */
export function breakerStrengthWithoutEncounterCondition(
  card: VisibleCard,
  strength = card.strength ?? 0,
): number {
  const amount = card.conditionalEncounterStrength ?? 0;
  if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(strength))
    throw Error("invalid_current_conditional_breaker_strength");
  return strength - amount;
}

/** Pure consumption of bound additive Engine facts, shared by both path owners.
 * Baselines exclude the current conditional contribution; carried run gains
 * remain in the supplied baseline map and are never added to the quote itself. */
export function conditionalBreakerStrengthsForIce(
  ice: Partial<
    Pick<VisibleCard, "instanceId" | "definitionId" | "effectiveRunQuote">
  >,
  rig: readonly VisibleCard[],
  baselines = new Map(
    rig.map((c) => [c.instanceId, breakerStrengthWithoutEncounterCondition(c)]),
  ),
  bindingRig: readonly VisibleCard[] = rig,
): Map<string, number> {
  const sources = bindingRig.filter(
    (c) => c.known && conditionalBreakerStrengthModifier(c.definitionId),
  );
  const raw = ice.effectiveRunQuote?.conditionalIcebreakerStrength;
  if (!raw) {
    if (sources.length)
      throw Error("conditional_icebreaker_strength_quote_missing");
    return new Map(baselines);
  }
  const q = sanitizeConditionalIcebreakerStrengthQuote(raw);
  if (
    q.iceInstanceId !== ice.instanceId ||
    q.iceDefinitionId !== ice.definitionId ||
    q.sourceCardInstanceIds.slice().sort().join() !==
      sources
        .map((c) => c.instanceId)
        .sort()
        .join() ||
    bindingRig.some(
      (c) =>
        c.strength !== undefined &&
        c.conditionalEncounterStrength === undefined,
    )
  )
    throw Error("conditional_icebreaker_strength_quote_binding_invalid");
  const result = new Map(baselines);
  for (const contribution of q.contributions) {
    const boundTarget = bindingRig.find(
      (c) => c.instanceId === contribution.targetCardInstanceId,
    );
    if (!boundTarget?.known)
      throw Error("conditional_icebreaker_strength_receiver_missing");
    // Validate membership in the Engine's observed rig before projecting into
    // a restricted assessment. An excluded receiver never supplies a break.
    const source = rig.find(
      (c) => c.instanceId === contribution.sourceCardInstanceId,
    );
    const target = rig.find(
      (c) => c.instanceId === contribution.targetCardInstanceId,
    );
    if (!source || !target || !result.has(target.instanceId)) continue;
    if (
      source.maintenance ||
      source.rezzed === false ||
      target.maintenance ||
      target.rezzed === false
    )
      continue;
    result.set(
      target.instanceId,
      result.get(target.instanceId)! + contribution.amount,
    );
  }
  return result;
}
