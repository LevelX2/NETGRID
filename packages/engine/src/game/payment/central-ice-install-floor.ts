import type { PlayerView, ServerId } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export function corpIceInstallBaseCost(server: { ice: readonly unknown[] }) {
  return Math.max(0, server.ice.length);
}

/** Necessary price for a normal ICE install on the present board.
 * Give even conditional reductions their full value and omit taxes. This
 * can rule out a placement, never certify the price of an unseen card. */
export function minimumCorpIceInstallCredits(
  view: Omit<PlayerView, "publicEvents">,
  serverId: Exclude<ServerId, "new_remote">,
): number | undefined {
  const target = view.servers.find((server) => server.id === serverId);
  if (view.side !== "corp" || !target || !view.opponent.rig) return undefined;
  let floor = corpIceInstallBaseCost(target);
  for (const { source, fort } of [
    ...view.opponent.rig.map((source) => ({ source, fort: undefined })),
    ...view.servers.flatMap((server) => {
      const root =
        server.id === "archives"
          ? (server.archivesInstalledRoot ?? [])
          : server.root;
      return root.map((source) => ({ source, fort: server.id }));
    }),
  ]) {
    if (!source.known || !source.definitionId) return undefined;
    const implementation = cardImplementationForDefinitionId(
      source.definitionId,
    );
    for (const modifier of implementation?.modifiers ?? []) {
      if (
        modifier.kind === "install_cost" &&
        modifier.appliesTo.side === "corp" &&
        modifier.operation === "reduce" &&
        (!modifier.appliesTo.sameServerAsSource || !fort || fort === serverId)
      )
        floor -= modifier.amount;
    }
  }
  return Math.max(0, floor);
}
