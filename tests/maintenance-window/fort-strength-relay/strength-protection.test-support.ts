import { vi } from "vitest";

// Generic encounter regressions supply a declarative test source. The live
// Calibration Station remains unchanged in all product paths and card tests.
vi.mock(
  "../../../packages/cards/src/specs/maintenance-window/mw_c24_integrity-anchor.card-spec",
  () => ({
    cardSpec: {
      schemaVersion: "card-spec-v1",
      identity: {
        cardDefinitionId: 672,
        title: "Encounter Protection Test Source",
        side: "corp",
        cardType: "upgrade",
      },
      text: {
        schemaVersion: "canonical-card-text-v1",
        capabilityText: [
          {
            capabilityKey: "protect_encounter_ice_strength",
            actionLabel:
              "Test source: Ignore Runner strength reductions for this encounter",
          },
        ],
        rulesText:
          "Synthetic encounter source: pay 1 credit and trash this source to ignore Runner strength reductions for this encounter.",
        localizations: {
          de: {
            title: "Testquelle für Begegnungsschutz",
            rulesText:
              "Synthetische Begegnungsquelle: Bezahle 1 Credit und trashe diese Quelle, um Runner-Stärkesenkungen für diese Begegnung zu ignorieren.",
            capabilityText: [
              {
                capabilityKey: "protect_encounter_ice_strength",
                actionLabel:
                  "Testquelle: Ignoriere Runner-Stärkesenkungen für diese Begegnung",
              },
            ],
          },
        },
      },
      rules: {
        schemaVersion: "card-rules-v1",
        references: [
          {
            source: "project_ruling",
            reference: "test:encounter-strength-protection",
          },
        ],
      },
      engine: {
        schemaVersion: "card-mechanical-spec-v1",
        characteristics: {
          faction: "neutral_demo",
          subtypes: [],
          numeric: {
            installCost: null,
            memoryCost: null,
            rezCost: 2,
            trashCost: 2,
            advancementRequirement: null,
            agendaPoints: null,
          },
          playCost: null,
          strength: {
            kind: "not_applicable",
          },
        },
        unique: {
          kind: "unique_by_title",
          controller: "corp",
        },
        abilities: [
          {
            capabilityKey: "protect_encounter_ice_strength",
            addressability: ["plan", "action", "quote", "debug"],
            kind: "activated",
            timing: "corp_encounter",
            condition: {
              kind: "current_encounter_start_for_source",
            },
            costs: [
              {
                kind: "credit",
                amount: 1,
              },
              {
                kind: "trash_source",
                amount: 1,
              },
            ],
            effects: [
              {
                kind: "ignore_runner_ice_strength_reductions",
                target: "encountered_ice_on_source_fort",
                expires: "encounter_end",
                visibility: "public",
              },
            ],
          },
        ],
      },
      planningAnnotations: {
        schemaVersion: "card-planning-annotations-v1",
        card: [
          {
            kind: "plan_role",
            role: "protect_hq",
          },
          {
            kind: "plan_role",
            role: "protect_rnd",
          },
        ],
        capabilities: [],
      },
      printings: [
        {
          schemaVersion: "printing-spec-v1",
          printingId: "maintenance_window_mw-c24",
          setId: "maintenance-window",
          collectorNumber: "MW-C24",
          rarity: "rare",
        },
      ],
      publication: {
        schemaVersion: "card-publication-v1",
        status: "active",
      },
    },
  }),
);

vi.mock(
  "../../../packages/cards/src/generated/card-capability-ids",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../../packages/cards/src/generated/card-capability-ids")
      >();
    if (
      actual.CARD_CAPABILITY_IDS.some(
        (row) =>
          row?.[0] === 672 && row[1] === "protect_encounter_ice_strength",
      )
    )
      throw Error("Duplicate encounter protection test capability");
    return {
      CARD_CAPABILITY_IDS: [
        ...actual.CARD_CAPABILITY_IDS,
        [672, "protect_encounter_ice_strength"],
      ],
    };
  },
);
