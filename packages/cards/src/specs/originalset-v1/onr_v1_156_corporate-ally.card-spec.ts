import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(368),
    title: "Corporate Ally",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Installing Corporate Ally costs 1 agenda point, in addition to the normal cost.\n\nThe difficulty of all agendas is +1.\n\n(Only one unique card of each name may be in play. Trash all but one.)",
    localizations: {
      fr: {
        title: "Allié de la Corpo",
        rulesText:
          "Installer Allié de la Corpo coûte 1 point d’Agenda en plus du coût normal.\n\nLa difficulté de tous les Agendas augmente de 1.\n\n(Une seule carte unique de chaque nom peut être en jeu. Effacez tous les exemplaires sauf un.)",
      },
      de: {
        title: "Konzernverbündeter",
        rulesText:
          "Die Installation kostet zusätzlich 1 Agendapunkt.\n\nDie Schwierigkeit aller Agendas ist +1.\n\n(Nur eine einzigartige Karte je Name im Spiel. Bei mehreren: Trashe alle bis auf eine.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_156_corporate-ally",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["connection", "unique"],
      numeric: {
        installCost: 3,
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
    installAdditionalCosts: [
      {
        kind: "agenda_point",
        amount: 1,
      },
    ],
    modifiers: [
      {
        kind: "agenda_difficulty",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "corp",
        visibility: "public",
        appliesTo: {
          cardType: "agenda",
        },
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
      {
        kind: "plan_role",
        role: "agenda_pressure",
      },
      {
        kind: "strategic_exchange",
        exchange: "score_progress",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_156_corporate-ally",
      setId: "originalset-v1",
      collectorNumber: "156",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
