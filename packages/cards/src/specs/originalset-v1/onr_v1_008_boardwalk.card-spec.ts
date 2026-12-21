import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(220),
    title: "Boardwalk",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After each successful run on HQ, give the Corp a Boardwalk counter.\n\nAt the start of each of your turns, the Corp shows you one random HQ card for every two Boardwalk counters, or all cards in HQ if there are not enough.\n\n(The Corp may remove all Virus counters by forgoing its next three actions.)",
    localizations: {
      fr: {
        title: "Promenade",
        rulesText:
          "Après chaque piratage réussi sur le HQ, donnez un pion Boardwalk à la Corpo.\n\nAu début de chacun de vos tours, la Corpo vous montre une carte au hasard du HQ par tranche de deux pions Boardwalk, ou toutes les cartes du HQ s’il n’y en a pas assez.\n\n(La Corpo peut retirer tous les pions Virus en renonçant à ses trois prochaines actions.)",
      },
      de: {
        title: "Flaniermeile",
        rulesText:
          "Nach jedem erfolgreichen Run auf HQ erhält die Korp einen Boardwalk-Counter. Zu Beginn jedes deiner Züge zeigt sie dir für je zwei Boardwalk-Counter eine zufällige Karte aus HQ, höchstens alle dortigen Karten.\n\n(Die Korp darf alle Virus-Counter entfernen; dafür setzt sie ihre nächsten drei Aktionen aus.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_008_boardwalk",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["virus"],
      numeric: {
        installCost: 0,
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
      counterKind: "boardwalk",
      addOnSuccessfulRun: {
        server: "hq",
        counterScope: { kind: "shared_corp_pool" },
        amount: 1,
        visibility: "public",
      },
      startOfRunnerTurn: {
        kind: "random_reveal_hq_cards_per_two_counters",
        perCounters: 2,
        countPerGroup: 1,
        visibility: "hidden_info_barrier",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "strategic_role",
        role: "engine_anchor",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "runner.hq_pressure",
      },
      {
        kind: "line_support",
        lineKey: "runner.hq_pressure",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_008_boardwalk",
      setId: "originalset-v1",
      collectorNumber: "008",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
