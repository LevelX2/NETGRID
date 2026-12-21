import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { expect, it } from "vitest";
import { AI_HINTS_BY_CARD } from "./ai-hints";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";

it("describes Electronic Registration as an action targeting the installed program", () => {
  const definition = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === 1201,
  );
  expect(definition).toBeDefined();
  for (const hint of [
    deriveCardSpecAiHint(definition!),
    AI_HINTS_BY_CARD.get(1201),
  ]) {
    expect(hint?.effects).toContainEqual(
      expect.objectContaining({
        kind: "card_recovery",
        scope: "installed_program",
        timing: "action",
        target: "same_installed_program_then_tag",
      }),
    );
  }
});
