import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import { runnerHeapTopPlayBinding } from "../play/runner-heap-top-play";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { isInstalledRunnerCard } from "../state/maintenance-state";
import { fixedPlayCostCredits } from "../payment/play-cost";
import { definitionFor } from "../state/card-server-lookup";

/** One shared rule owner for an event and an installed exchange capability. */
export function runnerProgramSwapRule(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const source = state.cardInstances[sourceId];
  const engine =
    source && engineCardByDefinitionId(source.definitionId)?.engine;
  if (!engine) return undefined;
  if (engine.runnerProgramSwap) {
    if (engine.runnerEventTargetedEffect)
      throw new Error("runner_program_swap_source_ambiguous");
    return {
      rule: engine.runnerProgramSwap,
      actionType: "activated_card_ability" as const,
      credits: engine.runnerProgramSwap.cost.credits,
    };
  }
  if (
    engine.runnerEventTargetedEffect?.kind ===
      "return_installed_program_then_install_grip_program" ||
    engine.runnerEventTargetedEffect?.kind ===
      "return_and_reinstall_same_program"
  )
    return {
      rule: engine.runnerEventTargetedEffect,
      actionType: "play_event" as const,
      credits: fixedPlayCostCredits(definitionFor(state, sourceId)),
    };
  return undefined;
}

/** Both instances belong to the current offer, before any cost is paid. */
export function runnerProgramSwapBinding(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const source = state.cardInstances[sourceId];
  const binding = runnerProgramSwapRule(state, sourceId);
  if (
    !source ||
    !binding ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    source.zone.side !== "runner"
  )
    return undefined;
  if (binding.actionType === "play_event") {
    if (
      (source.zone.zone !== "grip" || !state.runner.grip.includes(sourceId)) &&
      runnerHeapTopPlayBinding(state)?.cardId !== sourceId
    )
      return undefined;
  } else if (
    !source.faceup ||
    source.maintenance ||
    !isInstalledRunnerCard(state, sourceId)
  )
    return undefined;
  return {
    ...binding,
    source,
    capabilityId: canonicalCapabilityId(
      source.definitionId,
      binding.rule.capabilityKey,
    ),
  };
}

export function canReturnProgramForSwap(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const source = state.cardInstances[id];
  return (
    source !== undefined &&
    source.owner === "runner" &&
    source.controller === "runner" &&
    source.faceup === true &&
    isInstalledRunnerCard(state, id) &&
    state.runner.rig.programs.includes(id) &&
    engineCardByDefinitionId(source.definitionId)?.cardType === "program" &&
    source.installedAsRunnerProgram?.removeFromGameOnLeavePlay !== true
  );
}

export function paidFreeRunnerProgramReinstall(
  state: GameState,
  action: LegalAction,
): boolean {
  return (
    isPaidRunnerProgramSwapInstall(state, action) &&
    state.pendingRunnerProgramSwap!.returnedProgramId ===
      state.pendingRunnerProgramSwap!.programCardId
  );
}

/** Only the exact already-paid exchange waives the ordinary install action. */
export function isPaidRunnerProgramSwapInstall(
  state: GameState,
  action: LegalAction,
): boolean {
  const origin = action.payload?.runnerProgramSwapOriginActionId;
  if (origin === undefined) return false;
  const paid = state.pendingRunnerProgramSwap;
  const source = paid && state.cardInstances[paid.sourceCardId];
  const binding = paid && runnerProgramSwapRule(state, paid.sourceCardId);
  const target = paid && state.cardInstances[paid.programCardId];
  if (
    !paid ||
    !source ||
    !binding ||
    !target ||
    action.side !== "runner" ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    origin !== paid.originActionId ||
    source.definitionId !== paid.sourceDefinitionId ||
    source.owner !== "runner" ||
    source.controller !== "runner" ||
    (binding.actionType === "play_event" &&
      !isPlayedRunnerPrepSource(state, paid.sourceCardId)) ||
    canonicalCapabilityId(source.definitionId, binding.rule.capabilityKey) !==
      paid.capabilityId ||
    action.payload?.cardId !== paid.programCardId ||
    target.owner !== "runner" ||
    target.controller !== "runner" ||
    target.zone.zone !== "grip" ||
    !state.runner.grip.includes(paid.programCardId) ||
    (paid.returnedProgramId === paid.programCardId) !==
      (binding.rule.kind === "return_and_reinstall_same_program") ||
    (binding.rule.kind === "return_and_reinstall_same_program" &&
      paid.installAction.costs.some((cost) => (cost.credits ?? 0) !== 0)) ||
    (action.type === "install_card" &&
      action.actionId !== paid.installAction.actionId)
  )
    throw new Error("runner_program_swap_paid_install_unbound");
  return true;
}
