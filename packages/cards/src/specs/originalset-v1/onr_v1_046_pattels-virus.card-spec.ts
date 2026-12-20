import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(258),
    title: "Pattel’s Virus",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you make a successful run, put a Pattel counter on a piece of ice that had all its subroutines broken during that run. Each Pattel counter on a piece of ice reduces its strength by 1.\n\n(The Corp may remove all Virus counters by forgoing its next three actions.)",
    localizations: {
      fr: {
        title: "Virus de Pattel",
        rulesText:
          "Chaque fois que vous réussissez un piratage, placez un pion Pattel sur une glace dont toutes les routines ont été neutralisées pendant ce piratage. Pour chaque pion Pattel sur une glace, cette glace a -1 en force.\n\n(La Corpo peut retirer tous les pions Virus en renonçant à ses trois prochaines actions.)",
      },
      de: {
        title: "Pattels Virus",
        rulesText:
          "Nach jedem erfolgreichen Run: Lege einen Pattel-Counter auf ein ICE, dessen sämtliche Subroutinen du in diesem Run gebrochen hast. Jeder Pattel-Counter gibt diesem ICE −1 Stärke.\n\n(Die Korp darf alle Virus-Counter entfernen; dafür setzt sie ihre nächsten drei Aktionen aus.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_046_pattels-virus",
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
      counterKind: "pattel",
      addOnSuccessfulRun: {
        server: "any",
        counterScope: { kind: "chosen_fully_broken_ice" },
        amount: 1,
        visibility: "public",
      },
      continuousEffect: {
        kind: "ice_strength_reduce_per_counter",
        amountPerCounter: 1,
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
    capabilities: [
      {
        capabilityKey: capabilityKey("virus_counter"),
        annotations: [
          {
            kind: "target_preference",
            purpose: "place_strength_reduction_counter_on_fully_broken_ice",
            preferences: [
              "current_encounter_ice",
              "high_strength_ice",
              "relevant_server_ice",
            ],
            avoid: ["irrelevant_server_ice", "already_cheap_to_break"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_046_pattels-virus",
      setId: "originalset-v1",
      collectorNumber: "046",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
