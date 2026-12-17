import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { describe, expect, it } from "vitest";
import { icebreakerAbilitiesForDefinition } from "../../ability-engine/icebreaker-abilities";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { canonicalCapabilityId } from "@netgrid/cards/engine";

describe("icebreaker run semantics audit", () => {
  it("requires a structured Engine encounter ability for every active Icebreaker", () => {
    const activeBreakers = Object.values(CARD_DEFINITIONS_BY_ID).filter(
      (definition) =>
        definition.type === "program" &&
        definition.subtypes?.includes("icebreaker"),
    );
    expect(activeBreakers.length).toBeGreaterThan(0);
    for (const definition of activeBreakers) {
      const abilities = icebreakerAbilitiesForDefinition(definition);
      const breaks = abilities.filter(
        (ability) => ability.type === "break_subroutine",
      );
      // An encounter-bound ICE trash is an alternative to passing by breaking
      // subroutines. It must stay structured; never synthesize a phantom break.
      const encounter = cardImplementationForDefinitionId(
        definition.id,
      )?.runnerUtilityLongtail;
      if (
        breaks.length === 0 &&
        encounter?.kind === "strength_bound_stealth_trash"
      ) {
        expect(encounter.visibility).toBe("public");
        expect(
          canonicalCapabilityId(definition.id, encounter.capabilityKey),
        ).toBeTypeOf("number");
        expect(
          abilities.every((ability) => ability.type !== "break_subroutine"),
        ).toBe(true);
        continue;
      }
      expect(
        breaks.length,
        `${definition.title}: fehlende strukturierte Breakfähigkeit`,
      ).toBeGreaterThan(0);
      for (const ability of breaks) {
        expect(
          ability.cost.credits,
          `${definition.title}: unstrukturierte Breakkosten`,
        ).toBeTypeOf("number");
        expect(
          ability.source,
          `${definition.title}: unbekannte Ability-Quelle`,
        ).toMatch(
          /^(shared_card_definition|card_implementation|card_spec_capability)$/,
        );
      }
    }
  });
});
