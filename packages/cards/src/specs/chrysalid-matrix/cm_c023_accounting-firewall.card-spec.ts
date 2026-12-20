import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1023),
    title: "Accounting Firewall",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "→ Gain [2].\n\n→ Gain [2].",
    localizations: {
      fr: {
        title: "Pare-feu comptable",
        rulesText:
          "→ Gagnez [2].\n\n→ Gagnez [2].",
      },
      de: {
        title: "Accounting Firewall",
        rulesText: "→ Erhalte [2].\n\n→ Erhalte [2].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=3",
        note: "CM-C023; Chrysalid Matrix v1.1e2, corrected 2011; Skipper Pickle. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["wall"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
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
        capabilityKey: capabilityKey("subroutine_gain_credits_first"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_gain_credit",
        amount: 2,
      },
      {
        capabilityKey: capabilityKey("subroutine_gain_credits_second"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_gain_credit",
        amount: 2,
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c023",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C023",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
