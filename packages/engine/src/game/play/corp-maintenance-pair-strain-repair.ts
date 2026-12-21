import type { CardDefinition, CardInstanceId, GameState, LegalAction, PlayerAction } from "@netgrid/shared";

import { onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import { removeInstalledIceCounters } from "../../ability-engine/installed-ice-counters";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";

export const CORP_MAINTENANCE_PAIR_STRAIN_REPAIR = "corp.maintenance_pair_strain_repair";

function quote(state: GameState, definition: CardDefinition, sourceId: CardInstanceId) {
  const source = state.cardInstances[sourceId];
  const binding = onPlayAbilityBindingForDefinition(definition);
  const effect = binding?.ability.effects[0];
  if (!binding || effect?.kind !== "repair_maintained_cards" ||
      effect.optionalIceRepairAfterTwo !== true || binding.ability.effects.length !== 1 ||
      !source?.faceup || source.definitionId !== definition.id ||
      source.owner !== "corp" || source.controller !== "corp" || source.zone.side !== "corp" ||
      source.zone.zone !== "archives" || !state.corp.archives.includes(sourceId))
    return;
  const targets = state.corp.servers.flatMap((server) => server.ice.flatMap((id, i) => {
    const ice = state.cardInstances[id];
    return ice?.owner === "corp" && ice.controller === "corp" && ice.zone.side === "corp" &&
      ice.zone.zone === "serverIce" && ice.zone.serverId === server.id &&
      (ice.counters?.strain ?? 0) >= 1
      ? [{ id, serverId: server.id, position: i }] : [];
  }));
  return { binding, targets };
}

function choiceId(sourceId: CardInstanceId, version: number) {
  return `${CORP_MAINTENANCE_PAIR_STRAIN_REPAIR}:${sourceId}:${version}`;
}

export function openMaintenancePairStrainRepair(
  state: GameState, definition: CardDefinition, action: LegalAction,
  restoredIds: [CardInstanceId, CardInstanceId],
): void {
  const sourceId = action.source;
  const q = quote(state, definition, sourceId);
  if (!q || action.abilityRef?.sourceAbilityId !== q.binding.sourceAbilityId ||
      restoredIds[0] === restoredIds[1] || state.pendingChoice)
    throw Error("maintenance_pair_strain_repair_source_invalid");
  if (!q.targets.length) return;
  const version = state.stateVersion + 1;
  state.pendingChoice = {
    choiceId: choiceId(sourceId, version),
    source: CORP_MAINTENANCE_PAIR_STRAIN_REPAIR,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: definition.id,
    stateVersion: version,
    side: "corp",
    kind: "select_option",
    presentationKey: "corp_maintenance_pair_strain_repair",
    prompt: "Entferne 1 Verschleißmarker von einem eigenen ICE oder verzichte.",
    minSelections: 1,
    maxSelections: 1,
    visibility: "private_to_side",
    options: [
      { id: "decline", label: "Verzichten", value: "decline" },
      ...q.targets.map((target) => ({
        id: `repair:${target.id}`,
        label: definitionFor(state, target.id).title,
        value: target.id,
        metadata: { targetCardInstanceId: target.id, targetServerId: target.serverId, targetIcePosition: target.position, amount: 1 },
      })),
    ],
    maintenancePairStrainRepair: {
      sourceAbilityId: q.binding.sourceAbilityId,
      restoredIds,
    },
  };
}

export function resolveMaintenancePairStrainRepair(
  state: GameState, action: LegalAction, player: PlayerAction,
): void {
  const choice = state.pendingChoice;
  const sourceId = choice?.sourceCardInstanceId;
  const restored = choice?.maintenancePairStrainRepair;
  const ids = selectedChoiceIds(player.selectedChoices);
  const selected = choice?.options.find((o) => o.id === ids[0] && o.selectable !== false);
  if (!choice || !sourceId || !restored ||
      choice.source !== CORP_MAINTENANCE_PAIR_STRAIN_REPAIR ||
      choice.side !== "corp" || action.side !== "corp" || player.side !== "corp" ||
      state.activeSide !== "corp" || choice.visibility !== "private_to_side" ||
      choice.stateVersion !== state.stateVersion || action.payload?.choiceId !== choice.choiceId ||
      player.selectedChoices?.choiceId !== choice.choiceId ||
      choice.choiceId !== choiceId(sourceId, state.stateVersion) ||
      ids.length !== 1 || !selected || restored.restoredIds.length !== 2 ||
      new Set(restored.restoredIds).size !== 2 ||
      restored.restoredIds.some((id) => {
        const card = state.cardInstances[id];
        return card?.owner !== "corp" || card.controller !== "corp" || card.zone.side !== "corp" ||
          (card.zone.zone !== "serverIce" && card.zone.zone !== "serverRoot") ||
          card.maintenance;
      }))
    throw Error("maintenance_pair_strain_repair_choice_unbound");
  const definition = definitionFor(state, sourceId);
  const q = quote(state, definition, sourceId);
  if (!q?.targets.length || choice.sourceCardDefinitionId !== definition.id ||
      q.binding.sourceAbilityId !== restored.sourceAbilityId || choice.kind !== "select_option" ||
      choice.minSelections !== 1 || choice.maxSelections !== 1)
    throw Error("maintenance_pair_strain_repair_source_unbound");
  if (selected.id === "decline") {
    if (selected.value !== "decline") throw Error("maintenance_pair_strain_repair_decline_unbound");
  } else {
    const target = q.targets.find((candidate) =>
      selected.id === `repair:${candidate.id}` && selected.value === candidate.id &&
      selected.metadata?.targetCardInstanceId === candidate.id &&
      selected.metadata?.targetServerId === candidate.serverId &&
      selected.metadata?.targetIcePosition === candidate.position &&
      selected.metadata?.amount === 1,
    );
    if (!target) throw Error("maintenance_pair_strain_repair_target_unbound");
    const ice = state.cardInstances[target.id]!;
    action.resolvedEffects = [
      ...(action.resolvedEffects ?? []),
      {
        effectId: `${definition.id}.operation.repair.strain`,
        kind: "counter_change",
        sourceDefinitionId: definition.id,
        sourceTitle: definition.title,
        visibility: "public",
        side: "corp",
        reason: "card_resolver",
        ...(ice.faceup || ice.rezzed
          ? { cardDefinitionId: ice.definitionId, cardTitle: definitionFor(state, target.id).title } : {}),
        counterMutation: removeInstalledIceCounters(state, target.id, "strain", 1),
      },
    ];
  }
  action.payload = {
    ...action.payload,
    maintenancePairStrainRepairResult: selected.id === "decline" ? "declined" : "repaired",
    maintenancePairStrainRepairSourceDefinitionId: definition.id,
  };
  delete state.pendingChoice;
}
