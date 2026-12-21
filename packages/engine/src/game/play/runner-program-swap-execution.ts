import {
  assertRunnerHeapTopPlay,
  removeRunnerHeapPlayedPrep,
} from "./runner-heap-top-play";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { buildLegalAction } from "../turn/action-builders";
import { definitionFor } from "../state/card-server-lookup";
import { cleanupUninstalledMaintenance } from "../state/maintenance-state";
import {
  canReturnProgramForSwap,
  runnerProgramSwapBinding,
} from "../install/runner-program-swap-state";

export type RunnerProgramSwapExecutionServices = {
  returnInstalledProgramToGrip: (cardId: CardInstanceId) => void;
  removeFromAllZones: (cardId: CardInstanceId) => void;
  spendClick: () => void;
  spendCredits: (amount: number) => void;
  installProgram: (action: LegalAction) => void;
};

/** Both source forms enter the ordinary installer only after all targets are bound. */
export function executeRunnerProgramSwap(
  state: GameState,
  action: LegalAction,
  services: RunnerProgramSwapExecutionServices,
): boolean {
  if (
    (action.type !== "play_event" &&
      action.type !== "activated_card_ability") ||
    typeof action.payload?.cardId !== "string"
  )
    return false;
  const binding = runnerProgramSwapBinding(state, action.payload.cardId);
  if (!binding) return false;
  const reinstall = binding.rule.kind === "return_and_reinstall_same_program";
  const returnId = action.payload.targetCardId;
  const programId = action.payload.secondTargetCardId;
  const q = action.runnerProgramSwapQuote;
  if (
    action.type !== binding.actionType ||
    action.side !== "runner" ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    state.pendingRunnerProgramSwap ||
    action.source !== binding.source.instanceId ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.abilityRef.sourceAbilityId !== binding.capabilityId ||
    action.payload.cardImplementationAbilityId !== binding.capabilityId ||
    typeof returnId !== "string" ||
    !canReturnProgramForSwap(state, returnId) ||
    typeof programId !== "string" ||
    (returnId === programId) !== reinstall ||
    (!reinstall && !state.runner.grip.includes(programId)) ||
    (reinstall && q?.installCredits !== 0) ||
    state.cardInstances[programId]?.owner !== "runner" ||
    state.cardInstances[programId]?.controller !== "runner" ||
    definitionFor(state, programId).type !== "program" ||
    !q ||
    q.actionId !== action.actionId ||
    q.stateVersion !== state.stateVersion ||
    q.sourceCardId !== action.source ||
    q.returnedProgramId !== returnId ||
    q.programCardId !== programId ||
    action.costs[0]?.returnProgramToGripCardId !== returnId ||
    action.costs[0]?.clicks !== 1 ||
    action.costs[0]?.credits !== binding.credits
  )
    throw new Error("runner_program_swap_event_binding_invalid");
  const sourceId = binding.source.instanceId;
  const playedFromHeap =
    binding.actionType === "play_event" &&
    assertRunnerHeapTopPlay(state, action, sourceId);
  const returnedDefinitionId = state.cardInstances[returnId]!.definitionId;
  const installPayload: NonNullable<LegalAction["payload"]> = {
    ...action.payload,
    cardId: programId,
    runnerProgramSwapOriginActionId: action.actionId,
  };
  delete installPayload.runnerHeapTopPlayGrantSourceId;
  delete installPayload.runnerHeapTopPlayGrantDefinitionId;
  delete installPayload.targetCardId;
  delete installPayload.secondTargetCardId;
  delete installPayload.cardImplementationCapabilityBindingKind;
  delete installPayload.cardImplementationAbilityId;
  delete installPayload.cardImplementationAbilityKey;
  delete installPayload.cardImplementationEffectKind;
  const install = buildLegalAction(
    state,
    "runner",
    "install_card",
    "Gewähltes Handprogramm installieren",
    programId,
    action.costs.slice(1),
    installPayload,
  );
  if (install.actionId !== q.normalInstallActionId)
    throw new Error("runner_program_swap_install_route_drift");
  // A payment window can publish its continuation ID. Its identity therefore
  // uses only this played source and version, never the still-hidden program.
  install.actionId = `rc.program_swap.${sourceId}.${state.stateVersion + 1}`;

  // applyAction has rebuilt this exact complete offer before entering this transaction.
  services.spendClick();
  services.spendCredits(action.costs[0]!.credits!);
  services.returnInstalledProgramToGrip(returnId);
  cleanupUninstalledMaintenance(state);
  if (!state.runner.grip.includes(returnId))
    throw new Error("runner_program_swap_return_cost_failed");
  if (binding.actionType === "play_event") {
    services.removeFromAllZones(sourceId);
    if (playedFromHeap) removeRunnerHeapPlayedPrep(state, action, sourceId);
    else {
      state.runner.heap.push(sourceId);
      state.cardInstances[sourceId] = {
        ...binding.source,
        faceup: true,
        zone: { side: "runner", zone: "heap" },
      };
    }
  }
  state.pendingRunnerProgramSwap = {
    originActionId: action.actionId,
    sourceCardId: sourceId,
    sourceDefinitionId: binding.source.definitionId,
    returnedProgramId: returnId,
    programCardId: programId,
    capabilityId: binding.capabilityId,
    normalInstallActionId: q.normalInstallActionId,
    installAction: structuredClone(install),
  };
  if (!reinstall) services.installProgram(install);
  action.payload = {
    ...action.payload,
    returnedToGrip: true,
    returnedProgramDefinitionId: returnedDefinitionId,
    ...(state.runner.rig.programs.includes(programId)
      ? {
          installedProgramDefinitionId:
            state.cardInstances[programId]!.definitionId,
        }
      : {}),
    programInstallContinuationOpened:
      !state.runner.rig.programs.includes(programId),
  };
  return true;
}
