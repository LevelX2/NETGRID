import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(636),
    title: "Charon",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ The Runner loses 1 credit, if they have any.\n\n→ The Runner loses 1 credit, if they have any.",
    flavorText: "The second step charged admission too.",
    localizations: {
      fr: {
        title: "Charon",
        rulesText:
          "→ Le Runner perd 1 crédit, s’il en a.\n\n→ Le Runner perd 1 crédit, s’il en a.",
        flavorText: "La deuxième marche aussi faisait payer l’entrée.",
      },
      de: {
        title: "Charon",
        rulesText:
          "→ Der Runner verliert 1 Credit, soweit vorhanden.\n\n→ Der Runner verliert 1 Credit, soweit vorhanden.",
        flavorText: "Auch der zweite Schritt kostete Eintritt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c10",
        note: "Original revision 904ef97c-454f-4d66-b7ed-d795b15c815d; AgentInput 54ecad400bec087a5ad979f7b734e2b200c141137ed9ad7058c8833461add275",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c10:944b4a0366ed8a17e9e9a510081d51483019f47d87cd5a1e765c176b6747ca57",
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
        value: 2,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_subroutines_runner_lose_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_lose_credits",
        amount: 1,
      },
      {
        capabilityKey: capabilityKey(
          "printed_subroutines_runner_lose_credits_a",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_lose_credits",
        amount: 1,
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c10",
      setId: "maintenance-window",
      collectorNumber: "MW-C10",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
