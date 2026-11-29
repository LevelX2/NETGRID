import { expect, it } from "vitest";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import { AI_HINTS_BY_CARD } from "../../../packages/ai/src/ai-hints";
import { GENERATED_CARD_SPECS } from "../../../packages/cards/src/generated/card-spec-import-index";
it("keeps the measured normal 618-card Engine catalog and ordinary hints free of all three experimental IDs", () => {
  expect(CARD_DEFINITIONS).toHaveLength(618);
  for (const id of [647, 648, 649]) {
    expect(CARD_DEFINITIONS.some((card) => card.id === id)).toBe(false);
    expect(
      GENERATED_CARD_SPECS.some(
        (spec) => spec.identity.cardDefinitionId === id,
      ),
    ).toBe(false);
    expect(AI_HINTS_BY_CARD.has(id)).toBe(false);
  }
});
