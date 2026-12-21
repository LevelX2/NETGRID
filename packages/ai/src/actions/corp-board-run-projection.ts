import type { CorpBoardRunProjection, VisibleCard } from "@netgrid/shared";

const boardFields: Record<keyof CorpBoardRunProjection, true> = {
  servers: true,
  runnerRig: true,
};
const serverFields: Record<
  keyof CorpBoardRunProjection["servers"][number],
  true
> = { id: true, root: true, ice: true, archivesInstalledRoot: true };

/** One positive projection validator for current state-cost callers. */
export function sanitizeCorpBoardRunProjection(
  value: CorpBoardRunProjection,
  card: (c: VisibleCard) => VisibleCard,
): CorpBoardRunProjection {
  const fail = (): never => {
    throw Error("corp_board_run_projection_invalid");
  };
  if (
    !value ||
    !Array.isArray(value.servers) ||
    !Array.isArray(value.runnerRig) ||
    Object.keys(value).some(
      (k) => !Object.prototype.hasOwnProperty.call(boardFields, k),
    ) ||
    value.servers.some((s) => !s || typeof s !== "object") ||
    new Set(value.servers.map((s) => s.id)).size !== value.servers.length
  )
    return fail();
  const project = (c: VisibleCard) => {
    if (
      !c ||
      !c.known ||
      typeof c.instanceId !== "string" ||
      !c.instanceId ||
      !Number.isSafeInteger(c.definitionId) ||
      Number(c.definitionId) <= 0 ||
      (c.strength !== undefined && !Number.isSafeInteger(c.strength))
    )
      return fail();
    return card(c);
  };
  return {
    runnerRig: value.runnerRig.map(project),
    servers: value.servers.map((s) => {
      if (
        !s ||
        typeof s.id !== "string" ||
        !s.id ||
        !Array.isArray(s.root) ||
        !Array.isArray(s.ice) ||
        (s.archivesInstalledRoot !== undefined &&
          (s.id !== "archives" || !Array.isArray(s.archivesInstalledRoot))) ||
        Object.keys(s).some(
          (k) => !Object.prototype.hasOwnProperty.call(serverFields, k),
        )
      )
        return fail();
      return {
        id: s.id,
        root: s.root.map(project),
        ice: s.ice.map(project),
        ...(s.archivesInstalledRoot !== undefined
          ? { archivesInstalledRoot: s.archivesInstalledRoot.map(project) }
          : {}),
      };
    }),
  };
}
