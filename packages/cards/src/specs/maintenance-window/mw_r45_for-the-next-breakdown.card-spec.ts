import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(715),
    title: "Just-in-Case Kit",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install this hardware, put 3 credits from the bank on it. Spend these credits only on normal maintenance actions of your installed cards. Trash this hardware when it has no credits left. If you spent its last credit on normal maintenance, you may draw 1 card after that maintenance is complete.",
    localizations: {
      de: {
        title: "Koffer für alle Fälle",
        rulesText:
          "Lege bei Installation 3 Credits aus der Bank hierauf. Nutze sie nur für normale Wartungsaktionen deiner installierten Karten. Trashe diese Hardware, sobald sie leer ist. Gibst du ihren letzten Credit für eine normale Wartung aus, darfst du nach deren Abschluss 1 Karte ziehen.",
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
      drawAfterLastMaintenanceCredit: 1,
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
