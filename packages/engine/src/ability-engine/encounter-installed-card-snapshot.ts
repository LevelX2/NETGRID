import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import {
  isInstalledCorpIce,
  isInstalledRunnerCard,
} from "../mechanics/maintenance-state";
import { isCurrentTemporaryIceEncounter } from "../mechanics/temporary-ice-encounter";
import { addCurrentEncounterSubroutines } from "./encounter-additional-subroutines";
import {
  addEncounterIceStrengthBonus,
  currentEncounterSelfStrengthTarget,
} from "./encounter-ice-strength";

export function installedCardEncounterProfile(
  state: GameState,
  iceId: CardInstanceId,
) {
  const instance = state.cardInstances[iceId];
  const effect =
    instance &&
    cardImplementationForDefinitionId(instance.definitionId)?.iceEncounter;
  if (effect?.kind !== "installed_card_count_strength_and_subroutines")
    return undefined;
  if (
    effect.visibility !== "public" ||
    effect.rounding !== "down" ||
    !Number.isSafeInteger(effect.divisor) ||
    effect.divisor <= 0 ||
    !effect.cardTypes.length ||
    new Set(effect.cardTypes).size !== effect.cardTypes.length ||
    effect.cardTypes.some(
      (type) => type !== "program" && type !== "hardware",
    ) ||
    effect.subroutine.kind !== "end_the_run" ||
    effect.subroutine.visibility !== "public"
  )
    throw Error("encounter_installed_card_profile_invalid");
  return effect;
}

export function hasPublicInstalledCardEncounterInputs(
  state: GameState,
  iceId: CardInstanceId,
): boolean {
  const profile = installedCardEncounterProfile(state, iceId);
  return (
    !profile ||
    profile.cardTypes.every((type) =>
      (type === "program"
        ? state.runner.rig.programs
        : state.runner.rig.hardware
      ).every((id) => state.cardInstances[id]?.faceup === true),
    )
  );
}

/** Execution and conditional projections use this exact count, mutation and result owner. */
export function captureInstalledCardEncounterSnapshot(
  state: GameState,
  iceId: CardInstanceId,
  action?: LegalAction,
) {
  const profile = installedCardEncounterProfile(state, iceId);
  if (!profile || state.cardInstances[iceId]!.maintenance) return;
  const binding = currentEncounterSelfStrengthTarget(state, iceId);
  const run = state.run!;
  if (run.encounterInstalledCardSnapshot)
    throw Error("encounter_installed_card_snapshot_already_captured");
  const ids = profile.cardTypes.flatMap((type) =>
    type === "program" ? state.runner.rig.programs : state.runner.rig.hardware,
  );
  if (new Set(ids).size !== ids.length)
    throw Error("encounter_installed_card_duplicate");
  for (const id of ids)
    if (!isInstalledRunnerCard(state, id))
      throw Error("encounter_installed_card_zone_invalid");
  // Rig membership includes installed hosted cards and cards installed as programs.
  // Printed type, MU, maintenance and ownership do not replace that installed role.
  const installedCount = ids.length;
  const value = Math.floor(installedCount / profile.divisor);
  run.encounterInstalledCardSnapshot = {
    sourceCardInstanceId: iceId,
    sourceDefinitionId: binding.targetDefinitionId,
    runId: run.runId,
    stateVersion: state.stateVersion,
    installedCount,
    value,
  };
  if (value > 0)
    addEncounterIceStrengthBonus(
      state,
      binding,
      iceId,
      binding.targetDefinitionId,
      value,
    );
  const result = addCurrentEncounterSubroutines(
    state,
    iceId,
    binding.targetDefinitionId,
    {
      count: value,
      subroutineKind: profile.subroutine.kind,
    },
  );
  if (action)
    action.payload = {
      ...action.payload,
      ...result.publicPayload,
      encounterInstalledCardSourceDefinitionId: binding.targetDefinitionId,
      encounterInstalledCardCount: installedCount,
      encounterInstalledCardValue: value,
    };
}

/** A missing initialized receipt is an error, never a new count or an implicit zero. */
export function requireInstalledCardEncounterSnapshot(
  state: GameState,
  iceId: CardInstanceId,
) {
  const profile = installedCardEncounterProfile(state, iceId);
  const run = state.run,
    card = state.cardInstances[iceId];
  if (
    !profile ||
    card?.maintenance ||
    run?.phase !== "encounter_ice" ||
    run.encounteredIceId !== iceId ||
    !(
      isInstalledCorpIce(state, iceId) ||
      isCurrentTemporaryIceEncounter(state, iceId)
    )
  )
    return undefined;
  const receipt = run.encounterInstalledCardSnapshot;
  if (
    !receipt ||
    receipt.sourceCardInstanceId !== iceId ||
    receipt.sourceDefinitionId !== card!.definitionId ||
    receipt.runId !== run.runId ||
    !Number.isSafeInteger(receipt.stateVersion) ||
    receipt.stateVersion < 0 ||
    receipt.stateVersion > state.stateVersion ||
    !Number.isSafeInteger(receipt.installedCount) ||
    receipt.installedCount < 0 ||
    receipt.value !== Math.floor(receipt.installedCount / profile.divisor)
  )
    throw Error("encounter_installed_card_snapshot_binding_invalid");
  return receipt;
}
