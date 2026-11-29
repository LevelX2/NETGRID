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
        [642, "subroutine_end_run_unless_runner_pays"],
        [643, "abilities_on_play_remove_tags"],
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
      import("../../../packages/cards/src/experimental/paystop-tag/sibyl.card-spec"),
      import("../../../packages/cards/src/experimental/paystop-tag/cover-your-tracks.card-spec"),
    ]);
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
          sourcePath: `packages/cards/src/experimental/paystop-tag/${index === 0 ? "sibyl" : "cover-your-tracks"}.card-spec.ts`,
        })),
      ],
    };
  },
);
