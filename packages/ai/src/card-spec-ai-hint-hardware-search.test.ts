import { expect, it } from "vitest";
import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";
import { AI_HINTS_BY_CARD } from "./ai-hints";
import { runnerSearchToGripProfiles } from "./runner-canonical-hint-semantics";
import { validateAiHintActionCapabilitySemantics } from "./hint-ontology";

it("carries hardware and independent search parameters from CardSpec through generated hints", () => {
  const entry = listPlanningCardsWithFacts().find((c) => c.facts.id === 1247)!;
  const compiled = deriveCardSpecAiHint(entry);
  const generated = AI_HINTS_BY_CARD.get(1247)!;
  expect(generated.actionCapabilitySemantics).toEqual(
    compiled.actionCapabilitySemantics,
  );
  expect(runnerSearchToGripProfiles(generated.effects)).toEqual([
    {
      filter: "hardware",
      optional: true,
      revealToCorp: true,
      shuffleAfterwards: true,
      installFoundCard: true,
      distinctTitleLimit: 2,
    },
  ]);
  const ability = entry.planning.engine.abilities![0]!;
  for (const optional of [false, true])
    for (const revealToCorp of [false, true])
      for (const installFoundCard of [false, true]) {
        const changed = deriveCardSpecAiHint({
          ...entry,
          planning: {
            ...entry.planning,
            engine: {
              ...entry.planning.engine,
              abilities: [
                {
                  ...ability,
                  effects: [
                    {
                      kind: "search_stack_to_grip",
                      filter: "hardware",
                      revealToCorp,
                      shuffleAfterwards: true,
                      visibility: "hidden_info_barrier",
                      ...(optional ? { optional: true } : {}),
                      ...(installFoundCard ? { installFoundCard: true } : {}),
                    },
                  ],
                },
              ],
            },
          },
        });
        expect(runnerSearchToGripProfiles(changed.effects)).toEqual([
          {
            filter: "hardware",
            optional,
            revealToCorp,
            shuffleAfterwards: true,
            installFoundCard,
          },
        ]);
        expect(
          validateAiHintActionCapabilitySemantics(
            changed.actionCapabilitySemantics,
          ).valid,
        ).toBe(true);
      }
  const invalid = structuredClone(generated.actionCapabilitySemantics!);
  delete (
    invalid[0]!.effects![0]!.searchToGrip as { installFoundCard?: boolean }
  ).installFoundCard;
  expect(validateAiHintActionCapabilitySemantics(invalid).valid).toBe(false);
});
