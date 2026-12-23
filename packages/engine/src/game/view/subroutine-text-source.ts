import type {
  GameState,
  SubroutineDefinition,
  VisibleEffectiveSubroutine,
} from "@netgrid/shared";
import { dynamicSubroutineAttributionFor } from "../../ability-engine/additional-subroutine-modifiers";

/** Projects only public definition/index facts, never internal instance IDs. */
export function subroutineTextSource(
  state: GameState,
  subroutine: SubroutineDefinition,
): VisibleEffectiveSubroutine["textSource"] {
  let origin = subroutine.provenance;
  const visited = new Set<string>();
  while (origin) {
    const key = JSON.stringify(origin);
    if (visited.has(key)) throw new Error("subroutine_text_source_cycle");
    visited.add(key);
    if (origin[0] === "m") {
      origin = origin[1];
      continue;
    }
    if (origin[0] === "c") {
      const record = state.run?.encounterAdditionalSubroutines?.[origin[3]];
      if (!record?.copiedSubroutine?.provenance)
        throw new Error("subroutine_text_source_copy_missing");
      origin = record.copiedSubroutine.provenance;
      continue;
    }
    if (origin[0] === "p")
      return { definitionId: origin[1], printedIndex: origin[2] };
    // Counter repetitions keep their original printed position.
    if (
      origin[0] === "a" &&
      origin[4] !== undefined &&
      !dynamicSubroutineAttributionFor(subroutine)
    )
      return { definitionId: origin[1], printedIndex: origin[3] };
    return undefined;
  }
  return undefined;
}
