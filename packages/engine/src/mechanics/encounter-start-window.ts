import type { GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";

/** Trigger eligibility is captured from operational sources when entry occurs. */
export function captureEncounterStartSources(state: GameState) {
  const run = state.run;
  if (!run || run.phase !== "encounter_ice")
    throw Error("encounter_start_capture_outside_encounter");
  const position = run.position;
  const server =
    position.kind === "ice"
      ? state.corp.servers.find(
          (s) =>
            s.id === position.serverId &&
            s.ice[position.iceIndex] === run.encounteredIceId,
        )
      : undefined;
  const sources = (server?.root ?? [])
    .flatMap((id) => {
      const c = state.cardInstances[id];
      return c?.rezzed === true &&
        c.controller === "corp" &&
        !c.maintenance &&
        cardImplementationForDefinitionId(c.definitionId)?.abilities?.some(
          (a) =>
            a.kind === "activated" &&
            a.timing === "corp_encounter" &&
            a.condition?.kind === "current_encounter_start_for_source",
        )
        ? [
            {
              sourceCardInstanceId: id,
              sourceDefinitionId: c.definitionId,
              serverId: server!.id,
              targetIceId: run.encounteredIceId!,
            },
          ]
        : [];
    })
    .sort((a, b) =>
      a.sourceCardInstanceId.localeCompare(b.sourceCardInstanceId),
    );
  if (sources.length) run.encounterStartSources = sources;
  else delete run.encounterStartSources;
}
