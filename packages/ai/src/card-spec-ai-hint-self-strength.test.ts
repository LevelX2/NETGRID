import { listPlanningCardsWithFacts } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";
import { deriveCardSpecAiHint } from "./card-spec-ai-hint-compiler";

function entryFor(id: number) {
  const entry = listPlanningCardsWithFacts().find(
    (entry) => entry.facts.id === id,
  );
  if (!entry) throw new Error(`missing_pilot_planning_entry:${id}`);
  return entry;
}

describe("self-only ICE strength is not external board support", () => {
  it("derives the ordinary decoder costs from the Lattice capabilities", () => {
    const entry = entryFor(629);
    const hint = deriveCardSpecAiHint(entry);
    expect(entry.facts.strength).toBe(1);
    expect(hint.breakerProfile).toMatchObject({
      coverage: ["code_gate"],
      baseStrength: 1,
      breakCost: 1,
      maxSubroutinesPerBreak: 1,
      pumpCost: 2,
      pumpStrengthAmount: 3,
    });
    expect(hint.roles).toContain("breaker_decoder");
    expect(hint.planRoles).toContain("build_rig");
  });

  it("keeps Boreas' conditional self bonus separate from printed strength and support", () => {
    const entry = entryFor(622);
    expect(entry.facts.strength).toBe(1);
    expect(entry.planning.engine.modifiers).toContainEqual(
      expect.objectContaining({
        kind: "ice_strength",
        amount: 3,
        appliesTo: expect.objectContaining({
          sourceCardOnly: true,
          position: "outermost",
        }),
      }),
    );
    const hint = deriveCardSpecAiHint(entry);
    expect(hint.roles).toContain("ice");
    expect(hint.effects).toContainEqual(
      expect.objectContaining({ kind: "etr" }),
    );
    expect(hint.functionSignals).toContain("ice.strength_modifier");
    for (const role of ["economy_asset", "remote_support", "ice_modifier"])
      expect(hint.roles).not.toContain(role);
    expect(hint.functionSignals).not.toContain("ice.corp_strength_support");
    expect(hint.effects).not.toContainEqual(
      expect.objectContaining({
        kind: "remote_protection",
        resource: "strength",
      }),
    );
  });

  it.each(["outermost", "innermost", "only", undefined] as const)(
    "does not invent external target profiles for a self-only modifier at %s",
    (position) => {
      const source = entryFor(622);
      const modifier = source.planning.engine.modifiers![0]!;
      if (modifier.kind !== "ice_strength")
        throw new Error("missing_self_strength_modifier");
      const appliesTo = { ...modifier.appliesTo, subtype: "wall" };
      if (position === undefined) delete appliesTo.position;
      else appliesTo.position = position;
      const hint = deriveCardSpecAiHint({
        ...source,
        facts: { ...source.facts, title: "Unrelated security process" },
        planning: {
          ...source.planning,
          planningAnnotations: {
            schemaVersion: "card-planning-annotations-v1",
            card: [],
          },
          engine: {
            ...source.planning.engine,
            modifiers: [{ ...modifier, appliesTo }],
          },
        },
      });
      expect(hint.roles).toContain("ice");
      expect(hint.roles).not.toContain("remote_support");
      expect(hint.targetProfiles ?? []).not.toContainEqual(
        expect.objectContaining({
          purpose: "rez_support_visible_installed_ice",
        }),
      );
      expect(hint.functionSignals).not.toContain("ice.corp_strength_support");
    },
  );

  it("carries independent installed position, subtype and fort scope to the support owner", () => {
    const source = entryFor(1235);
    const modifier = source.planning.engine.modifiers![0]!;
    if (modifier.kind !== "ice_strength")
      throw Error("missing_strength_modifier");
    for (const position of ["innermost", "outermost", "only"] as const)
      for (const sameServerAsSource of [true, false]) {
        const hint = deriveCardSpecAiHint({
          ...source,
          planning: {
            ...source.planning,
            engine: {
              ...source.planning.engine,
              modifiers: [
                {
                  ...modifier,
                  amount: 3,
                  appliesTo: {
                    ...modifier.appliesTo,
                    position,
                    sameServerAsSource,
                    subtype: "wall",
                  },
                },
              ],
            },
          },
        });
        expect(hint.targetProfiles).toContainEqual(
          expect.objectContaining({
            purpose: "rez_support_visible_installed_ice",
            installedIcePosition: position,
            requiredSubtypes: ["wall"],
            serverScope: sameServerAsSource
              ? "source_fort"
              : "any_visible_server",
          }),
        );
      }
  });

  it.each([403, 529, 562])(
    "retains external ICE strength with the correct source role for %i",
    (id) => {
      const entry = entryFor(id);
      expect(
        entry.planning.engine.modifiers?.some(
          (modifier) =>
            modifier.kind === "ice_strength" &&
            modifier.appliesTo.sourceCardOnly !== true,
        ),
      ).toBe(true);
      const hint = deriveCardSpecAiHint(entry);
      expect(hint.roles.includes("remote_support")).toBe(
        entry.facts.type !== "agenda",
      );
      expect(hint.roles).toContain("ice_modifier");
      expect(hint.functionSignals).toContain("ice.corp_strength_support");
      expect(hint.effects).toContainEqual(
        expect.objectContaining({
          kind: "remote_protection",
          resource: "strength",
        }),
      );
    },
  );
});
