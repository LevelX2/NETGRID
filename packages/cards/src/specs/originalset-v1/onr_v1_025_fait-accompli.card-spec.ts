import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(237),
    title: "Fait Accompli",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you make a successful run on a subsidiary data fort, put a Fait counter in that fort. Every two Fait counters in a fort give +1 difficulty to all agendas installed inside that fort.\n\n(The Corp may remove all Virus counters by forgoing its next three actions.)",
    localizations: {
      fr: {
        title: "Fait accompli",
        rulesText:
          "Chaque fois que vous réussissez un piratage sur un fort de données secondaire, placez-y un pion Fait. Dans ce fort, chaque tranche de deux pions Fait augmente de 1 le seuil d’avancement de tous les Agendas qui y sont installés.\n\n(La Corpo peut retirer tous les pions Virus en renonçant à ses trois prochaines actions.)",
      },
      de: {
        title: "Vollendete Tatsachen",
        rulesText:
          "Nach jedem erfolgreichen Run auf ein Neben-Datenfort legst du dort einen Fait-Counter ab. Für je zwei Fait-Counter in einem Datenfort haben alle darin installierten Agendas +1 Schwierigkeit.\n\n(Die Korp darf alle Virus-Counter entfernen; dafür setzt sie ihre nächsten drei Aktionen aus.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_025_fait-accompli",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["virus"],
      numeric: {
        installCost: 1,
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
    virusCounter: {
      capabilityKey: capabilityKey("virus_counter"),
      addressability: ["plan", "action", "quote", "debug"],
      counterKind: "fait",
      addOnSuccessfulRun: {
        server: "subsidiary_data_fort",
        counterScope: { kind: "attacked_server" },
        amount: 1,
        visibility: "public",
      },
      continuousEffect: {
        kind: "agenda_difficulty_increase_per_two_fort_counters",
        perCounters: 2,
        amountPerGroup: 1,
        visibility: "public",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "remote_scoring_denial" },
      { kind: "plan_role", role: "fort_bound_virus_pressure" },
      {
        kind: "risk_interpretation",
        risk: "virus_purge_risk",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_025_fait-accompli",
      setId: "originalset-v1",
      collectorNumber: "025",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
