import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PreparedIceEncounter,
  PublicIceMeasurementChange,
} from "@netgrid/shared";
import type { ActivatedCardAbilityImplementation } from "./definition-types";
import { isInstalledRunnerCard } from "../mechanics/maintenance-state";
import {
  addEncounterIceStrengthBonus,
  currentEncounterSelfStrengthTarget,
} from "./encounter-ice-strength";

export function preparedIceEncounterEffect(
  ability: ActivatedCardAbilityImplementation,
) {
  return ability.effects.find(
    (effect) => effect.kind === "prepare_ice_encounter_strength",
  );
}

/** Public position is the only offer binding for an undisclosed ICE. */
export function boundInstalledIceTarget(
  state: GameState,
  action: LegalAction,
): CardInstanceId {
  const index = action.payload?.targetIceIndex;
  const server = state.corp.servers.find(
    (s) => s.id === action.payload?.targetServerId,
  );
  const id =
    typeof index === "number" && Number.isSafeInteger(index) && index >= 0
      ? server?.ice[index]
      : undefined;
  const target = id ? state.cardInstances[id] : undefined;
  if (
    !id ||
    !target ||
    target.owner !== "corp" ||
    target.controller !== "corp" ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverIce" ||
    target.zone.serverId !== server?.id
  )
    throw Error("prepared_ice_position_binding_invalid");
  return id;
}

export function prepareIceEncounter(
  state: GameState,
  sourceId: CardInstanceId,
  targetIceId: CardInstanceId,
  amount: number,
): PublicIceMeasurementChange {
  const source = state.cardInstances[sourceId];
  const target = state.cardInstances[targetIceId];
  if (
    !source ||
    source.controller !== "runner" ||
    !source.faceup ||
    !isInstalledRunnerCard(state, sourceId) ||
    state.run ||
    !Number.isSafeInteger(amount) ||
    amount === 0 ||
    !target ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverIce" ||
    state.corp.servers.find((s) => s.ice.includes(targetIceId))?.id !==
      target.zone.serverId
  )
    throw Error("prepared_ice_encounter_binding_invalid");
  const existing = state.preparedIceEncounters ?? [];
  const record: PreparedIceEncounter = {
    sourceCardInstanceId: sourceId,
    sourceDefinitionId: source.definitionId,
    targetIceId,
    amount,
    createdAtStateVersion: state.stateVersion,
    runId: null,
  };
  state.preparedIceEncounters = [
    ...existing.filter((r) => r.sourceCardInstanceId !== sourceId),
    record,
  ];
  return publicIceMeasurementChange(
    state,
    record,
    existing.some((r) => r.sourceCardInstanceId === sourceId)
      ? "replaced"
      : "prepared",
  );
}

export function bindPreparedIceEncountersToRun(state: GameState): void {
  if (!state.run) throw Error("prepared_ice_run_missing");
  for (const record of state.preparedIceEncounters ?? []) {
    if (record.runId !== null)
      throw Error("prepared_ice_previous_run_not_cleared");
    record.runId = state.run.runId;
  }
}

/** Uses the paid encounter-strength owner, not a second strength formula. */
export function consumePreparedIceEncounters(
  state: GameState,
  action?: LegalAction,
): void {
  const run = state.run;
  if (!run?.encounteredIceId) throw Error("prepared_ice_encounter_missing");
  const records = (state.preparedIceEncounters ?? []).filter(
    (r) => r.runId === run.runId && r.targetIceId === run.encounteredIceId,
  );
  for (const record of records) {
    // Entry can still be carrying the outer rez action's timing.
    const encounterState = {
      ...state,
      timingPoint: "run.encounter_ice" as const,
    };
    const binding = currentEncounterSelfStrengthTarget(
      encounterState,
      record.targetIceId,
    );
    addEncounterIceStrengthBonus(
      encounterState,
      binding,
      record.sourceCardInstanceId,
      record.sourceDefinitionId,
      record.amount,
    );
    appendIceMeasurementChange(
      action,
      publicIceMeasurementChange(state, record, "consumed"),
    );
  }
  removePrepared(state, (r) => records.includes(r));
}

export function expirePreparedIceEncounters(
  state: GameState,
  action?: LegalAction,
): void {
  const id = state.run?.runId;
  if (id === undefined) throw Error("prepared_ice_run_missing");
  for (const record of state.preparedIceEncounters ?? []) {
    if (record.runId === id)
      appendIceMeasurementChange(
        action,
        publicIceMeasurementChange(state, record, "run_ended"),
      );
  }
  removePrepared(state, (r) => r.runId === id);
}

/** Called only by real zone removal, not by movement inside the installation. */
export function removePreparedIceEncountersForCard(
  state: GameState,
  id: CardInstanceId,
): void {
  removePrepared(
    state,
    (r) => r.sourceCardInstanceId === id || r.targetIceId === id,
  );
}

function removePrepared(
  state: GameState,
  predicate: (r: PreparedIceEncounter) => boolean,
) {
  if (!state.preparedIceEncounters) return;
  state.preparedIceEncounters = state.preparedIceEncounters.filter(
    (r) => !predicate(r),
  );
  if (!state.preparedIceEncounters.length) delete state.preparedIceEncounters;
}

export function publicIceMeasurementChange(
  state: GameState,
  record: PreparedIceEncounter,
  status: PublicIceMeasurementChange["status"],
): PublicIceMeasurementChange {
  const server = state.corp.servers.find((s) =>
    s.ice.includes(record.targetIceId),
  );
  const target = state.cardInstances[record.targetIceId];
  if (!server || !target) throw Error("prepared_ice_public_position_missing");
  return {
    status,
    sourceCardInstanceId: record.sourceCardInstanceId,
    sourceDefinitionId: record.sourceDefinitionId,
    ...(target.rezzed ? { targetDefinitionId: target.definitionId } : {}),
    serverId: server.id,
    iceIndex: server.ice.indexOf(record.targetIceId),
    amount: record.amount,
  };
}

export function appendIceMeasurementChange(
  action: LegalAction | undefined,
  change: PublicIceMeasurementChange,
): void {
  if (!action) return;
  const changes = readIceMeasurementChanges(
    action.payload?.iceMeasurementChangesJson,
  );
  action.payload = {
    ...action.payload,
    iceMeasurementChangesJson: JSON.stringify([...changes, change]),
  };
}

export function readIceMeasurementChanges(
  value: unknown,
): PublicIceMeasurementChange[] {
  if (value === undefined) return [];
  if (typeof value !== "string")
    throw Error("prepared_ice_public_result_invalid");
  const result: unknown = JSON.parse(value);
  if (!Array.isArray(result)) throw Error("prepared_ice_public_result_invalid");
  for (const row of result) {
    if (
      !row ||
      typeof row !== "object" ||
      ![
        "prepared",
        "replaced",
        "consumed",
        "run_ended",
        "source_left",
        "target_left",
        "installation_ended",
      ].includes(row.status) ||
      typeof row.sourceCardInstanceId !== "string" ||
      !Number.isSafeInteger(row.sourceDefinitionId) ||
      (row.targetDefinitionId !== undefined &&
        !Number.isSafeInteger(row.targetDefinitionId)) ||
      typeof row.serverId !== "string" ||
      !Number.isSafeInteger(row.iceIndex) ||
      row.iceIndex < 0 ||
      !Number.isSafeInteger(row.amount) ||
      row.amount === 0 ||
      Object.keys(row).some(
        (key) =>
          ![
            "status",
            "sourceCardInstanceId",
            "sourceDefinitionId",
            "targetDefinitionId",
            "serverId",
            "iceIndex",
            "amount",
          ].includes(key),
      )
    )
      throw Error("prepared_ice_public_result_invalid");
  }
  return result as PublicIceMeasurementChange[];
}
