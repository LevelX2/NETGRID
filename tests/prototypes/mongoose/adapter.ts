import { vi } from "vitest";

/** Four existing test-only hooks; all mechanics, projections and hints stay native. */
vi.mock(
  "../../../packages/cards/src/generated/card-capability-ids",
  async (original) => {
    const actual =
      await original<
        typeof import("../../../packages/cards/src/generated/card-capability-ids")
      >();
    return {
      ...actual,
      CARD_CAPABILITY_IDS: [
        ...actual.CARD_CAPABILITY_IDS,
        [645, "subroutine_trash_program_unless_runner_pays"],
      ],
    };
  },
);
vi.mock(
  "../../../packages/cards/src/generated/card-spec-import-index",
  async (original) => {
    const actual =
      await original<
        typeof import("../../../packages/cards/src/generated/card-spec-import-index")
      >();
    const { cardSpec } =
      await import("../../../packages/cards/src/experimental/mongoose/mongoose.card-spec");
    return {
      ...actual,
      GENERATED_CARD_SPECS: [
        ...actual.GENERATED_CARD_SPECS,
        {
          ...cardSpec,
          publication: {
            schemaVersion: "card-publication-v1",
            status: "active",
          },
        },
      ],
      GENERATED_CARD_SPEC_SOURCE_REFS: [
        ...actual.GENERATED_CARD_SPEC_SOURCE_REFS,
        {
          cardDefinitionId: 645,
          sourcePath:
            "packages/cards/src/experimental/mongoose/mongoose.card-spec.ts",
        },
      ],
    };
  },
);
vi.mock("../../../packages/runtime-data/src/card-support", async (original) => {
  const actual =
    await original<
      typeof import("../../../packages/runtime-data/src/card-support")
    >();
  const pack = structuredClone(actual.cardSupportAiSupportedData);
  const scenario = pack.scenarios.find(
    (entry) => entry.id === "active_card_support_ai_supported",
  );
  if (!scenario) throw Error("prototype_support_scenario_missing");
  scenario.coversCards.push(645);
  return { ...actual, cardSupportAiSupportedData: pack };
});
vi.mock("../../../packages/runtime-data/src/card-spec-ai-hints", async () => {
  const { buildCardSpecAiHintArtifact } =
    await import("../../../scripts/lib/card-spec-ai-hint-artifact-builder");
  const { cardSupportAiSupportedData } =
    await import("../../../packages/runtime-data/src/card-support");
  return {
    cardSpecAiHintsGeneratedData: buildCardSpecAiHintArtifact({
      scenarioPack: cardSupportAiSupportedData,
    }),
  };
});
