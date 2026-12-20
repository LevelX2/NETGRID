import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(727),
    title: "Field Operations Budget",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose 1 when you play this operation:\n• Gain 5 credits.\n• Only if the Runner has at least 1 tag: Do 3 meat damage to the Runner.",
    localizations: {
      fr: {
        title: "Budget des opérations de terrain",
        rulesText:
          "Choisissez 1 option en jouant cette opération :\n• Gagnez 5 crédits.\n• Seulement si le Runner a au moins 1 tag : Infligez-lui 3 dégâts physiques.",
      },
      de: {
        title: "Außendienstbudget",
        rulesText:
          "Wähle beim Spielen 1:\n• Erhalte 5 Credits.\n• Nur falls der Runner mindestens 1 Tag hat: Verursache beim Runner 3 Fleischschaden.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-97232adf-f0b4-48d1-9ce8-8dedb004b2ab:2feb0985c94fe99315c2f916fbe81773efcf8d28c9d39a2714fb4d857d53164f",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["black_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 2 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("on_play_income"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        playSelection: "choose_one",
        costs: "printed",
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 5,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey("on_play_tagged_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        playSelection: "choose_one",
        costs: "printed",
        condition: { kind: "runner_is_tagged" },
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "meat",
            amount: 3,
            preventable: true,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c56",
      setId: "maintenance-window",
      collectorNumber: "MW-C56",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
