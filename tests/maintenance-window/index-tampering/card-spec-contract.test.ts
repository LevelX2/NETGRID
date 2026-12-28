import { expect, it } from "vitest";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_r31_index-tampering.card-spec";
import { listPlanningCardsWithFacts } from "../../../packages/cards/src/planning/index";
import { deriveCardSpecAiHint } from "../../../packages/ai/src/card-spec-ai-hint-compiler";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";

it("discovers the approved Common through normal registries with its exact Studio revision and bilingual text", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(CARD_DEFINITIONS.find((d) => d.id === 685)).toMatchObject({
    title: "In This Order",
    side: "runner",
    type: "event",
  });
  expect(cardSpec.text.localizations.de.title).toBe("In dieser Reihenfolge");
  expect(cardSpec.engine.characteristics.playCost).toEqual({
    kind: "fixed",
    credits: 2,
  });
  expect(cardSpec.engine.characteristics.subtypes).toEqual([]);
  expect(cardSpec.printings).toContainEqual(
    expect.objectContaining({
      printingId: "maintenance_window_mw-r31",
      setId: "maintenance-window",
      collectorNumber: "MW-R31",
      rarity: "common",
    }),
  );
  expect(cardSpec.rules.references[0]!.reference).toBe(
    "studio:card:mw-r31:02629ec19cd6f4325dbd29f18879bb3820f6ad4569e36910608e6500818d6c2a",
  );
  expect(cardSpec.engine.abilities[0]!.effects).toEqual([
    {
      kind: "make_run",
      target: { kind: "central_server", server: "rd" },
      successfulRunRdTopReorderCount: 3,
      visibility: "public",
    },
  ]);
});

it("derives private topdeck information, preserving normal access without claiming extra accesses", () => {
  const entry = listPlanningCardsWithFacts().find((c) => c.facts.id === 685)!;
  const hint = deriveCardSpecAiHint(entry);
  const capability = hint.actionCapabilitySemantics!.find(
    (c) => c.capabilityKey === cardSpec.engine.abilities[0]!.capabilityKey,
  )!;
  expect(capability.effects).toContainEqual({
    kind: "topdeck_info",
    scope: "rnd",
    timing: "successful_run",
    resource: "cards",
    target: "private_reorder_top_rd_before_access",
    amount: 3,
    finite: true,
  });
  expect(
    capability.effects!.some(
      (e) => e.kind === "access_replacement" || e.kind === "multiaccess",
    ),
  ).toBe(false);
  const ability = entry.planning.engine.abilities![0]!;
  const baseRun = { ...ability.effects![0]! };
  if (baseRun.kind !== "make_run") throw Error("Run effect required");
  delete baseRun.successfulRunRdTopReorderCount;
  const baseHint = deriveCardSpecAiHint({
    ...entry,
    planning: {
      ...entry.planning,
      engine: {
        ...entry.planning.engine,
        abilities: [{ ...ability, effects: [baseRun] }],
      },
    },
  });
  expect(baseHint.effects?.some((e) => e.kind === "topdeck_info")).toBe(false);
});
