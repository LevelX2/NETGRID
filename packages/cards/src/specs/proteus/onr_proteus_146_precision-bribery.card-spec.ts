import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(204),
    title: "Precision Bribery",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "The Corp cannot create any new data forts.\n\nThe Corp may trash Precision Bribery by taking an action to pay [4].\n\n(Only one unique card of each name may be in play. Trash all but one.)",
    localizations: {
      de: {
        title: "Gezielte Bestechung",
        rulesText:
          "Die Korp kann keine neuen Datenforts errichten.\n\nDie Korp darf diese Karte mit einer Aktion und [4] trashen.\n\n(Nur eine einzigartige Karte je Name im Spiel. Bei mehreren: Trashe alle bis auf eine.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_146_precision-bribery",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["unique"],
      numeric: {
        installCost: 0,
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
    modifiers: [
      {
        kind: "new_data_fort_creation_lock",
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "corp",
        visibility: "public",
        blocks: "corp_new_remote_installs",
        corpTrashSourceCost: {
          clicks: 1,
          credits: 4,
        },
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "remote_creation_lock",
      },
      {
        kind: "plan_role",
        role: "corp_remote_tempo_denial",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "line_support",
        lineKey: "runner.remote_contest",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_146_precision-bribery",
      setId: "proteus",
      collectorNumber: "P146",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
