import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { holdsEmptyWindows } from "../window-hold";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  isInstalledRunnerCard,
  payMaintenanceEntryCost,
} from "../state/maintenance-state";

/** Canonical source binding, never inferred from a title, ID or planning hint. */
export function preEncounterInstallSources(state: GameState) {
  return [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ]
    .slice()
    .sort()
    .flatMap((sourceCardId) => {
      const source = state.cardInstances[sourceCardId];
      if (
        !source ||
        source.owner !== "runner" ||
        source.controller !== "runner" ||
        source.maintenance ||
        !source.rezzed ||
        !isInstalledRunnerCard(state, sourceCardId)
      )
        return [];
      const card = engineCardByDefinitionId(source.definitionId);
      return (card?.engine.fortRunWindows ?? []).flatMap((rule) =>
        rule.kind === "install_grip_program_before_encounter"
          ? [
              {
                sourceCardId,
                sourceDefinitionId: source.definitionId,
                creditDiscount: rule.creditDiscount ?? 0,
                capabilityId: canonicalCapabilityId(
                  source.definitionId,
                  rule.capabilityKey,
                ),
              },
            ]
          : [],
      );
    });
}

export function openPreEncounterInstallWindow(
  state: GameState,
  iceId: CardInstanceId,
): boolean {
  const run = state.run;
  if (!run) throw new Error("pre_encounter_install_run_missing");
  // The install opportunity has already closed before entry-tax support opens.
  // Resume that existing payment stage, never a second install opportunity.
  if (run.pendingEncounterEntryIceId === iceId) return false;
  const window = run.preEncounterInstallWindow;
  if (window) {
    if (window.iceId !== iceId)
      throw new Error("pre_encounter_install_ice_drift");
    if (window.closing) {
      delete run.preEncounterInstallWindow;
      return false;
    }
    return true;
  }
  const ice = state.cardInstances[iceId];
  if (
    !ice?.rezzed ||
    (!holdsEmptyWindows(state, "runner") &&
      preEncounterInstallSources(state).length === 0)
  )
    return false;
  if (run.approachedIceId !== iceId || run.phase !== "approach_ice")
    throw new Error("pre_encounter_install_approach_unbound");
  delete run.encounteredIceId;
  run.preEncounterInstallWindow = { iceId };
  state.timingPoint = "run.approach_ice";
  state.activeSide = "runner";
  return true;
}

/** A normal install may waive its action only under this actual paid run continuation. */
export function payPreEncounterInstallCost(
  state: GameState,
  action: LegalAction,
): boolean {
  const rawSource = action.payload?.preEncounterInstallSourceId;
  if (rawSource === undefined) return false;
  const run = state.run,
    window = run?.preEncounterInstallWindow;
  const programId = action.payload?.cardId;
  const source =
    typeof rawSource === "string" ? state.cardInstances[rawSource] : undefined;
  const program =
    typeof programId === "string" ? state.cardInstances[programId] : undefined;
  if (
    !run ||
    !window ||
    window.closing ||
    action.side !== "runner" ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "run.approach_ice" ||
    run.phase !== "approach_ice" ||
    run.approachedIceId !== window.iceId ||
    action.payload?.iceId !== window.iceId ||
    !state.cardInstances[window.iceId]?.rezzed ||
    !source ||
    !program ||
    program.owner !== "runner" ||
    program.controller !== "runner" ||
    program.zone.side !== "runner" ||
    program.zone.zone !== "grip" ||
    !state.runner.grip.includes(programId as string) ||
    engineCardByDefinitionId(program.definitionId)?.cardType !== "program"
  )
    throw new Error("pre_encounter_install_binding_invalid");
  const paid = window.installation;
  if (paid) {
    if (
      paid.sourceCardId !== rawSource ||
      paid.programCardId !== programId ||
      paid.sourceDefinitionId !== source.definitionId ||
      paid.capabilityId !== action.payload?.preEncounterInstallCapabilityId ||
      (action.type === "install_card"
        ? action.actionId
        : action.payload?.preEncounterInstallOriginActionId) !==
        paid.originActionId
    )
      throw new Error("pre_encounter_install_paid_origin_invalid");
    return true;
  }
  const binding = preEncounterInstallSources(state).find(
    (candidate) =>
      candidate.sourceCardId === rawSource &&
      candidate.capabilityId ===
        action.payload?.preEncounterInstallCapabilityId,
  );
  if (
    !binding ||
    action.type !== "install_card" ||
    action.abilityRef?.sourceCardInstanceId !== rawSource ||
    action.abilityRef.sourceAbilityId !== binding.capabilityId
  )
    throw new Error("pre_encounter_install_source_unbound");
  payMaintenanceEntryCost(state, binding.sourceCardId);
  window.installation = {
    originActionId: action.actionId,
    sourceCardId: binding.sourceCardId,
    sourceDefinitionId: binding.sourceDefinitionId,
    programCardId: programId as string,
    capabilityId: binding.capabilityId,
    creditDiscount: binding.creditDiscount,
  };
  return true;
}

export function finishPreEncounterInstallation(state: GameState): void {
  const window = state.run?.preEncounterInstallWindow;
  if (
    window?.installation &&
    isInstalledRunnerCard(state, window.installation.programCardId)
  )
    delete window.installation;
}

export function closePreEncounterInstallWindow(
  state: GameState,
  action: LegalAction,
): CardInstanceId {
  const run = state.run,
    window = run?.preEncounterInstallWindow;
  if (
    !window ||
    window.installation ||
    window.closing ||
    action.side !== "runner" ||
    action.type !== "continue_run" ||
    action.payload?.preEncounterInstallContinue !== true ||
    action.payload?.iceId !== window.iceId ||
    run?.approachedIceId !== window.iceId ||
    run.phase !== "approach_ice" ||
    state.timingPoint !== "run.approach_ice"
  )
    throw new Error("pre_encounter_install_close_unbound");
  window.closing = true;
  return window.iceId;
}
