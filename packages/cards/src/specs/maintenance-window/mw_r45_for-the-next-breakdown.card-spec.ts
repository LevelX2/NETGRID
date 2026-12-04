import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(715),
    title: "For the Next Breakdown",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install this hardware, put 3 credits from the bank on it.\n\nYou may use these credits only to pay the credit costs of normal maintenance actions of installed cards you control.\n\nTrash this hardware as soon as it has no credits left on it.",
    localizations: {
      de: {
        title: "Für den nächsten Ausfall",
        rulesText:
          "Wenn du diese Hardware installierst, lege 3 Credits aus der Bank darauf.\n\nDu darfst diese Credits nur für die Creditkosten normaler Wartungsaktionen deiner installierten Karten verwenden.\n\nTrashe diese Hardware, sobald keine Credits mehr darauf liegen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "mw_r45_for_the_next_breakdown" },
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-dee62902-f780-4e74-a726-3f81531f9000:c3f2a7d67aefa4c20a38e0135ce868659f6c9b953f09ad9c5a49cb10c4e59700",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 1,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 3,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      counterType: "bit",
      usableFor: ["normal_maintenance"],
      availability: "runner_installed",
      onEmpty: "trash_source",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r45",
      setId: "maintenance-window",
      collectorNumber: "MW-R45",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
