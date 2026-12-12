import type {
  ConditionalIcebreakerStrengthQuote,
  VisibleCard,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { isPublicRunnerInstalledModifier } from "./card-implementation-modifiers";
import { conditionalIcebreakerStrengthAmountForCounters } from "./icebreaker-strength-modifiers";

const modifiers = (card: VisibleCard) =>
  card.definitionId === undefined
    ? []
    : (
        cardImplementationForDefinitionId(card.definitionId)?.modifiers ?? []
      ).filter(
        (m) =>
          m.kind === "icebreaker_strength" &&
          m.condition.kind === "encountered_ice_counter_at_least" &&
          isPublicRunnerInstalledModifier(m),
      );

/** Marginal public encounter facts for an explicitly declared installed rig.
 * The owner binds installation, payment and MU separately. This does not
 * execute installation or claim that an information-changing effect completed. */
export function projectVisibleConditionalStrengthForRig(
  originalRig: readonly VisibleCard[],
  projectedRig: readonly VisibleCard[],
  iceCards: readonly VisibleCard[],
  stateVersion: number,
):
  | { status: "complete"; rig: VisibleCard[]; ice: VisibleCard[] }
  | {
      status: "unknown";
      reason:
        | "unbound_current_conditional_strength"
        | "unknown_projected_rig"
        | "native_installation_projection_required";
    } {
  if (
    projectedRig.some(
      (c) =>
        !c.known ||
        c.owner !== "runner" ||
        c.controller !== "runner" ||
        (c.strength !== undefined && !Number.isSafeInteger(c.strength)),
    )
  )
    return { status: "unknown", reason: "unknown_projected_rig" };
  const originalIds = new Set(originalRig.map((c) => c.instanceId));
  const prospectiveIds = new Set(projectedRig.map((c) => c.instanceId));
  if (
    (projectedRig.some((c) => !originalIds.has(c.instanceId)) ||
      originalRig.some((c) => !prospectiveIds.has(c.instanceId))) &&
    [...originalRig, ...projectedRig].some(
      (c) =>
        c.definitionId !== undefined &&
        cardImplementationForDefinitionId(c.definitionId)?.modifiers?.some(
          (m) =>
            m.kind === "icebreaker_strength" &&
            m.condition.kind === "installed_card_this_turn",
        ),
    )
  )
    return {
      status: "unknown",
      reason: "native_installation_projection_required",
    };
  const originalSources = originalRig
    .filter((c) => modifiers(c).length > 0)
    .map((c) => c.instanceId)
    .sort();
  const sources = projectedRig.filter((c) => modifiers(c).length > 0);
  const ids = sources.map((c) => c.instanceId).sort();
  const oldIds = new Set(originalRig.map((c) => c.instanceId));
  const rig = projectedRig.map((card) => {
    if (oldIds.has(card.instanceId) || card.strength === undefined)
      return structuredClone(card);
    // A newly installed receiver has no encounter contribution before its run.
    return { ...structuredClone(card), conditionalEncounterStrength: 0 };
  });
  const ice: VisibleCard[] = [];
  for (const card of iceCards) {
    const quote = card.effectiveRunQuote;
    if (!card.known || !quote) {
      ice.push(structuredClone(card));
      continue;
    }
    if (
      quote.iceInstanceId !== card.instanceId ||
      quote.iceDefinitionId !== card.definitionId
    )
      return {
        status: "unknown",
        reason: "unbound_current_conditional_strength",
      };
    const current = quote.conditionalIcebreakerStrength;
    if (
      (originalSources.length > 0 && !current) ||
      (current &&
        (current.stateVersion !== stateVersion ||
          current.iceInstanceId !== card.instanceId ||
          current.iceDefinitionId !== card.definitionId ||
          [...current.sourceCardInstanceIds].sort().join() !==
            originalSources.join()))
    )
      return {
        status: "unknown",
        reason: "unbound_current_conditional_strength",
      };
    if (!sources.length) {
      const { conditionalIcebreakerStrength: removed, ...rest } = quote;
      ice.push({
        ...structuredClone(card),
        effectiveRunQuote: structuredClone(rest),
      });
      continue;
    }
    const contributions: ConditionalIcebreakerStrengthQuote["contributions"] =
      [];
    for (const source of sources) {
      if (source.maintenance || source.rezzed === false) continue;
      for (const modifier of modifiers(source)) {
        const amount = conditionalIcebreakerStrengthAmountForCounters(
          modifier,
          card.counters,
        );
        if (amount === undefined) continue;
        for (const target of rig) {
          if (
            target.type !== "program" ||
            (modifier.kind === "icebreaker_strength" &&
              modifier.target === "source_active_installed_icebreaker" &&
              target.instanceId !== source.instanceId) ||
            !target.subtypes?.includes("icebreaker") ||
            target.maintenance ||
            target.rezzed === false
          )
            continue;
          const previous = contributions.find(
            (c) =>
              c.sourceCardInstanceId === source.instanceId &&
              c.targetCardInstanceId === target.instanceId,
          );
          if (previous) previous.amount += amount;
          else
            contributions.push({
              sourceCardInstanceId: source.instanceId,
              targetCardInstanceId: target.instanceId,
              amount,
            });
        }
      }
    }
    ice.push({
      ...structuredClone(card),
      effectiveRunQuote: {
        ...structuredClone(quote),
        conditionalIcebreakerStrength: {
          schemaVersion: 1,
          stateVersion,
          iceInstanceId: card.instanceId,
          iceDefinitionId: card.definitionId!,
          assumption: "current_rig_encountering_this_ice",
          sourceCardInstanceIds: ids,
          contributions,
        },
      },
    });
  }
  return { status: "complete", rig, ice };
}
