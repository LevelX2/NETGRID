import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(622),
    title: "Boreas",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "While Boreas is the outermost piece of ice on its data fort, it has +3 strength.\n\n→ The Runner loses up to 2 credits.\n→ End the run.\n→ End the run.",
    flavorText:
      "A wind whistled outside the gate that no forecast had predicted.",
    localizations: {
      fr: {
        title: "Borée",
        rulesText:
          "Tant que « Borée » est la glace la plus extérieure de son fort de données, elle gagne +3 en force.\n\n→ Le Runner perd jusqu’à 2 crédits.\n→ Mettez fin au piratage.\n→ Mettez fin au piratage.",
        flavorText: "Un vent qu’aucune prévision n’annonçait sifflait devant la porte.",
      },
      de: {
        title: "Boreas",
        rulesText:
          "Solange Boreas das äußerste ICE seines Datenforts ist, hat es +3 Stärke.\n\n→ Der Runner verliert bis zu 2 Credits.\n→ Beende den Run.\n→ Beende den Run.",
        flavorText:
          "Vor dem Tor pfiff ein Wind, der auf keinem Wetterplan stand.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c06",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c06:ee49c8652669334ba9ef687930fc6cacd70f86fee45399cb3e69ae28cbc46ba6",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["wall"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 5,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 1,
      },
    },
    modifiers: [
      {
        kind: "ice_strength",
        operation: "increase",
        amount: 3,
        activeWhile: "rezzed",
        sourceZone: "corp_installed",
        visibility: "public",
        appliesTo: {
          side: "corp",
          cardType: "ice",
          sourceCardOnly: true,
          position: "outermost",
        },
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_subroutines_runner_lose_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_lose_credits",
        amount: 2,
      },
      {
        capabilityKey: capabilityKey("printed_subroutines_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
      {
        capabilityKey: capabilityKey("printed_subroutines_end_the_run_a"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c06",
      setId: "maintenance-window",
      collectorNumber: "MW-C06",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
