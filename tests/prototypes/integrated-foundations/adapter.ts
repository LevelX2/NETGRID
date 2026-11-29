import { vi } from "vitest";

/** One isolated catalog for the eight independently reviewed prototypes.
 * No fake PublicView, action, payment, validator, hint or capture implementation.
 */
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
        ...[629, 630, 631].flatMap((id) => [
          [id, "icebreaker_abilities_break_subroutine"],
          [id, "icebreaker_abilities_increase_strength"],
        ]),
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
    const modules = await Promise.all([
      import("../../../packages/cards/src/experimental/neutral-operations/bridge-funding.card-spec"),
      import("../../../packages/cards/src/experimental/neutral-operations/supply-requisition.card-spec"),
      import("../../../packages/cards/src/experimental/basic-breakers/maintenance_window_basic_lattice.card-spec"),
      import("../../../packages/cards/src/experimental/basic-breakers/maintenance_window_basic_wedge.card-spec"),
      import("../../../packages/cards/src/experimental/basic-breakers/maintenance_window_basic_fencer.card-spec"),
      import("../../../packages/cards/src/experimental/runner-economy-draw/project-settlement.card-spec"),
      import("../../../packages/cards/src/experimental/runner-economy-draw/data-delivery.card-spec"),
      import("../../../packages/cards/src/experimental/runner-economy-draw/night-desk.card-spec"),
    ]);
    const paths = [
      "neutral-operations/bridge-funding",
      "neutral-operations/supply-requisition",
      "basic-breakers/maintenance_window_basic_lattice",
      "basic-breakers/maintenance_window_basic_wedge",
      "basic-breakers/maintenance_window_basic_fencer",
      "runner-economy-draw/project-settlement",
      "runner-economy-draw/data-delivery",
      "runner-economy-draw/night-desk",
    ];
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
        ...modules.map(({ cardSpec }, index) => ({
          cardDefinitionId: cardSpec.identity.cardDefinitionId,
          sourcePath: `packages/cards/src/experimental/${paths[index]}.card-spec.ts`,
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
  const pack = structuredClone(actual.cardSupportAiSupportedData);
  const scenario = pack.scenarios.find(
    (entry) => entry.id === "active_card_support_ai_supported",
  );
  if (!scenario) throw Error("prototype_support_scenario_missing");
  scenario.coversCards.push(627, 628, 629, 630, 631, 632, 633, 634);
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
