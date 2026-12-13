import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(647),
    title: "Dr. Imani’s Backstreet Workshop",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Programs you install from your hand cost 1 credit less to install, to a minimum of 0 credits.",
    flavorText: "Imani’s sign hung crooked. Her solder joints never did.",
    localizations: {
      de: {
        title: "Dr. Imanis Hinterhofwerkstatt",
        rulesText:
          "Die Installation von Programmen aus deiner Hand kostet 1 Credit weniger, mindestens 0 Credits.",
        flavorText: "Imanis Schild hing schief. Ihre Lötstellen nie.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r19",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r19:4ec78a74b3ee79b0a08a4dcea9e219199b91b479a82bcb7e3c76d82233f561f8",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["connection"],
      numeric: {
        installCost: 2,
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
    },
    unique: {
      kind: "unique_by_title",
      controller: "runner",
    },
    modifiers: [
      {
        kind: "runner_install_cost",
        operation: "reduce",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        appliesTo: {
          cardType: "program",
          fromZone: "grip",
        },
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
      printingId: "maintenance_window_mw-r19",
      setId: "maintenance-window",
      collectorNumber: "MW-R19",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
