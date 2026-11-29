/** Explicit selection of real standalone CardSpecs; normal projections and validators remain untouched. */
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
        [632, "abilities_on_play_gain_credits"],
        [633, "abilities_on_play_draw_cards"],
        [634, "abilities_activated_runner_main_draw_cards"],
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
    const { cardSpec: settlement } =
      await import("../../../packages/cards/src/experimental/runner-economy-draw/project-settlement.card-spec");
    const { cardSpec: delivery } =
      await import("../../../packages/cards/src/experimental/runner-economy-draw/data-delivery.card-spec");
    const { cardSpec: desk } =
      await import("../../../packages/cards/src/experimental/runner-economy-draw/night-desk.card-spec");
    return {
      ...actual,
      GENERATED_CARD_SPECS: [
        ...actual.GENERATED_CARD_SPECS,
        ...[settlement, delivery, desk].map((spec) => ({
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
          cardDefinitionId: 632,
          sourcePath:
            "packages/cards/src/experimental/runner-economy-draw/project-settlement.card-spec.ts",
        },
        {
          cardDefinitionId: 633,
          sourcePath:
            "packages/cards/src/experimental/runner-economy-draw/data-delivery.card-spec.ts",
        },
        {
          cardDefinitionId: 634,
          sourcePath:
            "packages/cards/src/experimental/runner-economy-draw/night-desk.card-spec.ts",
        },
      ],
    };
  },
);

// Local research admission only; all functional facts come from the native compiler.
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
  scenario.coversCards.push(632, 633, 634);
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
