import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(635),
    title: "Bastion",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "→ End the run.\n\n→ End the run.",
    flavorText: "They expected an obstacle. They got a certainty.",
    localizations: {
      fr: {
        title: "Bastion",
        rulesText:
          "→ Mettez fin au piratage.\n\n→ Mettez fin au piratage.",
        flavorText: "Ils s’attendaient à un obstacle. Ils ont trouvé une certitude.",
      },
      de: {
        title: "Bastion",
        rulesText: "→ Beende den Run.\n\n→ Beende den Run.",
        flavorText: "Sie hatten eine Sperre erwartet. Sie bekamen eine Gewissheit.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c09",
        note: "Original revision b853c433-1b19-49c1-9ef4-3d4af70adffd; AgentInput 54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c09:ae53c056ae279e515689bd1fe6f991cca8b4c9e25d5dac3bcec71db9346b3e7f",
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
        value: 3,
      },
    },
    printedSubroutines: [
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
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c09",
      setId: "maintenance-window",
      collectorNumber: "MW-C09",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
