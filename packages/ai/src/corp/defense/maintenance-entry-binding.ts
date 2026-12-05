import {
  maintenanceEntryRigBasis,
  maintenanceEntryIdentityBasis,
  type AiDecisionInput,
  type CorpMaintenancePreparationQuote,
} from "@netgrid/shared";
import { visibleBreakerEncounterQuote } from "@netgrid/engine";
import { sameStructure } from "./current-encounter-strength-quote";

/** Bind canonical facts to the current public Actor basis. Reusing the Engine
 * capability projector checks its packet; no break rule is duplicated here. */
export function maintenanceEntryMatchesActor(
  input: AiDecisionInput,
  q: Extract<CorpMaintenancePreparationQuote, { complete: true }>,
): boolean {
  const facts = q.entryFacts;
  if (!facts.complete) return true;
  const fort = input.playerView.servers.find((s) => s.id === q.targetServerId);
  const rig = input.playerView.opponent.rig;
  if (
    !Array.isArray(rig) ||
    rig.some(
      (c) =>
        c.owner !== "runner" ||
        c.controller !== "runner" ||
        c.runnerPaymentSupportAbilities?.length,
    )
  )
    return false;
  if (
    !sameStructure(facts.identities, {
      corp: maintenanceEntryIdentityBasis(input.playerView.own.identity),
      runner: maintenanceEntryIdentityBasis(input.playerView.opponent.identity),
    })
  )
    return false;
  const badPublicity = (
    input.playerView.own.identity.counterDisplays ?? []
  ).filter((d) => d.counterType === "bad_publicity");
  if (
    badPublicity.length > 1 ||
    facts.badPublicityCredits !== (badPublicity[0]?.amount ?? 0) ||
    facts.runnerHandCount !== input.playerView.opponent.handCount ||
    !sameStructure(facts.rig, maintenanceEntryRigBasis(rig)) ||
    !sameStructure(
      facts.preparedRootOrder,
      fort
        ? [
            ...q.rootOrder,
            ...(q.context === "install" ? [q.sourceCardInstanceId] : []),
          ]
        : [],
    ) ||
    !sameStructure(
      facts.ice.map((c) => c.instanceId),
      [...q.iceOrder].reverse(),
    )
  )
    return false;
  for (const ice of facts.ice) {
    const visible = fort?.ice.find((c) => c.instanceId === ice.instanceId);
    if (
      !visible?.known ||
      (ice.runQuote.iceGeometry !== undefined &&
        (ice.runQuote.iceGeometry.kind !== "installed" ||
          ice.runQuote.iceGeometry.outerIceCount !==
            fort!.ice.length - fort!.ice.indexOf(visible) - 1)) ||
      (visible.rezzed === true) !== ice.currentRezzed ||
      visible.definitionId !== ice.definitionId ||
      !sameStructure(visible.subtypes ?? [], ice.subtypes) ||
      (ice.currentRezzed
        ? !sameStructure(visible.effectiveRunQuote, ice.runQuote)
        : !ice.fixedRez ||
          ice.fixedRez.costQuote.expiresAtStateVersion !==
            input.playerView.stateVersion ||
          ice.fixedRez.costQuote.targetServerId !== q.targetServerId ||
          !sameStructure(
            visible.effectiveRezCostQuote,
            ice.fixedRez.costQuote,
          ) ||
          !sameStructure(
            visible.effectivePostRezRunQuote,
            ice.fixedRez.postRezQuote,
          ))
    )
      return false;
    const expected = [];
    for (const card of rig) {
      if (!card.known || !card.definitionId) return false;
      if (card.strength === undefined) continue;
      const b = visibleBreakerEncounterQuote({
        breakerDefinitionId: card.definitionId,
        breakerInstanceId: card.instanceId,
        breakerStrength: card.strength,
        iceDefinitionId: ice.definitionId,
        iceGeometry: ice.runQuote.iceGeometry,
        iceInstanceId: ice.instanceId,
        iceSubtypes: ice.subtypes,
        subroutines: ice.runQuote.subroutines,
      });
      if (!b) continue;
      expected.push({
        instanceId: card.instanceId,
        definitionId: card.definitionId,
        effectiveStrength: b.effectiveStrength,
        subtypes: [...(card.subtypes ?? [])],
        pumps: b.pumpOptions.map((p) => ({
          creditCost: p.creditCost,
          strengthGain: p.strengthGain,
        })),
        breaks: b.breakOptions.map((p) => ({
          indexes: [...p.breakableSubroutineIndexes],
          creditCost: p.creditCost,
          maximumSubroutinesPerUse: p.maximumSubroutinesPerUse,
        })),
      });
    }
    if (!sameStructure(ice.breakers, expected)) return false;
  }
  return true;
}
