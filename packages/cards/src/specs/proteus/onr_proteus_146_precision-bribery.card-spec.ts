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
      "The Corp cannot create any new data forts.\n\nThe Corp may trash Precision Bribery by taking an action to pay [4]. This trash cannot be prevented.\n\n(Only one unique card of each name may be in play. Trash all but one.)",
    localizations: {
      fr: {
        title: "Pot-de-vin ciblé",
        rulesText:
          "La Corpo ne peut créer aucun nouveau fort de données.\n\nLa Corpo peut effacer Pot-de-vin ciblé en dépensant une action et [4]. Cet effacement ne peut pas être empêché.\n\n(Une seule carte unique de chaque nom peut être en jeu. Effacez tous les exemplaires sauf un.)",
      },
      de: {
        title: "Gezielte Bestechung",
        rulesText:
          "Die Korp kann keine neuen Datenforts errichten.\n\nDie Korp darf diese Karte mit einer Aktion und [4] trashen. Dieser Trash kann nicht verhindert werden.\n\n(Nur eine einzigartige Karte je Name im Spiel. Bei mehreren: Trashe alle bis auf eine.)",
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
      {
        source: "project_ruling",
        reference:
          "docs/architecture/deck-library/format-validation.md#quellengebundene-regeln",
        note: "Classic rule revision classic-2026-12-06, sourced from TRQ 9: https://www.arasaka.de/content/articles/trq/trq09/article1.html. Format restrictions and general errata remain distinct.",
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
        corpTrashSourceCannotBePrevented: true,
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
