/** Explicit isolated catalog activation; normal projection and validation stay real. */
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
        ...[629, 630, 631].flatMap((id) => [
          [id, "icebreaker_abilities_break_subroutine"],
          [id, "icebreaker_abilities_increase_strength"],
        ]),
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
    const specs = await Promise.all([
      import("../../../packages/cards/src/experimental/basic-breakers/maintenance_window_basic_lattice.card-spec"),
      import("../../../packages/cards/src/experimental/basic-breakers/maintenance_window_basic_wedge.card-spec"),
      import("../../../packages/cards/src/experimental/basic-breakers/maintenance_window_basic_fencer.card-spec"),
    ]);
    const paths = ["lattice", "wedge", "fencer"];
    return {
      ...actual,
      GENERATED_CARD_SPECS: [
        ...actual.GENERATED_CARD_SPECS,
        ...specs.map(({ cardSpec }) => ({
          ...cardSpec,
          publication: {
            schemaVersion: "card-publication-v1",
            status: "active",
          },
        })),
      ],
      GENERATED_CARD_SPEC_SOURCE_REFS: [
        ...actual.GENERATED_CARD_SPEC_SOURCE_REFS,
        ...specs.map(({ cardSpec }, i) => ({
          cardDefinitionId: cardSpec.identity.cardDefinitionId,
          sourcePath: `packages/cards/src/experimental/basic-breakers/maintenance_window_basic_${paths[i]}.card-spec.ts`,
        })),
      ],
    };
  },
);
