import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(229),
    title: "Deep Thought",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you make a successful run on R&D, give the Corp a Thought counter. Three or more Thought counters allow you to look at the top card of R&D at the start of each of your turns.\n\n(The Corp may remove all Virus counters by forgoing its next three actions.)",
    localizations: {
      fr: {
        title: "Pensée profonde",
        rulesText:
          "Chaque fois que vous réussissez un piratage sur la R&D, donnez un pion Pensée à la Corpo. Si la Corpo a au moins trois pions Pensée, vous pouvez regarder la première carte de la R&D au début de chacun de vos tours.\n\n(La Corpo peut retirer tous les pions Virus en renonçant à ses trois prochaines actions.)",
      },
      de: {
        title: "Tiefgedanke",
        rulesText:
          "Nach jedem erfolgreichen Run auf F&E erhält die Korp einen Thought-Counter. Ab drei Thought-Countern darfst du zu Beginn jedes deiner Züge die oberste Karte von F&E ansehen.\n\n(Die Korp darf alle Virus-Counter entfernen; dafür setzt sie ihre nächsten drei Aktionen aus.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_017_deep-thought",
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
      counterKind: "thought",
      addOnSuccessfulRun: {
        server: "rd",
        counterScope: { kind: "shared_corp_pool" },
        amount: 1,
        visibility: "public",
      },
      startOfRunnerTurn: {
        kind: "private_look_top_rd_at_threshold",
        threshold: 3,
        count: 1,
        visibility: "hidden_info_barrier",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "strategic_role",
        role: "engine_anchor",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "runner.rnd_pressure",
      },
      {
        kind: "line_support",
        lineKey: "runner.rnd_pressure",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_017_deep-thought",
      setId: "originalset-v1",
      collectorNumber: "017",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
