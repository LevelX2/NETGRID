import {
  isRemoteServerId,
  type PlayerView,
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

/** Conditional pre-run destinations from public information. Entry is at the
 * outermost ICE already rezzed, so unrezzed outer cards are skipped. */
export function visibleClassicDeflectorOptions(
  view: Omit<PlayerView, "publicEvents">,
  subroutine: Pick<
    SubroutineDefinition,
    "type" | "deflectorTarget" | "deflectorCost"
  >,
) {
  const target = subroutine.deflectorTarget;
  if (view.side !== "runner" || subroutine.type !== "deflect_run" || !target)
    return undefined;
  const costCredits = classicDeflectorCreditCost(subroutine);
  const spendable =
    view.opponent.credits - (view.opponent.installRezOnlyCredits ?? 0);
  if (costCredits > spendable) return undefined;
  const destinations = view.servers
    .filter(({ id, statuses }) =>
      classicDeflectorCanTarget(target, id) && !statuses?.some((status) =>
        status.kind === "run_prohibited" &&
        status.reason === "different_fort_has_persistent_run_lock",
      ),
    )
    .map(({ id, ice }) => ({
      serverId: id,
      entryIndex:
        classicDeflectorEntryIndex(ice, (card) => card.rezzed === true) ?? -1,
    }));
  return destinations.length ? { costCredits, destinations } : undefined;
}
