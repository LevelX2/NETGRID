/** Explicit Vitest-only catalog binding; no product registry or support file changes. */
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
    const { NEUTRAL_OPERATION_SPECS, NEUTRAL_OPERATION_SET } =
      await import("../../../packages/cards/src/test-fixtures/maintenance-window-neutral-operations");
    return {
      ...actual,
      GENERATED_CARD_SPECS: [
        ...actual.GENERATED_CARD_SPECS,
        ...NEUTRAL_OPERATION_SPECS.map((spec) => ({
          ...spec,
          publication: {
            schemaVersion: "card-publication-v1",
            status: "active",
          },
        })),
      ],
      GENERATED_SET_SPECS: [
        ...actual.GENERATED_SET_SPECS,
        { ...NEUTRAL_OPERATION_SET, publication: { status: "active" } },
      ],
      GENERATED_CARD_SPEC_SOURCE_REFS: [
        ...actual.GENERATED_CARD_SPEC_SOURCE_REFS,
        ...NEUTRAL_OPERATION_SPECS.map((spec) => ({
          cardDefinitionId: spec.identity.cardDefinitionId,
          sourcePath:
            "packages/cards/src/test-fixtures/maintenance-window-neutral-operations.ts",
        })),
      ],
    };
  },
);
