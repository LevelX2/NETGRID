import { vi } from "vitest";

const isRestorationDefinition = (id: number): boolean => id === 646;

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
        (entry) => entry !== null && isRestorationDefinition(entry[0]),
      )
        ? actual.CARD_CAPABILITY_IDS
        : [
            ...actual.CARD_CAPABILITY_IDS,
            [646, "scored_agenda_add_counters_on_score_rebuild"],
            [
              646,
              "abilities_activated_corp_main_install_corp_root_from_faceup_archives",
            ],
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
      await import("../../../packages/cards/src/specs/maintenance-window/mw_c04_restoration-blueprint.card-spec");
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
        isRestorationDefinition(spec.identity.cardDefinitionId),
      )
        ? actual.GENERATED_CARD_SPECS
        : [...actual.GENERATED_CARD_SPECS, cardSpec],
      GENERATED_CARD_SPEC_SOURCE_REFS:
        actual.GENERATED_CARD_SPEC_SOURCE_REFS.some((ref) =>
          isRestorationDefinition(ref.cardDefinitionId),
        )
          ? actual.GENERATED_CARD_SPEC_SOURCE_REFS
          : [
              ...actual.GENERATED_CARD_SPEC_SOURCE_REFS,
              {
                cardDefinitionId: 646,
                sourcePath:
                  "packages/cards/src/specs/maintenance-window/mw_c04_restoration-blueprint.card-spec.ts",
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
  if (!scenario.coversCards.includes(646)) scenario.coversCards.push(646);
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
