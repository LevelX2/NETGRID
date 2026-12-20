import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(261),
    title: "Pox",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you make a successful run, put a Pox counter in the fort that was run. Every two Pox counters in a fort require the Corp to pay [1], in addition to any other costs, to install a card inside or on that fort.\n\n(The Corp may remove all Virus counters by forgoing its next three actions.)",
    localizations: {
      fr: {
        title: "Variole",
        rulesText:
          "Chaque fois que vous réussissez un piratage, placez un pion Pox dans le fort piraté. Pour chaque tranche de deux pions Pox dans un fort, la Corpo doit payer [1], en plus de tous les autres coûts, pour installer une carte dans ou sur ce fort.\n\n(La Corpo peut retirer tous les pions Virus en renonçant à ses trois prochaines actions.)",
      },
      de: {
        title: "Pocken",
        rulesText:
          "Nach jedem erfolgreichen Run legst du einen Pox-Counter in das Datenfort des Runs. Für je zwei Pox-Counter dort zahlt die Korp zusätzlich [1], um eine Karte in oder auf diesem Datenfort zu installieren.\n\n(Die Korp darf alle Virus-Counter entfernen; dafür setzt sie ihre nächsten drei Aktionen aus.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_049_pox",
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
      counterKind: "pox",
      addOnSuccessfulRun: {
        server: "any",
        counterScope: { kind: "attacked_server" },
        amount: 1,
        visibility: "public",
      },
      continuousEffect: {
        kind: "corp_install_cost_increase_per_two_fort_counters",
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
        role: "safe_probe_run",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_049_pox",
      setId: "originalset-v1",
      collectorNumber: "049",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
