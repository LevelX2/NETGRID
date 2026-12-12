import { bindEncounterPassageContext } from "./ice-passage-history";
import {
  captureInstalledCardEncounterSnapshot,
  installedCardEncounterProfile,
  hasPublicInstalledCardEncounterInputs,
} from "../../ability-engine/encounter-installed-card-snapshot";
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import { visibleOwnCard } from "../view/card-view";
import { visibleEffectiveEncounteredIceRunQuote } from "../view/visible-run-quote";
import { visibleRunnerBreakExchangeFacts } from "../view/visible-runner-break-exchange";
import { visibleRunnerMaximumTraceStrength } from "../view/visible-trace-ice-rez-quote";
import { cleanupEncounterDurationMarkers } from "./encounter-resolution";
import {
  traceComparisonIsSuccessful,
  traceCorpBaseStrength,
} from "../trace/trace-rules-profile";

/** Corp-private rule facts for the ICE offered by a temporary HQ encounter.
 * This exposes effect kinds, not a preferred choice or a utility score.
 */
export function temporaryEncounterOptionFacts(
  state: GameState,
  iceId: CardInstanceId,
  definition: CardDefinition,
  interventionSourceId?: CardInstanceId,
) {
  const instance = state.cardInstances[iceId];
  if (
    !state.run ||
    !instance ||
    instance.definitionId !== definition.id ||
    definition.type !== "ice" ||
    !state.corp.hq.includes(iceId)
  ) {
    throw new Error(
      "Temporary encounter facts require current run and own HQ ICE.",
    );
  }
  const binding = {
    stateVersion: state.stateVersion + 1,
    runId: state.run.runId,
    cardId: iceId,
    serverId: state.run.attackedServerId,
  };
  if (!hasPublicInstalledCardEncounterInputs(state, iceId))
    return {
      temporaryEncounterSubroutineTypes: [],
      temporaryEncounterHasAdditionalMechanics: true,
      temporaryEncounterBreakQuoteJson: JSON.stringify({
        ...binding,
        status: "unmodeled",
        reason: "installed_card_visibility_unproven",
      }),
    };
  // Match the temporary encounter's zone and current-ICE binding. Existing
  // encounter additions belong to the ICE already passed, not the new one.
  const run = {
    ...state.run,
    phase: "encounter_ice" as const,
    encounteredIceId: iceId,
  };
  delete run.encounterAdditionalSubroutines;
  delete run.encounterTemporaryIceStrengthModifiers;
  delete run.encounterTemporaryTraceCredits;
  const projected: GameState = {
    ...state,
    run,
    corp: { ...state.corp, hq: state.corp.hq.filter((id) => id !== iceId) },
    specialZones: {
      setAside: [...(state.specialZones?.setAside ?? []), iceId],
      removedFromGame: [...(state.specialZones?.removedFromGame ?? [])],
    },
    cardInstances: {
      ...state.cardInstances,
      [iceId]: {
        ...instance,
        faceup: true,
        rezzed: false,
        zone: { side: "special", zone: "set_aside", visibility: "public" },
      },
    },
  };
  cleanupEncounterDurationMarkers({ state: projected });
  bindEncounterPassageContext(projected, iceId);
  run.noBreakSubroutinesActive =
    state.run.nextEncounterNoBreakSubroutines === true;
  const implementation = cardImplementationForDefinitionId(definition.id);
  if (installedCardEncounterProfile(projected, iceId)) {
    if (!interventionSourceId)
      throw Error("temporary_encounter_projection_source_missing");
    projected.timingPoint = "run.encounter_ice";
    run.delayedSuccessfulRun = {
      originalServerId: run.attackedServerId,
      interventionSourceId,
      pendingMode: "temporary_hq_ice_encounter",
      temporaryIceId: iceId,
    };
    captureInstalledCardEncounterSnapshot(projected, iceId);
  }
  const facts = {
    temporaryEncounterSubroutineTypes: effectiveIceRunSubroutines(
      projected,
      iceId,
      definition,
    ).map((s) => s.type),
    // Non-printed mechanical families can contribute separate effects. They
    // must not be discarded merely because the printed subroutines are future-only.
    temporaryEncounterHasAdditionalMechanics:
      implementation === undefined ||
      Object.keys(implementation).some((key) => {
        if (key === "cardDefinitionId" || key === "printedSubroutines")
          return false;
        // Relative ICE changes strength/subroutines at the current zone. Both
        // are already projected by the shared public ICE derivation below;
        // the family is not a second encounter effect outside that quote.
        if (key === "relativeIce") return false;
        if (
          key === "iceEncounter" &&
          implementation.iceEncounter?.kind ===
            "installed_card_count_strength_and_subroutines"
        )
          return false;
        // Temporary HQ ICE is neither installed nor rezzed. These hooks
        // cannot contribute an effect to this encounter (e.g. rez income).
        if (key === "lifecycle")
          return Object.keys(implementation.lifecycle ?? {}).some(
            (timing) => timing !== "on_rez" && timing !== "on_install",
          );
        return true;
      }),
  };
  const unmodeled = (reason: string) => ({
    ...facts,
    temporaryEncounterBreakQuoteJson: JSON.stringify({
      ...binding,
      status: "unmodeled",
      reason,
    }),
  });
  // Entry costs or separate mechanics are not covered by this response quote.
  if (
    facts.temporaryEncounterHasAdditionalMechanics ||
    facts.temporaryEncounterSubroutineTypes.length === 0 ||
    (run.encounterTaxForFutureIce ?? 0) > 0 ||
    (run.breakSubroutineAdditionalCost ?? 0) > 0 ||
    (run.nextEncounterFatalDamage ?? 0) > 0
  )
    return unmodeled("non_equivalent_or_conditional_encounter");
  const visible = visibleOwnCard(projected, iceId);
  const quote = visibleEffectiveEncounteredIceRunQuote(
    projected,
    iceId,
    visible,
  );
  if (
    !quote ||
    !Number.isSafeInteger(visible.strength) ||
    quote.conditionalEncounterEffects ||
    quote.encounterTemporaryTraceCredits
  )
    return unmodeled("effective_encounter_not_complete");
  const pureRunEnd = quote.subroutines.every((s) => s.type === "end_the_run");
  const trace =
    quote.subroutines.length === 1 ? quote.subroutines[0] : undefined;
  const traceRunEnd =
    trace?.type === "initiate_trace" &&
    (trace.traceSuccessEffect?.type === "end_run_and_run_lock" ||
      trace.traceSuccessEffect?.type ===
        "end_run_trash_hardware_and_unpreventable_meat_damage") &&
    trace.traceLimit !== undefined;
  const traceTag =
    trace?.type === "initiate_trace" &&
    trace.traceSuccessEffect?.type === "add_tag" &&
    trace.traceLimit !== undefined;
  const traceComparable = traceRunEnd || traceTag;
  if (!pureRunEnd && !traceComparable)
    return unmodeled("non_equivalent_or_conditional_encounter");
  const maximumRunnerStrength = traceComparable
    ? visibleRunnerMaximumTraceStrength(projected)
    : undefined;
  if (traceComparable && maximumRunnerStrength === undefined)
    return unmodeled("visible_trace_response_incomplete");
  const response = visibleRunnerBreakExchangeFacts(
    projected,
    iceId,
    visible,
    quote,
    quote.subroutines.length,
  );
  if (!response.complete) return unmodeled(response.reason);
  return {
    ...facts,
    temporaryEncounterBreakQuoteJson: JSON.stringify({
      ...binding,
      status: response.runnerBreakUnavailable
        ? "no_visible_breaker"
        : response.runnerBreak.canPayFromCurrentCredits
          ? "breakable"
          : "unaffordable",
      ...(response.runnerBreak
        ? { requiredCredits: response.runnerBreak.requiredCredits }
        : {}),
      ...(traceComparable
        ? {
            effectClass: traceRunEnd ? "trace_run_end" : "trace_tag",
            corpBid: 0,
            corpTraceStrength: traceCorpBaseStrength({
              traceRulesProfile: "modern_open",
              traceLimit: trace!.traceLimit!,
            }),
            maximumRunnerTraceStrength: maximumRunnerStrength,
            guaranteedRunEnd:
              traceRunEnd &&
              response.runnerBreak?.canPayFromCurrentCredits !== true &&
              traceComparisonIsSuccessful(
                projected.traceRulesProfile,
                traceCorpBaseStrength({
                  traceRulesProfile: "modern_open",
                  traceLimit: trace!.traceLimit!,
                }),
                maximumRunnerStrength!,
              ),
          }
        : {}),
    }),
  };
}
