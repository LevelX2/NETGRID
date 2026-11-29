/** Test-only discovery of real experimental CardSpecs; every projection remains native. */
import { vi } from "vitest";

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
        [627, "abilities_on_play_gain_credits"],
        [628, "abilities_on_play_draw_cards"],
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
    const { cardSpec: funding } =
      await import("../../../packages/cards/src/experimental/neutral-operations/bridge-funding.card-spec");
    const { cardSpec: requisition } =
      await import("../../../packages/cards/src/experimental/neutral-operations/supply-requisition.card-spec");
    return {
      ...actual,
      GENERATED_CARD_SPECS: [
        ...actual.GENERATED_CARD_SPECS,
        ...[funding, requisition].map((spec) => ({
          ...spec,
          publication: {
            schemaVersion: "card-publication-v1",
            status: "active",
          },
        })),
      ],
      GENERATED_CARD_SPEC_SOURCE_REFS: [
        ...actual.GENERATED_CARD_SPEC_SOURCE_REFS,
        {
          cardDefinitionId: 627,
          sourcePath:
            "packages/cards/src/experimental/neutral-operations/bridge-funding.card-spec.ts",
        },
        {
          cardDefinitionId: 628,
          sourcePath:
            "packages/cards/src/experimental/neutral-operations/supply-requisition.card-spec.ts",
        },
      ],
    };
  },
);

// Explicit local AI admission; the ordinary support file and generated artifact stay unchanged.
vi.mock("../../../packages/runtime-data/src/card-support", async (original) => {
  const actual =
    await original<
      typeof import("../../../packages/runtime-data/src/card-support")
    >();
  const pack = structuredClone(actual.cardSupportAiSupportedData);
  const scenario = pack.scenarios.find(
    (entry) => entry.id === "active_card_support_ai_supported",
  );
  if (!scenario) throw new Error("prototype_support_scenario_missing");
  scenario.coversCards.push(627, 628);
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
