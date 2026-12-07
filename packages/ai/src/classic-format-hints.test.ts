import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";

describe("format-bound Unique hint facts", () => {
  it.each([152, 157])(
    "keeps implementation requirements separate from unconditional roles for %s",
    (id) => {
      const entry = listPlanningCardsWithFacts().find(
        (card) => card.facts.id === id,
      )!;
      const { unique, ...withoutUnique } = entry.planning.engine;
      expect(unique?.onlyInFormats).toEqual(["revised_constructed"]);
      const conditional = deriveCardSpecAiHint(entry);
      const ordinary = deriveCardSpecAiHint({
        ...entry,
        planning: { ...entry.planning, engine: withoutUnique },
      });
      expect(conditional.requiredMechanics).toContain("unique");
      expect(conditional.roles).toEqual(ordinary.roles);
      expect(conditional.roles).not.toContain("unique");
      const printed = deriveCardSpecAiHint({
        ...entry,
        planning: {
          ...entry.planning,
          engine: {
            ...withoutUnique,
            unique: { kind: "unique_by_title", controller: "runner" },
          },
        },
      });
      expect(printed.roles).toContain("unique");
    },
  );
});
