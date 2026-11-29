import type { GameState } from "@netgrid/shared";

// Game-state consumers and activated costs share the same neutral rule owner.
export {
  isInstalledCorpRoot,
  isInstalledCorpIce,
  isInstalledRunnerCard,
  isInstalledMaintenanceSource,
  canPayMaintenanceEntryCost,
  payMaintenanceEntryCost,
  cleanupUninstalledMaintenance,
} from "../../mechanics/maintenance-state";
export { currentAccessIdentity } from "../../mechanics/access-identity";

export function cleanupCurrentAccessProtection(state: GameState): void {
  if (!state.run) return;
  delete state.run.accessProtectionDecisions;
  delete state.run.accessTrashContributions;
}
