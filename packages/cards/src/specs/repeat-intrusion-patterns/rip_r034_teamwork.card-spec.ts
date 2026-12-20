import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1211),
    title: "Teamwork",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Gain [1] for each cyberpunk resource you have in play.",
    localizations: {
      de: {
        title: "Teamarbeit",
        rulesText: "Erhalte [1] für jede deiner Cyberpunk-Ressourcen im Spiel.",
      },
      fr: {
        title: "Travail d’équipe",
        rulesText: "Gagnez [1] par ressource Cyberpunk que vous avez en jeu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-R.pdf#page=5",
        note: "RIP-R034; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Transcribed text from the curated project spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "on_play_gain_credits_per_installed_resource_subtype",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 1,
            condition: {
              kind: "per_installed_runner_resource_subtype",
              subtype: "cyberpunk",
            },
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r034",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R034",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
