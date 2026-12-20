import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(704),
    title: "The Tollkeeper",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "→ The Runner loses 1 credit, if able.\n→ End the run.",
    flavorText: "He kept the coin and closed the gate.",
    localizations: {
      fr: {
        title: "Le Gardien du péage",
        rulesText:
          "→ Le Runner perd 1 crédit s’il le peut.\n→ Mettez fin au piratage.",
        flavorText: "Il a gardé la pièce et fermé la porte.",
      },
      de: {
        title: "Der Zöllner",
        rulesText:
          "→ Der Runner verliert 1 Credit, falls möglich.\n→ Beende den Run.",
        flavorText: "Er behielt die Münze und schloss das Tor.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-6b6597fc-8867-44f8-86dd-f989e2dca683:5bc33e6430e3800f5086f0fd95e224f778ae1fde8bdb9232dc4b8a7817f107d6",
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
        rezCost: 2,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 1 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_subroutines_runner_lose_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_lose_credits",
        amount: 1,
      },
      {
        capabilityKey: capabilityKey("printed_subroutines_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c43",
      setId: "maintenance-window",
      collectorNumber: "MW-C43",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
