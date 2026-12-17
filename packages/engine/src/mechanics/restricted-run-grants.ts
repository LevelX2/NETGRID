import {
  isRemoteServerId,
  type GameState,
  type RunnerRestrictedRunGrant,
  type ServerId,
} from "@netgrid/shared";
import { ensureRunnerTurnFlags } from "../game/state/turn-flags-counters";

export function restrictedRunGrantAllows(
  grant: RunnerRestrictedRunGrant,
  serverId: Exclude<ServerId, "new_remote">,
) {
  switch (grant.target.kind) {
    case "any_fort":
      return true;
    case "subsidiary_fort":
      return isRemoteServerId(serverId);
    case "servers":
      return grant.target.serverIds.includes(serverId);
  }
}

export function currentRestrictedRunGrants(
  state: GameState,
): readonly RunnerRestrictedRunGrant[] {
  return (state.runnerTurnFlags?.restrictedRunGrants ?? []).filter(
    ({ turnSerial }) => turnSerial === (state.turnSerial ?? 0),
  );
}

export function bankRestrictedRunGrant(
  state: GameState,
  grant: Omit<RunnerRestrictedRunGrant, "turnSerial">,
): void {
  const grants = [...currentRestrictedRunGrants(state)];
  if (grants.some((g) => g.sourceCardId === grant.sourceCardId))
    throw Error("restricted_run_grant_already_banked");
  grants.push({ ...grant, turnSerial: state.turnSerial ?? 0 });
  ensureRunnerTurnFlags(state).restrictedRunGrants = grants;
}

export function consumeRestrictedRunGrant(
  state: GameState,
  matches: (grant: RunnerRestrictedRunGrant) => boolean,
): RunnerRestrictedRunGrant | undefined {
  const flags = state.runnerTurnFlags;
  const grants = flags?.restrictedRunGrants;
  const index =
    grants?.findIndex(
      (grant) => grant.turnSerial === (state.turnSerial ?? 0) && matches(grant),
    ) ?? -1;
  if (!grants || index < 0) return undefined;
  const grant = grants.splice(index, 1)[0]!;
  if (!grants.length) delete flags!.restrictedRunGrants;
  return grant;
}
