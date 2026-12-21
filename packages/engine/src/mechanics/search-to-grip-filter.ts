import type {
  CardDefinition,
  CardInstance,
  CardToGripSearchFilter,
} from "@netgrid/shared";

export function searchToGripCardMatches(
  filter: CardToGripSearchFilter,
  definition: CardDefinition,
  instance: CardInstance | undefined,
): boolean {
  if (!instance) throw new Error("Search target instance is missing.");
  if (filter === "any_card") return true;
  if (filter === "program") return definition.type === "program";
  if (filter === "hardware") return definition.type === "hardware";
  if (filter === "resource") return definition.type === "resource";
  if (filter === "cyberpunk_resource")
    return (
      definition.type === "resource" &&
      definition.subtypes.includes("cyberpunk")
    );
  if (filter === "faceup_program")
    return definition.type === "program" && instance.faceup === true;
  if (filter === "non_icebreaker_program")
    return (
      definition.type === "program" &&
      !definition.subtypes.includes("icebreaker")
    );
  throw new Error("Unknown search-to-grip filter.");
}
