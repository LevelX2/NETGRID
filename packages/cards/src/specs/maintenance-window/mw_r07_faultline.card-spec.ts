import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(666),
    title: "Faultline",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("reduce_current_encounter_ice_strength"),
        actionLabel: "Faultline: −3 ice strength for this encounter",
      },
    ],
    rulesText:
      "Trash Faultline: The ice you are currently encountering gets −3 strength until the end of this encounter.",
    localizations: {
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "reduce_current_encounter_ice_strength",
            ),
            actionLabel: "Bruchlinie: −3 ICE-Stärke für diese Begegnung",
          },
        ],
        title: "Bruchlinie",
        rulesText:
          "Trashe Bruchlinie: Das ICE, dem du gerade begegnest, erhält bis zum Ende dieser Begegnung −3 Stärke.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r07",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r07:a34a2a0f314a660f93b72f86d4b3450bd976c4807731cc088df5b8ff20d97ebc",
      },
      {
        source: "project_ruling",
        reference: "studio-revision:7ae26abc-3ba3-4db1-bcd2-c8567b25bc10",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 2,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("reduce_current_encounter_ice_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "during_run",
        condition: {
          kind: "current_encounter_ice",
        },
        costs: [
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "add_current_encounter_ice_strength",
            target: "encountered_ice",
            amount: -3,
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
        role: "build_rig",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r07",
      setId: "maintenance-window",
      collectorNumber: "MW-R07",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
