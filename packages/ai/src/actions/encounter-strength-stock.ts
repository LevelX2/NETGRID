import type { VisibleCard } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

export function encounterStrengthStock(
  source: VisibleCard,
  rig: readonly VisibleCard[],
  version: number,
  runId?: number | null,
) {
  const q = source.runnerEncounterStrength;
  if (q === undefined) return {};
  const rule =
    source.definitionId &&
    planningCardByDefinitionId(source.definitionId)?.engine
      .runnerRunStrengthBoost;
  const active = (c: VisibleCard) =>
    c.known &&
    c.faceup === true &&
    c.rezzed &&
    !c.maintenance &&
    c.controller === "runner" &&
    c.owner === "runner";
  if (
    !q ||
    Object.keys(q).length !== 7 ||
    q.condition !== "unused_safe_boost_on_current_rig" ||
    !active(source) ||
    rig.filter((c) => c.instanceId === source.instanceId).length !== 1 ||
    q.sourceId !== source.instanceId ||
    q.sourceDefinitionId !== source.definitionId ||
    q.stateVersion !== version ||
    (runId !== undefined && q.runId !== runId) ||
    (q.runId !== null && (!Number.isSafeInteger(q.runId) || q.runId <= 0)) ||
    !rule ||
    rule.duration !== "current_encounter" ||
    rule.timing !== "during_ice_encounter" ||
    rule.target !== "installed_runner_icebreaker" ||
    rule.cost.tap ||
    rule.cost.trashSelf ||
    !Number.isSafeInteger(q.amount) ||
    q.amount <= 0 ||
    q.amount !== rule.amount ||
    !Array.isArray(q.targetIds) ||
    !q.targetIds.length ||
    new Set(q.targetIds).size !== q.targetIds.length ||
    q.targetIds.some(
      (id) =>
        typeof id !== "string" ||
        !rig.some(
          (c) =>
            c.instanceId === id &&
            active(c) &&
            c.subtypes?.includes("icebreaker"),
        ),
    )
  )
    throw Error("invalid_runner_encounter_strength_stock");
  return { runnerEncounterStrength: { ...q, targetIds: [...q.targetIds] } };
}
