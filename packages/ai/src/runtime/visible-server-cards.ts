import type { VisibleCard } from "@netgrid/shared";
import {
  visibleInstalledRoot,
  type RootProjection,
} from "../visible-installed-root";

export { visibleInstalledRoot };
type ServerProjection = RootProjection & { ice: VisibleCard[] };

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
