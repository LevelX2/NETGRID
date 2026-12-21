import {
  openEncounterStrengthCopy,
  resolveEncounterStrengthCopy,
} from "../run/encounter-strength-copy";
import type {
  GameState,
  VisibleCard,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { cloneGameStateForAction } from "../apply-action-state";
import { getLegalActions } from "../legal-actions";
import {
  openEncounterAugmentation,
  resolveEncounterAugmentation,
} from "../run/encounter-augmentation";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveEncounteredIceRunQuote } from "./visible-run-quote";

/** A public Corp option at a future encounter with this visible ICE.
 * All other cards and their counters stay in the current board snapshot. */
export function runnerFutureEncounterAugmentationQuote(
  state: GameState,
  ice: VisibleCard,
  window: "runner" | "corp_discard" = "runner",
): VisibleEffectiveIceRunQuote | undefined {
  if (
    state.winner ||
    (window === "corp_discard"
      ? state.timingPoint !== "corp_discard.select_cards" || !!state.run
      : !(
          state.phase === "run" || state.timingPoint === "runner_action.main"
        )) ||
    !ice.known ||
    !ice.rezzed ||
    ice.maintenance ||
    !ice.definitionId ||
    state.run?.encounteredIceId === ice.instanceId
  )
    return undefined;
  const effect = cardImplementationForDefinitionId(
    ice.definitionId,
  )?.iceEncounter;
  if (
    effect?.kind !== "optional_counter_for_subroutine" &&
    effect?.kind !== "optional_strength_with_encounter_end_counter" &&
    effect?.kind !== "copy_current_rezzed_ice_strength"
  )
    return undefined;
  if (
    window === "corp_discard" &&
    effect.kind !== "optional_strength_with_encounter_end_counter"
  )
    return undefined;
  const server = state.corp.servers.find((s) => s.ice.includes(ice.instanceId));
  if (!server || (state.run && state.run.attackedServerId !== server.id))
    return undefined;
  const projected = cloneGameStateForAction(state);
  // Current Runner-only windows take priority over choices in getLegalActions.
  // They do not belong to the projected Corp encounter decision.
  delete projected.runnerCostPenaltySupportWindow;
  delete projected.pendingChoice;
  delete projected.trace;
  projected.phase = "run";
  projected.timingPoint = "run.encounter_ice";
  const run = projected.run;
  projected.run = {
    ...run,
    runId: state.run?.runId ?? state.stateVersion + 1,
    attackedServerId: server.id,
    phase: "encounter_ice",
    position: {
      kind: "ice",
      serverId: server.id,
      iceIndex: server.ice.indexOf(ice.instanceId),
    },
    encounteredIceId: ice.instanceId,
    brokenSubroutineIndexes: [],
    resolvedSubroutineIndexes: [],
    ignoredSubroutineIndexes: [],
    bartmossUsedBreakerIdsThisEncounter: [],
    blinkUsedSubroutinesByBreakerThisEncounter: {},
    encounterAdditionalSubroutines: [],
    successful: false,
  };
  delete projected.run.hiddenRunnerResourceAccessStartServerId;
  delete projected.run.encounterIceStrengthBonuses;
  delete projected.run.encounterEndIceCounters;
  delete projected.run.encounterTemporaryIceStrengthModifiers;
  delete projected.run.encounterTemporaryTraceCredits;
  const copy = effect.kind === "copy_current_rezzed_ice_strength";
  if (copy) {
    if (!openEncounterStrengthCopy(projected, ice.instanceId)) return undefined;
  } else {
    openEncounterAugmentation(projected, ice.instanceId);
  }
  projected.stateVersion += 1;
  const choice: GameState["pendingChoice"] = (projected as GameState)
    .pendingChoice;
  const offer = getLegalActions(projected, "corp").find(
    (a) =>
      a.type === "resolve_choice" && a.payload?.choiceId === choice?.choiceId,
  );
  if (!choice || !offer)
    throw Error("future_encounter_augmentation_offer_missing");
  const optionId = copy
    ? choice.options
        .filter((o) => o.id !== "decline" && o.selectable !== false)
        .sort(
          (a, b) =>
            Number(b.metadata?.strength) - Number(a.metadata?.strength) ||
            a.id.localeCompare(b.id),
        )[0]?.id
    : "use";
  if (!optionId) return undefined;
  (copy ? resolveEncounterStrengthCopy : resolveEncounterAugmentation)(
    projected,
    offer,
    {
      matchId: projected.matchId,
      side: "corp",
      actionId: offer.actionId,
      clientKnownStateVersion: projected.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [optionId],
      },
    },
  );
  const quote = visibleEffectiveEncounteredIceRunQuote(
    projected,
    ice.instanceId,
    visibleCorpCard(projected, ice.instanceId, "runner", "ice"),
  );
  if (!quote) throw Error("future_encounter_augmentation_projection_missing");
  return quote;
}
