import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(640),
    title: "Morrow M-4",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "You have +4 MU.",
    flavorText: "Morrow sells space. What you hide in it is your business.",
    localizations: {
      fr: {
        title: "Morrow M-4",
        rulesText:
          "Vous avez +4 MU.",
        flavorText: "Morrow vend de l’espace. Ce que vous y cachez ne regarde que vous.",
      },
      de: {
        title: "Morrow M-4",
        rulesText: "Du hast +4 MU.",
        flavorText: "Morrow verkauft Platz. Was du darin versteckst, geht sie nichts an.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r12",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r12:a5d2a177f4513976e3caec3433cd328cbb7f6580b86cb5128a79f7d87d9178e8",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["chip"],
      numeric: {
        installCost: 7,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
      memoryLimitBonus: 4,
    },
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 4,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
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
      printingId: "maintenance_window_mw-r12",
      setId: "maintenance-window",
      collectorNumber: "MW-R12",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
