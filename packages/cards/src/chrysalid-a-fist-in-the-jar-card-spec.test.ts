import { expect, it } from "vitest";
import { assertCardSpecContract } from "./card-spec-validation";
import { cardSpec } from "./specs/chrysalid-matrix/chrysalid_matrix_cm-c011_a-fist-in-the-jar.card-spec";

it("certifies the Corp Unique asset, bilingual text, and published printing", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity).toMatchObject({
    cardDefinitionId: 1011,
    cardType: "asset",
    side: "corp",
  });
  expect(cardSpec.engine.unique).toEqual({
    kind: "unique_by_title",
    controller: "corp",
  });
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "chrysalid_matrix_cm-c011",
    rarity: "rare",
  });
  expect(cardSpec.text.rulesText).toContain("successful run on that fort");
  expect(cardSpec.text.localizations.de.rulesText).toContain(
    "erfolgreichen Run auf dieses Fort",
  );
});

it.each(["central zone", "optional", "wrong counter"] as const)(
  "rejects a malformed Jar placement: %s",
  (problem) => {
    const changed = structuredClone(cardSpec) as unknown as {
      engine: {
        accessEffects: {
          sourceZones: string[];
          optional?: boolean;
          effects: { counterType: string }[];
        }[];
      };
    };
    const effect = changed.engine.accessEffects[0]!;
    if (problem === "central zone") effect.sourceZones.push("hq");
    else if (problem === "optional") effect.optional = true;
    else effect.effects[0]!.counterType = "spy";
    expect(() => assertCardSpecContract(changed as unknown as typeof cardSpec)).toThrow(
      /mandatory installed access/,
    );
  },
);
