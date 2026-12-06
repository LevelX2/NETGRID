import { normalCardImplementations } from "./normal-card-implementations.ts";
import type { SetProjectCatalogEntry } from "./set-project.ts";
import { ensure } from "./validation.ts";

/** All canonical Studio sets, independent of the selected work order. */
export function studioCardPool(
  repository: string,
  sets: readonly SetProjectCatalogEntry[],
) {
  const normal = normalCardImplementations(
    repository,
    sets.flatMap((set) => [...set.artifacts]),
    { kind: "all_studio_sets" },
  );
  for (const record of normal.records) {
    const owners = sets.filter((set) =>
      set.artifacts.some(
        (artifact) =>
          artifact.id === record.artifactRevisionId &&
          artifact.hash === record.artifactHash &&
          artifact.artifactId === record.cardId,
      ),
    );
    ensure(
      owners.length === 1,
      "CARD_POOL_SET_BINDING_INVALID",
      `Kartenpool: ${record.cardId} besitzt keine eindeutige kanonische Setbindung.`,
      409,
    );
    const owner = owners[0]!;
    const revision = owner.artifacts.find(
      (artifact) => artifact.id === record.artifactRevisionId,
    )!;
    const skeleton = owner.artifacts.find(
      (artifact) => artifact.content.kind === "set_skeleton",
    )?.content;
    const content = revision.content;
    const slot =
      skeleton?.kind === "set_skeleton" && content.kind === "card"
        ? skeleton.slots.find((slot) => slot.id === content.slotId)
        : undefined;
    ensure(
      slot?.state === "active",
      "CARD_POOL_SET_BINDING_INVALID",
      `Kartenpool: ${record.cardId} gehört nicht zu einem aktiven Kartenplatz in ${owner.project.id}.`,
      409,
    );
  }
  return {
    schemaVersion: "netgrid.set-design-normal-implementations.v2" as const,
    records: normal.records,
    sets,
  };
}
