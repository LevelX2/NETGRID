import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { currentEffectiveIceStrength } from "../state/current-effective-ice-strength";
import {
  addEncounterIceStrengthBonus,
  currentEncounterSelfStrengthTarget,
} from "../../ability-engine/encounter-ice-strength";
import { isCurrentTemporaryIceEncounter } from "../../mechanics/temporary-ice-encounter";
import { definitionFor } from "../state/card-server-lookup";
import { selectedChoiceIds } from "../choices/choice-validation";

export const ENCOUNTER_STRENGTH_COPY_SOURCE =
  "ice_encounter.copy_rezzed_strength";

function profileFor(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id];
  if (!card) return undefined;
  const profile = cardImplementationForDefinitionId(
    card.definitionId,
  )?.iceEncounter;
  if (profile?.kind !== "copy_current_rezzed_ice_strength") return undefined;
  const run = state.run;
  if (
    !card ||
    !run ||
    run.phase !== "encounter_ice" ||
    run.encounteredIceId !== id ||
    state.timingPoint !== "run.encounter_ice" ||
    card.controller !== "corp" ||
    card.maintenance ||
    (!(
      card.rezzed &&
      card.zone.side === "corp" &&
      card.zone.zone === "serverIce"
    ) &&
      !isCurrentTemporaryIceEncounter(state, id)) ||
    !Number.isSafeInteger(profile.credits) ||
    profile.credits < 0
  )
    throw Error("encounter_strength_copy_binding_invalid");
  return { card, run, profile };
}

function targets(state: GameState) {
  return state.corp.servers
    .flatMap((server) => server.ice)
    .filter(
      (id) =>
        state.cardInstances[id]?.rezzed === true &&
        definitionFor(state, id).type === "ice",
    )
    .sort((a, b) => a.localeCompare(b));
}
function optionId(id: CardInstanceId) {
  return `copy_ice_${id}`;
}

export function openEncounterStrengthCopy(
  state: GameState,
  id: CardInstanceId,
  action?: LegalAction,
): boolean {
  const f = profileFor(state, id);
  if (!f || f.profile.credits > state.corp.credits) return false;
  const possible = targets(state);
  if (!possible.length) return false;
  if (state.pendingChoice || state.trace)
    throw Error("encounter_strength_copy_window_occupied");
  const version = state.stateVersion + 1;
  state.pendingChoice = {
    choiceId: `encounter_strength_copy_${f.run.runId}_${version}`,
    source: ENCOUNTER_STRENGTH_COPY_SOURCE,
    sourceCardInstanceId: id,
    sourceCardDefinitionId: f.card.definitionId,
    side: "corp",
    presentationKey: "encounter_strength_copy",
    kind: "select_option",
    prompt:
      "Gerezztes ICE wählen, dessen Stärke für diese Begegnung übernommen wird",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: version,
    visibility: "public",
    options: [
      ...possible.map((target) => {
        const definition = definitionFor(state, target);
        const strength = currentEffectiveIceStrength(state, target);
        return {
          id: optionId(target),
          value: target,
          label: definition.title,
          metadata: {
            targetCardInstanceId: target,
            targetDefinitionId: definition.id,
            creditCost: f.profile.credits,
            strength,
          },
        };
      }),
      { id: "decline", value: "decline", label: "Stärke nicht übernehmen" },
    ],
  };
  state.activeSide = "corp";
  if (action) {
    action.payload = {
      ...action.payload,
      encounterStrengthCopyOpened: true,
      sourceDefinitionId: f.card.definitionId,
    };
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `encounter_strength_copy_open.${f.run.runId}.${version}`,
        kind: "ice_strength_copy",
        visibility: "public",
        side: "corp",
        amount: f.profile.credits,
        sourceDefinitionId: f.card.definitionId,
        reason: "copy_offered",
      },
    ];
  }
  return true;
}

export function resolveEncounterStrengthCopy(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
): void {
  const choice = state.pendingChoice;
  if (
    !choice ||
    choice.source !== ENCOUNTER_STRENGTH_COPY_SOURCE ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    playerAction.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    action.expiresAtStateVersion !== state.stateVersion ||
    !choice.sourceCardInstanceId
  )
    throw Error("encounter_strength_copy_choice_invalid");
  const source = choice.sourceCardInstanceId;
  const f = profileFor(state, source);
  if (!f || f.card.definitionId !== choice.sourceCardDefinitionId)
    throw Error("encounter_strength_copy_source_changed");
  const id = selectedChoiceIds(playerAction.selectedChoices)[0];
  const selection = choice.options.find(
    (o) => o.id === id && o.selectable !== false,
  );
  if (!selection) throw Error("encounter_strength_copy_option_invalid");
  if (selection.id === "decline") {
    action.payload = {
      ...action.payload,
      sourceDefinitionId: f.card.definitionId,
      encounterStrengthCopyDeclined: true,
    };
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `encounter_strength_copy_decline.${f.run.runId}.${state.stateVersion}`,
        kind: "ice_strength_copy",
        visibility: "public",
        side: "corp",
        amount: currentEffectiveIceStrength(state, source),
        sourceDefinitionId: f.card.definitionId,
        reason: "copy_declined",
      },
    ];
  } else {
    const target = selection.value;
    if (
      typeof target !== "string" ||
      optionId(target) !== selection.id ||
      !targets(state).includes(target) ||
      f.profile.credits > state.corp.credits
    )
      throw Error("encounter_strength_copy_target_or_funds_changed");
    const targetDefinition = definitionFor(state, target);
    const strength = currentEffectiveIceStrength(state, target);
    if (
      selection.metadata?.strength !== strength ||
      selection.metadata.creditCost !== f.profile.credits ||
      selection.metadata.targetCardInstanceId !== target ||
      selection.metadata.targetDefinitionId !== targetDefinition.id
    )
      throw Error("encounter_strength_copy_quote_changed");
    const before = currentEffectiveIceStrength(state, source);
    const delta = strength - before;
    state.corp.credits -= f.profile.credits;
    if (delta !== 0)
      addEncounterIceStrengthBonus(
        state,
        currentEncounterSelfStrengthTarget(state, source),
        source,
        f.card.definitionId,
        delta,
      );
    action.payload = {
      ...action.payload,
      sourceDefinitionId: f.card.definitionId,
      encounterStrengthCopyPaid: f.profile.credits,
      encounterStrengthCopyTargetDefinitionId: targetDefinition.id,
      encounterStrengthCopiedValue: strength,
    };
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `encounter_strength_copy.${f.run.runId}.${state.stateVersion}`,
        kind: "ice_strength_copy",
        visibility: "public",
        side: "corp",
        amount: strength,
        paidCredits: f.profile.credits,
        sourceDefinitionId: f.card.definitionId,
        cardDefinitionId: targetDefinition.id,
        reason: "encounter_end",
      },
    ];
  }
  delete state.pendingChoice;
  state.activeSide = "runner";
}
