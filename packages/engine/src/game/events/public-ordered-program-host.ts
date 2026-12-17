import type { GameState, ResolvedGameEffect } from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";

export function orderedProgramDepartureEffects(
  previous: GameState,
  next: GameState,
): ResolvedGameEffect[] {
  return previous.runner.rig.hardware.flatMap((id) => {
    const stack = previous.cardInstances[id]?.orderedHostedProgramIds;
    if (!stack || next.runner.rig.hardware.includes(id)) return [];
    const source = definitionFor(previous, id);
    return stack
      .filter((child) => next.runner.heap.includes(child))
      .map((child) => {
        const program = definitionFor(previous, child);
        return {
          effectId: `ordered-program-host-departure:${id}:${child}`,
          kind: "ordered_runner_program_host",
          reason: "ordered_program_trashed_with_host",
          visibility: "public",
          side: "runner",
          sourceDefinitionId: source.id,
          sourceTitle: source.title,
          cardDefinitionId: program.id,
          cardTitle: program.title,
        };
      });
  });
}
