import type {
  GameState,
  LegalAction,
  VisibleCard,
  VisibleCorpEncounterStrengthQuote,
  VisibleCorpEncounterBreakExchangeQuote,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { resolveEncounterAugmentation } from "../run/encounter-augmentation";
import { visibleCorpCard } from "./card-view";
import { visibleEffectiveEncounteredIceRunQuote } from "./visible-run-quote";
import {
  visibleCurrentIceBreakExchange,
  visibleRunnerBreakExchangeFacts,
} from "./visible-rez-resource-exchange-quote";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";

/** Executes the actual optional effect in a private clone, without advancing RNG
 * or stateVersion. The packet certifies this encounter only, including its debt. */
export function visibleEncounterAugmentationStrengthQuote(
  state: GameState,
  ice: VisibleCard,
  action: LegalAction,
): VisibleCorpEncounterStrengthQuote | undefined {
  const choice = state.pendingChoice,
    run = state.run;
  if (
    choice?.source !== "ice_encounter.optional_strength_counter" ||
    choice.side !== "corp" ||
    action.type !== "resolve_choice" ||
    action.side !== "corp" ||
    action.payload?.choiceId !== choice.choiceId ||
    !run ||
    run.phase !== "encounter_ice" ||
    run.encounteredIceId !== ice.instanceId ||
    choice.sourceCardInstanceId !== ice.instanceId
  )
    return;
  const effect =
    ice.definitionId &&
    engineCardByDefinitionId(ice.definitionId)?.engine.iceEncounter;
  const before = visibleEffectiveEncounteredIceRunQuote(
    state,
    ice.instanceId,
    ice,
  );
  if (
    !effect ||
    effect.kind !== "optional_strength_with_encounter_end_counter" ||
    !ice.definitionId ||
    !before ||
    action.expiresAtStateVersion !== state.stateVersion
  )
    throw Error("encounter_augmentation_quote_binding_invalid");
  const remainingEndTheRunCount = before.subroutines.filter(
    (s, index) =>
      s.type === "end_the_run" &&
      !run.brokenSubroutineIndexes.includes(index) &&
      !run.resolvedSubroutineIndexes.includes(index) &&
      !run.ignoredSubroutineIndexes?.includes(index),
  ).length;
  const binding = {
    kind: "ice_strength" as const,
    schemaVersion: 1 as const,
    actionId: action.actionId,
    capabilityKey: effect.capabilityKey,
    sourceCardInstanceId: ice.instanceId,
    sourceDefinitionId: ice.definitionId,
    sourceServerId: run.attackedServerId,
    targetIceInstanceId: ice.instanceId,
    targetDefinitionId: ice.definitionId,
    targetServerId: run.attackedServerId,
    runId: run.runId,
    stateVersion: state.stateVersion,
    creditCost: 0,
    sourceTrashed: false,
    expires: "encounter_end" as const,
    remainingEndTheRunCount,
  };
  if (hasUnprovenInstalledRunnerVisibility(state))
    return {
      ...binding,
      complete: false,
      reason: "installed_runner_visibility_unproven",
    };
  const projected = structuredClone(state);
  resolveEncounterAugmentation(projected, structuredClone(action), {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: ["use"] },
  });
  const afterIce = visibleCorpCard(projected, ice.instanceId, "corp", "ice");
  const after = visibleEffectiveEncounteredIceRunQuote(
    projected,
    ice.instanceId,
    afterIce,
  );
  if (
    !after ||
    projected.pendingChoice ||
    projected.randomCounter !== state.randomCounter ||
    projected.stateVersion !== state.stateVersion ||
    projected.run?.runId !== run.runId ||
    projected.corp.credits !== state.corp.credits
  )
    throw Error("encounter_augmentation_projection_invalid");
  const exchange = (
    s: GameState,
    card: VisibleCard,
    quote: VisibleEffectiveIceRunQuote,
  ): VisibleCorpEncounterBreakExchangeQuote | null => {
    if (!remainingEndTheRunCount) return null;
    if (isCurrentTemporaryIceEncounter(s, ice.instanceId))
      return {
        context: "temporary_encounter",
        runId: run.runId,
        cardId: ice.instanceId,
        targetServerId: run.attackedServerId,
        projectedServerId: run.attackedServerId,
        expiresAtStateVersion: state.stateVersion,
        ...visibleRunnerBreakExchangeFacts(
          s,
          ice.instanceId,
          card,
          quote,
          remainingEndTheRunCount,
        ),
      };
    return visibleCurrentIceBreakExchange(
      s,
      ice.instanceId,
      card,
      quote,
      remainingEndTheRunCount,
    );
  };
  return {
    ...binding,
    complete: true,
    corpCreditsAfter: projected.corp.credits,
    encounterEndCounter: structuredClone(effect.effect.encounterEndCounter),
    before,
    after,
    beforeExchange: exchange(state, ice, before),
    afterExchange: exchange(projected, afterIce, after),
  };
}
