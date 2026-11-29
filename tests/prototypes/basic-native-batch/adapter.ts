import { vi } from "vitest";
/** The four established Native hooks; no fake offers, views, plans or effects. */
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
        [648, "scored_agenda_optional_draw_on_score"],
        [649, "abilities_on_play_rez_ice_with_credit_reduction"],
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
    const modules = await Promise.all([
      import("../../../packages/cards/src/experimental/basic-native-batch/rig-doctor.card-spec"),
      import("../../../packages/cards/src/experimental/basic-native-batch/generational-project.card-spec"),
      import("../../../packages/cards/src/experimental/basic-native-batch/work-order.card-spec"),
    ]);
    const names = ["rig-doctor", "generational-project", "work-order"];
    return {
      ...actual,
      GENERATED_CARD_SPECS: [
        ...actual.GENERATED_CARD_SPECS,
        ...modules.map(({ cardSpec }) => ({
          ...cardSpec,
          publication: {
            schemaVersion: "card-publication-v1",
            status: "active",
          },
        })),
      ],
      GENERATED_CARD_SPEC_SOURCE_REFS: [
        ...actual.GENERATED_CARD_SPEC_SOURCE_REFS,
        ...modules.map(({ cardSpec }, i) => ({
          cardDefinitionId: cardSpec.identity.cardDefinitionId,
          sourcePath: `packages/cards/src/experimental/basic-native-batch/${names[i]}.card-spec.ts`,
        })),
      ],
    };
  },
);
vi.mock("../../../packages/runtime-data/src/card-support", async (original) => {
  const actual =
    await original<
      typeof import("../../../packages/runtime-data/src/card-support")
    >();
  const pack = structuredClone(actual.cardSupportAiSupportedData),
    scenario = pack.scenarios.find(
      (s) => s.id === "active_card_support_ai_supported",
    );
  if (!scenario) throw Error("NATIVE_SUPPORT_SCENARIO_MISSING");
  scenario.coversCards.push(647, 648, 649);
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
