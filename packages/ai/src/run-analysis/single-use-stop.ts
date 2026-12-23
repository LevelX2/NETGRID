import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { visibleBreakerEncounterQuote } from "@netgrid/engine";
import type { VisibleCard, VisibleEffectiveIceRunQuote } from "@netgrid/shared";
import type {
  BreakAssessment,
  IceCardLike,
} from "./visible-run-analysis-contracts";

/** A pure self-consuming program can answer one stop. A mixed ability,
 * hosted dependency or another receiver needs a native continuation. */
export function pureSingleUseBreaker(card: VisibleCard) {
  if (!card.known || !card.definitionId || card.type !== "program")
    return false;
  const e = planningCardByDefinitionId(card.definitionId)?.engine;
  if (
    !e ||
    Object.keys(e).some(
      (k) =>
        !["characteristics", "schemaVersion", "icebreakerAbilities"].includes(
          k,
        ),
    ) ||
    e.icebreakerAbilities?.length !== 1
  )
    return false;
  const a = e.icebreakerAbilities[0]!;
  return (
    a.kind === "break_subroutine" &&
    a.additionalCost?.kind === "trash_source" &&
    a.strengthRequirement === "ignore"
  );
}

/** Only the last and sole encounter of a basic run. No subsequent ICE,
 * strength receiver, second routine or dependent payment can reuse the card.
 * The current encounter still needs the actual Engine consuming-action quote. */
export function singleUseStopPayment(
  ice: IceCardLike,
  q: VisibleEffectiveIceRunQuote,
  rig: VisibleCard[],
  extra: number,
): BreakAssessment | undefined {
  if (
    !ice.known ||
    !ice.rezzed ||
    !ice.subtypes ||
    q.iceInstanceId !== ice.instanceId ||
    q.iceDefinitionId !== ice.definitionId ||
    q.iceGeometry?.kind !== "installed" ||
    q.iceGeometry.outerIceCount !== 0 ||
    q.subroutines.length !== 1 ||
    q.subroutines[0]?.type !== "end_the_run" ||
    q.conditionalEncounterEffects?.length ||
    q.installedCardEncounter
  )
    return;
  for (const card of rig) {
    const payment = singleUseSubroutinePayment(ice, q, card, rig, extra, 0);
    if (payment) return payment;
  }
}

/** One printed target only. The caller must retire this source immediately. */
export function singleUseSubroutinePayment(
  ice: IceCardLike,
  q: VisibleEffectiveIceRunQuote,
  card: VisibleCard,
  rig: readonly VisibleCard[],
  extra: number,
  index: number,
): BreakAssessment | undefined {
  if (!ice.subtypes || !q.subroutines[index]) return;
  if (
    !card.definitionId ||
    !card.rezzed ||
    card.concealed ||
    card.maintenance ||
    card.hostedOn ||
    !pureSingleUseBreaker(card) ||
    rig.some((c) => c.hostedOn === card.instanceId) ||
    card.strength === undefined
  )
    return;
  const encounter = visibleBreakerEncounterQuote({
    breakerDefinitionId: card.definitionId,
    breakerInstanceId: card.instanceId,
    breakerStrength: card.strength,
    iceDefinitionId: q.iceDefinitionId,
    iceInstanceId: q.iceInstanceId,
    iceGeometry: q.iceGeometry,
    iceSubtypes: ice.subtypes,
    subroutines: q.subroutines,
  });
  const option = encounter?.breakOptions.find(
    (b) =>
      b.strengthRequirement === "ignore" &&
      b.consequences.length === 1 &&
      b.consequences[0]?.kind === "trash_source" &&
      b.maximumSubroutinesPerUse >= 1 &&
      b.breakableSubroutineIndexes.includes(index),
  );
  if (option)
    return {
      cost: option.creditCost + extra,
      breakerInstanceId: card.instanceId,
      breakerDefinitionId: card.definitionId,
      breakerSubtypes: card.subtypes?.slice() ?? [],
      endingStrength: card.strength,
      carriesStrengthAcrossIce: false,
      strengthGainAfterEncounter: 0,
    };
}
