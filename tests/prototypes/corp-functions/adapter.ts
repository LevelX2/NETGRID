/** Test-only discovery of real standalone CardSpecs; projections and validators remain native. */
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
        [635, "printed_subroutines_end_the_run"],
        [635, "printed_subroutines_end_the_run_a"],
        [636, "printed_subroutines_runner_lose_credits"],
        [636, "printed_subroutines_runner_lose_credits_a"],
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
    const { cardSpec: wall } =
      await import("../../../packages/cards/src/experimental/corp-functions/composite-wall.card-spec");
    const { cardSpec: gate } =
      await import("../../../packages/cards/src/experimental/corp-functions/turnstile.card-spec");
    const { cardSpec: exchange } =
      await import("../../../packages/cards/src/experimental/corp-functions/bandwidth-exchange.card-spec");
    return {
      ...actual,
      GENERATED_CARD_SPECS: [
        ...actual.GENERATED_CARD_SPECS,
        ...[wall, gate, exchange].map((spec) => ({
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
          cardDefinitionId: 635,
          sourcePath:
            "packages/cards/src/experimental/corp-functions/composite-wall.card-spec.ts",
        },
        {
          cardDefinitionId: 636,
          sourcePath:
            "packages/cards/src/experimental/corp-functions/turnstile.card-spec.ts",
        },
        {
          cardDefinitionId: 637,
          sourcePath:
            "packages/cards/src/experimental/corp-functions/bandwidth-exchange.card-spec.ts",
        },
      ],
    };
  },
);

// Local research admission, with functional facts produced by the unchanged native compiler.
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
  scenario.coversCards.push(635, 636, 637);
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
