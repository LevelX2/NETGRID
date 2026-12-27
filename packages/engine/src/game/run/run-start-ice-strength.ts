import { bindChoiceSource } from "@netgrid/shared";
import type { ChoiceOption, GameState, LegalAction } from "@netgrid/shared";
import { capabilityKey, canonicalCapabilityId } from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  canPayMaintenanceEntryCost,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";
import { definitionFor, mustServer } from "../state/card-server-lookup";

const KIND = "boost_other_fort_ice_at_run_start";

/** Capture only sources already active at the actual run-start event. */
export function captureRunStartIceStrength(state: GameState): void {
  const run = state.run;
  if (!run || run.runStartIceStrengthWindow)
    throw Error("run_start_strength_event_binding_invalid");
  const server = mustServer(state, run.attackedServerId);
  const sources = server.ice.flatMap((sourceCardInstanceId) => {
    const source = state.cardInstances[sourceCardInstanceId];
    if (
      !source?.rezzed ||
      source.owner !== "corp" ||
      source.controller !== "corp" ||
      source.zone.side !== "corp" ||
      source.zone.zone !== "serverIce" ||
      source.zone.serverId !== server.id ||
      !canPayMaintenanceEntryCost(state, sourceCardInstanceId)
    )
      return [];
    return (
      cardImplementationForDefinitionId(source.definitionId)?.fortRunWindows ??
      []
    )
      .filter((rule) => rule.kind === KIND)
      .map((rule) => ({
        sourceCardInstanceId,
        sourceDefinitionId: source.definitionId,
        capabilityKey: rule.capabilityKey,
      }));
  });
  if (sources.length)
    run.runStartIceStrengthWindow = { serverId: server.id, sources };
}

export function runStartIceStrengthOptions(state: GameState): ChoiceOption[] {
  const run = state.run,
    event = run?.runStartIceStrengthWindow;
  if (
    !run ||
    !event ||
    run.successful ||
    run.approachedIceId ||
    run.encounteredIceId ||
    run.phase !== "approach_ice" ||
    run.startOfRunIceRepositionOpen !== true ||
    run.attackedServerId !== event.serverId
  )
    return [];
  const server = mustServer(state, event.serverId);
  return event.sources.flatMap((binding) => {
    const source = state.cardInstances[binding.sourceCardInstanceId];
    const rule =
      source &&
      cardImplementationForDefinitionId(
        source.definitionId,
      )?.fortRunWindows?.find(
        (rule) =>
          rule.kind === KIND && rule.capabilityKey === binding.capabilityKey,
      );
    if (
      !source ||
      source.definitionId !== binding.sourceDefinitionId ||
      source.owner !== "corp" ||
      source.controller !== "corp" ||
      source.zone.side !== "corp" ||
      source.zone.zone !== "serverIce" ||
      source.zone.serverId !== server.id ||
      !source.rezzed ||
      !server.ice.includes(binding.sourceCardInstanceId) ||
      !canPayMaintenanceEntryCost(state, binding.sourceCardInstanceId) ||
      rule?.kind !== KIND
    )
      return [];
    const targets = server.ice.filter(
      (id) => id !== binding.sourceCardInstanceId,
    );
    if (targets.length < rule.minimumTargets) return [];
    for (const id of targets) {
      const ice = state.cardInstances[id];
      if (
        !ice ||
        ice.controller !== "corp" ||
        ice.zone.side !== "corp" ||
        ice.zone.zone !== "serverIce" ||
        ice.zone.serverId !== server.id ||
        definitionFor(state, id).type !== "ice"
      )
        throw Error("run_start_strength_target_geometry_invalid");
    }
    return [
      {
        id: `ice_strength_${binding.sourceCardInstanceId}_${binding.capabilityKey}`,
        value: binding.sourceCardInstanceId,
        label: `${definitionFor(state, binding.sourceCardInstanceId).title}: Overload for +${rule.amount} strength on all other ice`,
        metadata: {
          optionKind: KIND,
          sourceCardInstanceId: binding.sourceCardInstanceId,
          sourceDefinitionId: binding.sourceDefinitionId,
          sourceIcePosition: server.ice.indexOf(binding.sourceCardInstanceId),
          maintenanceSourceCardId: binding.sourceCardInstanceId,
          targetServerId: server.id,
          targetCardIds: targets.join(","),
          targetIceCount: targets.length,
          strengthBonus: rule.amount,
        },
      },
    ];
  });
}

export function recordRunStartIceStrengthWindow(
  state: GameState,
  action: LegalAction | undefined,
  decision: "offered" | "declined",
): void {
  const options = runStartIceStrengthOptions(state);
  if (!action || !options.length) return;
  action.payload = {
    ...action.payload,
    runStartStrengthDecision: decision,
    runStartStrengthSourceDefinitionIds: options.map(o => o.metadata!.sourceDefinitionId).join(","),
    runStartStrengthSourcePositions: options.map(o => o.metadata!.sourceIcePosition).join(","),
    runStartStrengthServerId: state.run!.attackedServerId,
    runStartStrengthRunId: state.run!.runId,
  };
}

/** Bind the whole current target set, then pay the shutdown before applying its effect. */
export function resolveRunStartIceStrength(
  state: GameState,
  action: LegalAction,
  selectedOptionId: string,
): void {
  const run = state.run,
    event = run?.runStartIceStrengthWindow,
    choice = state.pendingChoice;
  if (
    !run ||
    !event ||
    !choice ||
    choice.side !== "corp" ||
    choice.source !==
      bindChoiceSource("corp.start_of_run_redirect", {
        runId: run.runId,
        serverId: event.serverId,
      }) ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "corp" ||
    action.type !== "resolve_choice" ||
    action.payload?.choiceId !== choice.choiceId ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint
  )
    throw Error("run_start_strength_choice_binding_invalid");
  const offered = choice.options.find((o) => o.id === selectedOptionId);
  const current = runStartIceStrengthOptions(state).find(
    (o) => o.id === selectedOptionId,
  );
  if (
    !offered?.metadata ||
    !current?.metadata ||
    offered.value !== current.value ||
    Object.keys(offered.metadata).length !==
      Object.keys(current.metadata).length ||
    Object.entries(current.metadata).some(
      ([key, value]) =>
        new Map(Object.entries(offered.metadata!)).get(key) !== value,
    )
  )
    throw Error("run_start_strength_source_target_or_cost_drift");
  const sourceId = current.metadata.sourceCardInstanceId!;
  const bindingIndex = event.sources.findIndex(
    (s) =>
      s.sourceCardInstanceId === sourceId &&
      current.id === `ice_strength_${sourceId}_${s.capabilityKey}`,
  );
  const binding = event.sources[bindingIndex];
  if (
    !binding ||
    typeof current.metadata.targetCardIds !== "string" ||
    typeof current.metadata.strengthBonus !== "number"
  )
    throw Error("run_start_strength_source_missing");
  const targets = current.metadata.targetCardIds
    ? current.metadata.targetCardIds.split(",")
    : [];
  const amount = current.metadata.strengthBonus;
  const rule = cardImplementationForDefinitionId(
    binding.sourceDefinitionId,
  )?.fortRunWindows?.find(
    (entry) =>
      entry.kind === KIND && entry.capabilityKey === binding.capabilityKey,
  );
  if (rule?.kind !== KIND) throw Error("run_start_strength_rule_missing");
  payMaintenanceEntryCost(state, sourceId);
  run.runIceStrengthBonuses ??= [];
  const common = {
    sourceCardInstanceId: sourceId,
    sourceDefinitionId: binding.sourceDefinitionId,
    amount,
    runId: run.runId,
    activationStateVersion: state.stateVersion,
  };
  if (rule.followFort)
    run.runIceStrengthBonuses.push({ ...common, targetFortId: event.serverId });
  else
    for (const targetIceId of targets)
      run.runIceStrengthBonuses.push({ ...common, targetIceId });
  event.sources.splice(bindingIndex, 1);
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    fortRunWindowAbility: KIND,
    cardId: sourceId,
    sourceDefinitionId: binding.sourceDefinitionId,
    cardImplementationCapabilityBindingKind: "card_spec_capability_key",
    cardImplementationAbilityId: canonicalCapabilityId(
      binding.sourceDefinitionId,
      capabilityKey(binding.capabilityKey),
    ),
    cardImplementationAbilityKey: binding.capabilityKey,
    maintenanceSourceCardId: sourceId,
    runStartStrengthTargetCount: targets.length,
    runStartStrengthAmount: amount,
    runStartStrengthTargetPositions: targets
      .map((id) => mustServer(state, event.serverId).ice.indexOf(id))
      .join(","),
    runStartStrengthServerId: event.serverId,
    runStartStrengthRunId: run.runId,
    runStartStrengthSourceDefinitionId: binding.sourceDefinitionId,
    runStartStrengthSourcePosition: current.metadata.sourceIcePosition!,
    runId: run.runId,
  };
}
