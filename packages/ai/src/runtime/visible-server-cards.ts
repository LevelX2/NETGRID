import type { VisibleCard } from "@netgrid/shared";

type RootProjection = {
  id: string;
  root: VisibleCard[];
  archivesInstalledRoot?: VisibleCard[];
};
type ServerProjection = RootProjection & { ice: VisibleCard[] };

/** The Archives root is the discard projection, never the installed root. */
export function visibleInstalledRoot(
  server: RootProjection | undefined,
): VisibleCard[] {
  if (!server) return [];
  return server.id === "archives"
    ? (server.archivesInstalledRoot ?? [])
    : server.root;
}

/** All installed positions, including anonymous positions, not discards. */
export function visibleInstalledServerCards(
  server: ServerProjection,
): VisibleCard[] {
  return [...server.ice, ...visibleInstalledRoot(server)];
}

/** General visible-card lookup also includes the visible Archives discards. */
export function allVisibleServerCards(server: ServerProjection): VisibleCard[] {
  return [
    ...server.ice,
    ...server.root,
    ...(server.id === "archives" ? (server.archivesInstalledRoot ?? []) : []),
  ];
}

/** Access may include Archives discards AND installed upgrades, but not ICE. */
export function visibleServerAccessCards(
  server: RootProjection,
): VisibleCard[] {
  return server.id === "archives"
    ? [...server.root, ...visibleInstalledRoot(server)]
    : server.root;
}
