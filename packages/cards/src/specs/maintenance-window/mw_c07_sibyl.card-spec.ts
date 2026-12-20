import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(642),
    title: "Sibyl",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "→ End the run unless the Runner pays 2 credits.",
    flavorText: "She knew the answer. She only wanted to know what it was worth to you.",
    localizations: {
      fr: {
        title: "Sibylle",
        rulesText:
          "→ Mettez fin au piratage, sauf si le Runner paie 2 crédits.",
        flavorText: "Elle connaissait la réponse. Elle voulait seulement savoir ce qu’elle valait pour vous.",
      },
      de: {
        title: "Sibyl",
        rulesText: "→ Beende den Run, es sei denn, der Runner zahlt 2 Credits.",
        flavorText: "Sie kannte die Antwort. Sie wollte nur sehen, was sie dir wert war.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c07",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c07:dbf96bb0df43766d06e3aaf57b8ff80120270bf19840b6e4eebc5a137c483a93",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["code_gate"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 3,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_end_run_unless_runner_pays"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run_unless_runner_pays",
        amount: 2,
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c07",
      setId: "maintenance-window",
      collectorNumber: "MW-C07",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
