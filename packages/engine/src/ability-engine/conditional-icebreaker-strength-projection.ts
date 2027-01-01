import type {
  ConditionalIcebreakerStrengthQuote,
  VisibleCard,
  VisibleEffectiveIceRunQuote,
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

const activeReceivers = (rig: readonly VisibleCard[]) =>
  rig
    .filter(
      (c) =>
        c.type === "program" &&
        c.subtypes?.includes("icebreaker") &&
        !c.maintenance &&
        c.rezzed !== false,
    )
    .map((c) => c.instanceId);
const publicProgramCount = (rig: readonly VisibleCard[]) =>
  rig.filter(
    (c) =>
      c.controller === "runner" &&
      c.faceup === true &&
      (c.type === "program" || c.installedAsRunnerProgram !== undefined),
  ).length;

/** The native accepted-augmentation quote owns its future counter state. We
 * can prove departed sources contribute zero and rebind uniform native source
 * amounts to active receivers; never infer its
 * counter state from the ordinary ICE quote. Unknown keeps the whole projected
 * rig from being admitted, rather than discarding the Corp's alternative. */
function projectAugmentationStrength(
  card: VisibleCard,
  originalRig: readonly VisibleCard[],
  projectedRig: readonly VisibleCard[],
  originalSources: readonly string[],
  sources: readonly string[],
  stateVersion: number,
): VisibleEffectiveIceRunQuote | undefined | null {
  const branch = card.runnerFutureEncounterAugmentation;
  if (!branch) return undefined;
  const q = branch.conditionalIcebreakerStrength;
  if (!q && originalSources.length === 0 && sources.length === 0) return branch;
  if (
    branch.iceInstanceId !== card.instanceId ||
    branch.iceDefinitionId !== card.definitionId ||
    (!q && originalSources.length > 0) ||
    (q &&
      (q.stateVersion !== stateVersion + 1 ||
        q.iceInstanceId !== card.instanceId ||
        q.iceDefinitionId !== card.definitionId ||
        [...q.sourceCardInstanceIds].sort().join() !== originalSources.join() ||
        q.contributions.some(
          (c) =>
            !originalSources.includes(c.sourceCardInstanceId) ||
            !originalRig.some(
              (target) => target.instanceId === c.targetCardInstanceId,
            ),
        )))
  )
    return null;
  if (
    branch.subroutines.some(
      (sub) =>
        sub.eligibleProgramTargetCount !== undefined &&
        (sub.eligibleProgramTargetCount !== publicProgramCount(originalRig) ||
          sub.eligibleProgramTargetCount !== publicProgramCount(projectedRig)),
    )
  )
    return null;
  if (sources.length === 0) {
    if (
      originalSources.some((id) =>
        projectedRig.some((c) => c.instanceId === id),
      )
    )
      return null;
    const { conditionalIcebreakerStrength: removed, ...rest } = branch;
    return rest;
  }
  if (!q || sources.some((id) => !originalSources.includes(id))) return null;
  const before = activeReceivers(originalRig);
  const after = activeReceivers(projectedRig);
  const sameReceivers = [...before].sort().join() === [...after].sort().join();
  const contributions: ConditionalIcebreakerStrengthQuote["contributions"] = [];
  for (const id of sources) {
    const old = originalRig.find((c) => c.instanceId === id)!;
    const next = projectedRig.find((c) => c.instanceId === id)!;
    if (
      old.definitionId !== next.definitionId ||
      old.maintenance !== next.maintenance ||
      old.rezzed !== next.rezzed
    )
      return null;
    const bound = q.contributions.filter((c) => c.sourceCardInstanceId === id);
    if (sameReceivers) {
      contributions.push(...bound);
      continue;
    }
    if (old.maintenance || old.rezzed === false) {
      if (bound.length) return null;
      continue;
    }
    // The CardSpec grants the same conditional amount to every active breaker.
    // One observed active receiver suffices to transport that *native branch*
    // amount; an empty pre-rig, mixed target scope, or inconsistent receipt does not.
    if (
      !before.length ||
      modifiers(old).some(
        (m) =>
          m.kind !== "icebreaker_strength" ||
          m.target !== "own_active_installed_icebreakers",
      )
    )
      return null;
    const amounts = before.map((target) => {
      const entries = bound.filter((c) => c.targetCardInstanceId === target);
      return entries.length > 1 ? undefined : (entries[0]?.amount ?? 0);
    });
    const amount = amounts[0];
    if (
      amount === undefined ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      amounts.some((n) => n !== amount) ||
      bound.some((c) => !before.includes(c.targetCardInstanceId))
    )
      return null;
    if (amount > 0)
      for (const target of after)
        contributions.push({
          sourceCardInstanceId: id,
          targetCardInstanceId: target,
          amount,
        });
  }
  return {
    ...branch,
    conditionalIcebreakerStrength: {
      ...q,
      sourceCardInstanceIds: [...sources],
      contributions,
    },
  };
}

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
    const branch = projectAugmentationStrength(
      card,
      originalRig,
      rig,
      originalSources,
      ids,
      stateVersion,
    );
    if (branch === null)
      return {
        status: "unknown",
        reason: "unbound_current_conditional_strength",
      };
    const boundCard = {
      ...card,
      ...(branch ? { runnerFutureEncounterAugmentation: branch } : {}),
    };
    const quote = card.effectiveRunQuote;
    if (!card.known || !quote) {
      ice.push(structuredClone(boundCard));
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
        ...structuredClone(boundCard),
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
      ...structuredClone(boundCard),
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
