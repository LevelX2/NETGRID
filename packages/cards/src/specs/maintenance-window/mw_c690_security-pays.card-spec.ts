import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(690),
    title: "Security Pays",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain 2 credits. If you have at least 1 installed unrezzed ICE, gain 4 credits instead.",
    flavorText: "Finance liked locks. Especially the ones not yet opened.",
    localizations: {
      fr: {
        title: "La sécurité rapporte",
        rulesText:
          "Gagnez 2 crédits. Si vous avez au moins 1 glace installée non rezzée, gagnez 4 crédits à la place.",
        flavorText: "Le service financier aimait les serrures. Surtout celles qu’on n’avait pas encore ouvertes.",
      },
      de: {
        title: "Sicherheit zahlt sich aus",
        rulesText:
          "Erhalte 2 Credits. Falls du mindestens 1 installiertes ungerezztes ICE hast, erhalte stattdessen 4 Credits.",
        flavorText:
          "Die Finanzabteilung mochte Schlösser. Besonders die noch ungeöffneten.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-cf71a9e9-f540-4710-b558-74b49fec1a3a:b1e11aa62d1c2073cdd0b11322c97ae0b6f5bb5515d07a48efb583c5f826cdf3",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["transactions"],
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
        capabilityKey: capabilityKey("abilities_on_play_gain_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 2,
            condition: {
              kind: "controller_has_installed_unrezzed_ice",
              amountIfMet: 4,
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
      printingId: "maintenance_window_mw-c34",
      setId: "maintenance-window",
      collectorNumber: "MW-C34",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
