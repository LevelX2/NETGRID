import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(730),
    title: "Paid Stress Test",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Suffer 2 Net damage.\nGain 5 credits.",
    flavorText: "“I forgot my PIN on the second spike. They paid by direct deposit.”",
    localizations: {
      fr: {
        title: "Test de résistance rémunéré",
        rulesText:
          "Subissez 2 dégâts réseau.\nGagnez 5 crédits.",
        flavorText: "« J’ai oublié mon code au deuxième pic. Ils ont payé par virement. »",
      },
      de: {
        title: "Bezahlter Stresstest",
        rulesText: "Erleide 2 Netzwerkschaden.\nErhalte 5 Credits.",
        flavorText: "„Beim zweiten Ausschlag vergaß ich meine PIN. Bezahlt haben sie per Überweisung.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-b163ed81-8ba0-4c0d-820d-2df95581a503:32f961ac296446f2ef7462182b2d7fb87bcac4e8faf6889ab03ab7b6a81f90cc",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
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
        capabilityKey: capabilityKey("abilities_on_play_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "net",
            amount: 2,
            preventable: true,
            visibility: "public",
          },
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 5,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r50",
      setId: "maintenance-window",
      collectorNumber: "MW-R50",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
