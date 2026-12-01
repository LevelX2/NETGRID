import { vi } from "vitest";

// The removed card is no longer a product source. These generic encounter
// regressions deliberately supply their own declarative protection fixture.
vi.mock(
  "../../../packages/cards/src/specs/maintenance-window/mw_c24_integrity-anchor.card-spec",
  () => ({
    cardSpec: {
      schemaVersion: "card-spec-v1",
      identity: {
        cardDefinitionId: 672,
        title: "Integrity Anchor",
        side: "corp",
        cardType: "upgrade",
      },
      text: {
        schemaVersion: "canonical-card-text-v1",
        capabilityText: [
          {
            capabilityKey: "protect_encounter_ice_strength",
            actionLabel:
              "Integrity Anchor: Ignore Runner strength reductions for this encounter",
          },
        ],
        rulesText:
          "When an encounter with a rezzed piece of ice on this data fort begins, you may pay 1 credit and trash Integrity Anchor as costs: Until the end of that encounter, ignore all reductions to that ice's strength caused by Runner cards, including existing reductions and any new reductions.",
        localizations: {
          de: {
            title: "Integritätsanker",
            rulesText:
              "Wenn eine Begegnung mit einem gerezzten ICE auf diesem Datenfort beginnt, darfst du 1 Credit bezahlen und Integritätsanker als Kosten trashen: Ignoriere bis zum Ende dieser Begegnung alle durch Runnerkarten verursachten Stärkesenkungen dieses ICE, einschließlich bereits geltender und neu hinzukommender Senkungen.",
            capabilityText: [
              {
                capabilityKey: "protect_encounter_ice_strength",
                actionLabel:
                  "Integritätsanker: Ignoriere Runner-Stärkesenkungen für diese Begegnung",
              },
            ],
          },
        },
      },
      rules: {
        schemaVersion: "card-rules-v1",
        references: [
          {
            source: "card_text",
            reference: "card:mw-c24",
          },
          {
            source: "project_ruling",
            reference:
              "studio:card:mw-c24:f12f51cdda9e88051995ce9c58eecf8c32bb94943d2c74fc51a908fd2a7e3ede",
          },
          {
            source: "project_ruling",
            reference: "studio-revision:d3c22f4f-52a3-4a18-9ad4-008b5a22f76f",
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
    return {
      CARD_CAPABILITY_IDS: actual.CARD_CAPABILITY_IDS.map((row, index) =>
        index === 798 ? [672, "protect_encounter_ice_strength"] : row,
      ),
    };
  },
);
