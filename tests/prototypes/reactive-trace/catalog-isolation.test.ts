/** Deliberately no adapter import: ordinary discovery and support must exclude 644. */
import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  type CardSpec,
} from "../../../packages/cards/src/index";
import {
  GENERATED_CARD_SPECS,
  GENERATED_CARD_SPEC_SOURCE_REFS,
} from "../../../packages/cards/src/generated/card-spec-import-index";
import { CARD_CAPABILITY_IDS } from "../../../packages/cards/src/generated/card-capability-ids";
import { CARD_DEFINITIONS_BY_ID } from "../../../packages/engine/src/card-definitions";
import { cardSupportAiSupportedData } from "../../../packages/runtime-data/src/card-support";
import { cardSpecAiHintsGeneratedData } from "../../../packages/runtime-data/src/card-spec-ai-hints";
import { cardSpec } from "../../../packages/cards/src/experimental/reactive-trace/phantom-transmitter.card-spec";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
it("keeps the exact bound DE/EN text, printed header and rare experimental printing", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity).toEqual({
    cardDefinitionId: 644,
    title: "Phantom Transmitter",
    side: "runner",
    cardType: "hardware",
  });
  expect(cardSpec.engine.characteristics.numeric).toEqual({
    installCost: 3,
    memoryCost: null,
    rezCost: null,
    trashCost: null,
    advancementRequirement: null,
    agendaPoints: null,
  });
  expect(cardSpec.engine.unique).toEqual({
    kind: "unique_by_title",
    controller: "runner",
  });
  expect(cardSpec.text.localizations.de.title).toBe("Phantomsender");
  expect(hash(cardSpec.text.rulesText)).toBe(
    "31d5e6b2ee45059531ac68b7091c8d5a1fa4704569392189cc619e399602aa6a",
  );
  expect(hash(cardSpec.text.localizations.de.rulesText)).toBe(
    "d0cc7f9cef5b5907e2b9a24370df4490a1864fbf481f749b9d2a6aeb1712cdbc",
  );
  expect(cardSpec.rules.references).toContainEqual({
    source: "project_ruling",
    reference:
      "studio:card:mw-r16:392f1e43a6a7ebef5930f91267310f6365bf185424a35c86fe46e7646a553dfd",
  });
  expect(cardSpec.publication.status).toBe("experimental");
  expect(cardSpec.printings[0]).toMatchObject({
    setId: "testset",
    rarity: "rare",
  });
});
it("does not admit 644 to ordinary discovery, Engine, capabilities, hints or support", () => {
  expect(
    GENERATED_CARD_SPECS.some((s) => s.identity.cardDefinitionId === 644),
  ).toBe(false);
  expect(
    GENERATED_CARD_SPEC_SOURCE_REFS.map((s) => s.cardDefinitionId),
  ).not.toContain(644);
  expect(
    CARD_CAPABILITY_IDS.some(
      (capability) => capability !== null && capability[0] === 644,
    ),
  ).toBe(false);
  expect(CARD_DEFINITIONS_BY_ID[644]).toBeUndefined();
  expect(
    cardSupportAiSupportedData.scenarios.some((s) =>
      s.coversCards.includes(644),
    ),
  ).toBe(false);
  expect(cardSpecAiHintsGeneratedData.cardIds).not.toContain(644);
});
it.each([
  "unknown_ability",
  "condition",
  "other_timing",
  "extra_cost",
  "wrong_trash",
  "unknown_cost",
  "extra_effect",
  "unknown_effect",
  "wrong_precedence",
  "wrong_visibility",
])("rejects unsupported variation at the declarative owner: %s", (variant) => {
  const bad = structuredClone(cardSpec) as any,
    ability = bad.engine.abilities[0];
  if (variant === "unknown_ability") ability.future = { kind: "lock_bypass" };
  if (variant === "condition") ability.condition = { kind: "runner_is_tagged" };
  if (variant === "other_timing")
    ability.additionalTimings = [{ timing: "runner_main" }];
  if (variant === "extra_cost")
    ability.costs.push({ kind: "credit", amount: 1 });
  if (variant === "wrong_trash") ability.costs[0].amount = 2;
  if (variant === "unknown_cost") ability.costs[0].future = true;
  if (variant === "extra_effect")
    ability.effects.push({
      kind: "gain_credits",
      recipient: "runner",
      amount: 3,
    });
  if (variant === "unknown_effect") ability.effects[0].future = true;
  if (variant === "wrong_precedence")
    ability.effects[0].priorityOver = "all_restrictions";
  if (variant === "wrong_visibility")
    ability.effects[0].visibility = "hidden_info_barrier";
  expect(() => assertCardSpecContract(bad as CardSpec)).toThrow();
});
