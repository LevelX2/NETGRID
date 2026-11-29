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
        [638, "scored_agenda_gain_credits_on_score"],
        [639, "abilities_on_play_gain_credits"],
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
      import("../../../packages/cards/src/experimental/economy-capacity/liquidity-release.card-spec"),
      import("../../../packages/cards/src/experimental/economy-capacity/expansion-financing.card-spec"),
      import("../../../packages/cards/src/experimental/economy-capacity/memory-bank.card-spec"),
      import("../../../packages/cards/src/experimental/economy-capacity/reserve-compartment.card-spec"),
    ]);
    const names = [
      "liquidity-release",
      "expansion-financing",
      "memory-bank",
      "reserve-compartment",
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
        ...modules.map(({ cardSpec }, i) => ({
          cardDefinitionId: cardSpec.identity.cardDefinitionId,
          sourcePath: `packages/cards/src/experimental/economy-capacity/${names[i]}.card-spec.ts`,
        })),
      ],
    };
  },
);
