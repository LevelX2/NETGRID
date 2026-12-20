import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(276),
    title: "Skivviss",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you make a successful run on R&D, give the Corp a Skivviss counter. Each Skivviss counter requires the Corp to draw one extra card at the start of each of its turns.\n\n(The Corp may remove all Virus counters by forgoing its next three actions.)",
    localizations: {
      fr: {
        title: "Skivviss",
        rulesText:
          "Chaque fois que vous effectuez un piratage réussi sur la R&D, donnez un pion Skivviss à la Corpo. Pour chaque pion Skivviss, la Corpo pioche une carte supplémentaire au début de chacun de ses tours.\n\n(La Corpo peut retirer tous ses pions Virus en renonçant à ses trois prochaines actions.)",
      },
      de: {
        title: "Skivviss",
        rulesText:
          "Nach jedem erfolgreichen Run auf F&E erhält die Korp einen Skivviss-Counter. Für jeden Skivviss-Counter zieht sie zu Beginn jedes ihrer Züge eine zusätzliche Karte.\n\n(Die Korp darf alle Virus-Counter entfernen; dafür setzt sie ihre nächsten drei Aktionen aus.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_064_skivviss",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["virus"],
      numeric: {
        installCost: 3,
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
      counterKind: "skivviss",
      addOnSuccessfulRun: {
        server: "rd",
        counterScope: { kind: "shared_corp_pool" },
        amount: 1,
        visibility: "public",
      },
      startOfCorpTurn: {
        kind: "draw_extra_cards_per_counter",
        amountPerCounter: 1,
        visibility: "hidden_info_barrier",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "strategy_anchor",
        strategyKey: "runner.rnd_pressure",
      },
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "pressure_rnd",
      },
      {
        kind: "plan_role",
        role: "corp_forced_draw_pressure",
      },
      {
        kind: "plan_role",
        role: "rnd_deck_pressure",
      },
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
      printingId: "onr_v1_064_skivviss",
      setId: "originalset-v1",
      collectorNumber: "064",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
