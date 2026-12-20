import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1035),
    title: "Outsourced Multicompile",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if you can pay for installing and rezzing all the cards chosen as follows. Choose from HQ up to five copies of a card that can be rezzed; then install and rez those cards.",
    localizations: {
      fr: {
        title: "Multicompilation sous-traitée",
        rulesText:
          "Ne jouez cette carte que si vous pouvez payer l’installation et le rez de toutes les cartes choisies comme suit. Choisissez dans le HQ jusqu’à cinq exemplaires d’une même carte pouvant être rezzée, puis installez et rezzez ces cartes.",
      },
      de: {
        title: "Ausgelagerte Mehrfachkompilierung",
        rulesText:
          "Spiele diese Karte nur, wenn du die Installation und den Rez aller wie folgt gewählten Karten bezahlen kannst. Wähle im HQ bis zu fünf Kopien einer Karte, die gerezzt werden kann. Installiere und rezze dann diese Karten.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=4",
        note: "CM-C035, Chrysalid Matrix v1.1e2, Seite 4, Zeile 3, Spalte 2; zweisprachiger Regeltext gemäß Repository-Spoiler.",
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
      playCost: { kind: "fixed", credits: 4 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey("paid_same_title_hq_install_rez"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "pay_for_same_title_hq_install_then_rez",
      maximumCopies: 5,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_remote" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c035",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C035",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
