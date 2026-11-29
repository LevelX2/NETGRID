import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import type { CardInstanceId, GameState } from "@netgrid/shared";

/** Installation and public operational state are distinct from rez and tap. */
export function isInstalledCorpRoot(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const zone = state.cardInstances[id]?.zone;
  return (
    zone?.side === "corp" &&
    zone.zone === "serverRoot" &&
    state.corp.servers.some(
      (server) => server.id === zone.serverId && server.root.includes(id),
    )
  );
}

/** Hosted Runner programs remain rig installations; ownership and zones must agree. */
export function isInstalledRunnerCard(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const source = state.cardInstances[id];
  return (
    source?.zone.side === "runner" &&
    source.zone.zone === "rig" &&
    [
      ...state.runner.rig.programs,
      ...state.runner.rig.hardware,
      ...state.runner.rig.resources,
    ].includes(id)
  );
}

export function isInstalledMaintenanceSource(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const source = state.cardInstances[id];
  return (
    !!source &&
    source.owner === source.controller &&
    ((source.controller === "corp" &&
      (isInstalledCorpRoot(state, id) || isInstalledCorpIce(state, id))) ||
      (source.controller === "runner" && isInstalledRunnerCard(state, id)))
  );
}

/** ICE movement preserves its installation; both the zone and board must agree. */
export function isInstalledCorpIce(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const zone = state.cardInstances[id]?.zone;
  return (
    zone?.side === "corp" &&
    zone.zone === "serverIce" &&
    state.corp.servers.some(
      (server) => server.id === zone.serverId && server.ice.includes(id),
    )
  );
}

/** Only the current operational installation can pay this state cost. */
export function canPayMaintenanceEntryCost(
  state: GameState,
  id: CardInstanceId,
): boolean {
  const source = state.cardInstances[id];
  return (
    !!source &&
    !!cardImplementationForDefinitionId(source.definitionId)?.maintenance &&
    source.rezzed === true &&
    source.maintenance !== true &&
    isInstalledMaintenanceSource(state, id)
  );
}

export function payMaintenanceEntryCost(
  state: GameState,
  id: CardInstanceId,
): void {
  if (!canPayMaintenanceEntryCost(state, id))
    throw new Error("maintenance_cost_source_unavailable");
  state.cardInstances[id]!.maintenance = true;
}

/** Central post-transition leave-install cleanup; installed relocation preserves it. */
export function cleanupUninstalledMaintenance(state: GameState): void {
  for (const [id, instance] of Object.entries(state.cardInstances)) {
    if (instance.maintenance && !isInstalledMaintenanceSource(state, id))
      delete instance.maintenance;
  }
}
