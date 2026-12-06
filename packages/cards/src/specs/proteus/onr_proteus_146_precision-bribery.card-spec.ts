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
      "The Corp cannot create any new data forts. The Corp may trash Precision Bribery by taking an action to pay [4]. This trash cannot be prevented. Only one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.",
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
