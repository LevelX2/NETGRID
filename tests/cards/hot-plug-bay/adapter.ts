import { vi } from "vitest";

const isHotPlugDefinition = (id: number): boolean => id === 650;

/** Native test-catalog wiring until the shared set registry is generated centrally. No gameplay override. */
vi.mock(
  "../../../packages/cards/src/generated/card-capability-ids",
  async (original) => {
    const actual =
      await original<
        typeof import("../../../packages/cards/src/generated/card-capability-ids")
      >();
    return {
      ...actual,
      CARD_CAPABILITY_IDS: actual.CARD_CAPABILITY_IDS.some(
        (entry) => entry !== null && isHotPlugDefinition(entry[0]),
      )
        ? actual.CARD_CAPABILITY_IDS
        : [
            ...actual.CARD_CAPABILITY_IDS,
            [650, "install_grip_program_before_encounter"],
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
      await import("../../../packages/cards/src/specs/maintenance-window/mw_r15_hot-plug-bay.card-spec");
    const { cardSpec: rigDoctor } =
      await import("../../../packages/cards/src/experimental/basic-native-batch/rig-doctor.card-spec");
    return {
      ...actual,
      GENERATED_SET_SPECS: actual.GENERATED_SET_SPECS.some(
        (set) => set.setId === "maintenance-window",
      )
        ? actual.GENERATED_SET_SPECS
        : [
            ...actual.GENERATED_SET_SPECS,
            {
              schemaVersion: "set-spec-v1",
              setId: "maintenance-window",
              name: "Wartungsfenster",
              code: "MW",
              sortOrder: 7,
              publication: { status: "active" },
            },
          ],
      GENERATED_CARD_SPECS: actual.GENERATED_CARD_SPECS.some((spec) =>
        isHotPlugDefinition(spec.identity.cardDefinitionId),
      )
        ? actual.GENERATED_CARD_SPECS
        : [
            ...actual.GENERATED_CARD_SPECS,
            cardSpec,
            ...(actual.GENERATED_CARD_SPECS.some(
              (spec) => Number(spec.identity.cardDefinitionId) === 647,
            )
              ? []
              : [rigDoctor]),
          ],
      GENERATED_CARD_SPEC_SOURCE_REFS:
        actual.GENERATED_CARD_SPEC_SOURCE_REFS.some((ref) =>
          isHotPlugDefinition(ref.cardDefinitionId),
        )
          ? actual.GENERATED_CARD_SPEC_SOURCE_REFS
          : [
              ...actual.GENERATED_CARD_SPEC_SOURCE_REFS,
              ...(!actual.GENERATED_CARD_SPEC_SOURCE_REFS.some(
                (ref) => Number(ref.cardDefinitionId) === 647,
              )
                ? [
                    {
                      cardDefinitionId: 647,
                      sourcePath:
                        "packages/cards/src/experimental/basic-native-batch/rig-doctor.card-spec.ts",
                    },
                  ]
                : []),
              {
                cardDefinitionId: 650,
                sourcePath:
                  "packages/cards/src/specs/maintenance-window/mw_r15_hot-plug-bay.card-spec.ts",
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
  for (const id of [650, 647])
    if (!scenario.coversCards.includes(id)) scenario.coversCards.push(id);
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
