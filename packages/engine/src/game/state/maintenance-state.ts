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

/** Only the current operational installation can pay this state cost. */
export function payMaintenanceEntryCost(
  state: GameState,
  id: CardInstanceId,
): void {
  const source = state.cardInstances[id];
  if (
    !source ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    !source.rezzed ||
    source.maintenance ||
    !isInstalledCorpRoot(state, id)
  )
    throw new Error("maintenance_cost_source_unavailable");
  source.maintenance = true;
}

/** Central post-transition leave-install cleanup; installed relocation preserves it. */
export function cleanupUninstalledMaintenance(state: GameState): void {
  for (const [id, instance] of Object.entries(state.cardInstances)) {
    if (instance.maintenance && !isInstalledCorpRoot(state, id))
      delete instance.maintenance;
  }
}

export { currentAccessIdentity } from "../../mechanics/access-identity";

export function cleanupCurrentAccessProtection(state: GameState): void {
  if (!state.run) return;
  delete state.run.accessProtectionDecisions;
  delete state.run.accessTrashContributions;
}
