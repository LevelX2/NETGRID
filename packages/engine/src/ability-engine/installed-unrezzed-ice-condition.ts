import type { GameState } from "@netgrid/shared";

export function controllerHasInstalledUnrezzedIce(
  state: GameState,
  controller: "corp" | "runner",
): boolean {
  if (controller !== "corp")
    throw new Error(
      "Installed ICE credit condition requires a Corp controller.",
    );
  return state.corp.servers.some((server) =>
    server.ice.some((id) => {
      const card = state.cardInstances[id];
      if (!card) throw new Error("Installed ICE instance is missing.");
      return card.controller === "corp" && !card.rezzed;
    }),
  );
}
