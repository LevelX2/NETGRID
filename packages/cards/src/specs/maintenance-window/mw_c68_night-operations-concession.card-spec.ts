import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1241),
    title: "Night Operations Concession",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("gain_two_credits"),
        actionLabel: "Gain 2 credits",
      },
    ],
    rulesText:
      "While this agenda is in the Corp's score area, the Corp has the following ability:\n1 action: Gain 2 credits.",
    localizations: {
      fr: {
        title: "Concession de nuit",
        rulesText:
          "Tant que cet Agenda est dans la zone de score de la Corpo, celle-ci dispose de la capacité suivante :\n1 action : Gagnez 2 crédits.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("gain_two_credits"),
            actionLabel: "Gagner 2 crédits",
          },
        ],
      },
      de: {
        title: "Konzession für den Nachtbetrieb",
        capabilityText: [
          {
            capabilityKey: capabilityKey("gain_two_credits"),
            actionLabel: "Erhalte 2 Credits",
          },
        ],
        rulesText:
          "Solange diese Agenda im Punktebereich der Korp liegt, hat die Korp folgende Fähigkeit:\n1 Aktion: Erhalte 2 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-e9eb8639-557d-4517-9521-f4e2180d8bd7:04c98b262e876369ae901b37efd1fa8ad781d2a1256bf2a6e13feaea072aa00f",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 3,
        agendaPoints: 1,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("gain_two_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "gain_credits" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c68",
      setId: "maintenance-window",
      collectorNumber: "MW-C68",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
