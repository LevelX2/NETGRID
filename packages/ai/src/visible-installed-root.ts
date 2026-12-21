import type { VisibleCard } from "@netgrid/shared";

export type RootProjection = {
  id: string;
  root: VisibleCard[];
  archivesInstalledRoot?: VisibleCard[];
};

/** The Archives root is the discard projection, never the installed root. */
export function visibleInstalledRoot(
  server: RootProjection | undefined,
): VisibleCard[] {
  if (!server) return [];
  return server.id === "archives"
    ? (server.archivesInstalledRoot ?? [])
    : server.root;
}
