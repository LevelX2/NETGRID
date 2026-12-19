import { vi } from "vitest";
import type { CardSpec } from "../../../cards/src/contracts";

// Generic contract tests need an explicit access-protection source. The live
// Security Zone has no maintenance ability. This isolated Vitest catalog keeps
// the generic scenarios independent of that card's current production design.
vi.mock(
  "../../../cards/src/specs/maintenance-window/mw_c22_floodgate.card-spec",
  async (importOriginal) => {
    const { cardSpec } =
      await importOriginal<
        typeof import("../../../cards/src/specs/maintenance-window/mw_c22_floodgate.card-spec")
      >();
    const fixture: CardSpec = {
      ...cardSpec,
      identity: {
        ...cardSpec.identity,
        title: "Access Protection Test Fixture",
      },
      text: {
        schemaVersion: "canonical-card-text-v1",
        rulesText:
          "Synthetic fixture for the generic maintenance access contract.",
      },
      rules: {
        schemaVersion: "card-rules-v1",
        references: [
          {
            source: "project_ruling",
            reference: "test:maintenance-access-contract",
          },
        ],
      },
      engine: {
        schemaVersion: cardSpec.engine.schemaVersion,
        characteristics: {
          ...cardSpec.engine.characteristics,
          numeric: { ...cardSpec.engine.characteristics.numeric, rezCost: 1 },
        },
        unique: { kind: "unique_by_title", controller: "corp" },
        maintenance: {
          repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
          accessProtection: {
            timing: "before_runner_trash_decision",
            targets: "other_installed_nodes_and_upgrades_on_source_fort",
            cost: { kind: "enter_maintenance" },
            contribution: {
              amount: 4,
              duration: "current_access",
              replacesOwnPassive: true,
            },
          },
        },
        modifiers: cardSpec.engine.modifiers.map((modifier) => ({
          ...modifier,
          amount: 1,
        })),
      },
      planningAnnotations: {
        schemaVersion: "card-planning-annotations-v1",
        card: [],
        capabilities: [],
      },
    };
    return { cardSpec: fixture };
  },
);

// Derive the fixture's hints from the same mechanical source. Production data
// remains unchanged, and the normal artifact validator still checks this data.
vi.mock("@netgrid/runtime-data/card-spec-ai-hints", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@netgrid/runtime-data/card-spec-ai-hints")
    >();
  const { listPlanningCardsWithFacts } =
    await import("@netgrid/cards/planning");
  const { deriveCardSpecAiHint } =
    await import("../card-spec-ai-hint-compiler");
  const entry = listPlanningCardsWithFacts().find(
    (card) => card.facts.id === 626,
  );
  if (!entry?.planning.engine.maintenance?.accessProtection)
    throw Error("missing_generic_maintenance_access_fixture");
  return {
    ...actual,
    cardSpecAiHintsGeneratedData: {
      ...actual.cardSpecAiHintsGeneratedData,
      cards: actual.cardSpecAiHintsGeneratedData.cards.map((record) =>
        record.cardId === 626
          ? {
              cardId: record.cardId,
              cardRulesFingerprint: entry.planning.cardRulesFingerprint,
              planningAnnotationsFingerprint:
                entry.planning.planningAnnotationsFingerprint,
              hint: deriveCardSpecAiHint(entry),
            }
          : record,
      ),
    },
  };
});
