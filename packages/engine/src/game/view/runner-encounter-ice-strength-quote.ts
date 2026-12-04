import type { GameState, LegalAction } from "@netgrid/shared";
import type { RunnerEncounterIceStrengthQuote } from "@netgrid/shared";
import { activatedAbilityBindingForLegalAction } from "../../ability-engine/card-capability-binding";
import { currentEncounterIceStrengthEffect } from "../../ability-engine/card-implementation-runtime-activated-targets";
import { validateEncounterIceStrengthAction } from "../../ability-engine/encounter-ice-strength";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { visibleCorpCard, visibleOwnCardForViewer } from "./card-view";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";

/** Resolve one actual offered pure strength action on the existing isolated
 * resolver. This is neither a future legal offer nor a simulated run result. */
export function visibleRunnerEncounterIceStrengthQuote(
  state: GameState,
  action: LegalAction,
  project: () => GameState,
): RunnerEncounterIceStrengthQuote | undefined {
  if (
    !state.run ||
    action.side !== "runner" ||
    action.type !== "activated_card_ability"
  )
    return;
  const source = state.cardInstances[action.source];
  const definition = source && CARD_DEFINITIONS_BY_ID[source.definitionId];
  if (!definition) return;
  const { ability } = activatedAbilityBindingForLegalAction(definition, action);
  const effect = currentEncounterIceStrengthEffect(ability);
  if (
    !effect ||
    effect.kind !== "add_current_encounter_ice_strength" ||
    effect.target !== "encountered_ice" ||
    effect.amount >= 0
  )
    return;
  if (
    ability.effects.length !== 1 ||
    ability.costs.filter((c) => c.kind === "trash_source" && c.amount === 1)
      .length !== 1 ||
    ability.costs.some((c) => c.kind !== "trash_source" && c.kind !== "credit")
  )
    return;
  const binding = validateEncounterIceStrengthAction(
    state,
    action,
    source.instanceId,
    effect.target,
  );
  const creditCost = action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
  const projected = project();
  if (
    projected.run?.runId !== binding.runId ||
    projected.run.phase !== "encounter_ice" ||
    projected.run.encounteredIceId !== binding.targetIceId ||
    projected.pendingChoice ||
    projected.runnerCostPenaltySupportWindow ||
    !projected.runner.heap.includes(source.instanceId) ||
    projected.runner.credits !== state.runner.credits - creditCost
  )
    throw Error("runner_encounter_strength_projection_binding_invalid");
  const projectedIce = visibleCorpCard(
    projected,
    binding.targetIceId,
    "runner",
    "ice",
  );
  const runQuote = visibleEffectiveIceRunQuote(
    projected,
    binding.targetIceId,
    projectedIce,
  );
  if (!runQuote)
    throw Error("runner_encounter_strength_projection_missing_ice_quote");
  projectedIce.effectiveRunQuote = runQuote;
  return {
    schemaVersion: "runner-encounter-ice-strength-v1",
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    runId: binding.runId,
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    targetIceId: binding.targetIceId,
    sourceTrashed: true,
    creditCost,
    projectedIce,
    projectedRig: [
      ...projected.runner.rig.programs,
      ...projected.runner.rig.hardware,
      ...projected.runner.rig.resources,
    ].map((id) => visibleOwnCardForViewer(projected, id, "runner")),
  };
}
