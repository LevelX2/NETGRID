import {
  isRemoteServerId,
  type ServerId,
  type SubroutineDefinition,
} from "@netgrid/shared";

type Fort = Exclude<ServerId, "new_remote">;
type DeflectorTarget = NonNullable<SubroutineDefinition["deflectorTarget"]>;

export function classicDeflectorCanTarget(
  target: DeflectorTarget,
  serverId: Fort,
): boolean {
  if (target === "archives") return serverId === "archives";
  return target === "any_data_fort" || isRemoteServerId(serverId);
}

export function classicDeflectorEntryIndex<T>(
  ice: readonly T[],
  rezzed: (card: T) => boolean,
): number | undefined {
  for (let index = ice.length - 1; index >= 0; index--) {
    if (rezzed(ice[index]!)) return index;
  }
  return undefined;
}

export function classicDeflectorCreditCost(
  subroutine: Pick<SubroutineDefinition, "deflectorCost">,
): number {
  return Math.max(0, Math.floor(subroutine.deflectorCost ?? 0));
}
