import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(221),
    title: "Butcher Boy",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you make a successful run on HQ, give the Corp a Butcher Boy counter. Every two Butcher Boy counters gain you 1 credit at the start of each of your turns.\n\n(The Corp may remove all Virus counters by forgoing its next three actions.)",
    localizations: {
      fr: {
        title: "Garçon boucher",
        rulesText:
          "Chaque fois que vous réussissez un piratage sur le HQ, donnez un pion Garçon boucher à la Corpo. Au début de chacun de vos tours, gagnez 1 crédit par tranche de deux pions Garçon boucher.\n\n(La Corpo peut retirer tous les pions Virus en renonçant à ses trois prochaines actions.)",
      },
      de: {
        title: "Metzgerbursche",
        rulesText:
          "Nach jedem erfolgreichen Run auf HQ erhält die Korp einen Butcher-Boy-Counter. Für je zwei Butcher-Boy-Counter erhältst du zu Beginn jedes deiner Züge 1 Credit.\n\n(Die Korp darf alle Virus-Counter entfernen; dafür setzt sie ihre nächsten drei Aktionen aus.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_009_butcher-boy",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["virus"],
      numeric: {
        installCost: 2,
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
      counterKind: "successful_hq_run_pair_credit",
      publicLabel: "Butcher-Boy-Counter",
      addOnSuccessfulRun: {
        server: "hq",
        counterScope: { kind: "shared_corp_pool" },
        amount: 1,
        visibility: "public",
      },
      startOfRunnerTurn: {
        kind: "gain_credits_per_two_counters",
        recipient: "runner",
        perCounters: 2,
        amountPerGroup: 1,
        visibility: "public",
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
        kind: "plan_role",
        role: "pressure_hq",
      },
      {
        kind: "strategic_role",
        role: "enabler",
      },
      {
        kind: "line_support",
        lineKey: "runner.hq_pressure",
        support: "supports",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "low",
        rationale:
          "Die wiederkehrende Auszahlung entsteht erst aus mehreren erfolgreichen HQ-Runs und ist Teil einer persistenten Virus-Drucklinie.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_009_butcher-boy",
      setId: "originalset-v1",
      collectorNumber: "009",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
