import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1010),
    title: "Figure in the Shadows",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "T: Choose from HQ a sysop for which you can pay for installing and rezzing it, install it in a fort it can be installed in, and rez it. You may use this ability at the start of a run.\nA, [2]: Choose a rezzed sysop, derez it, and move it to any other existing fort it can be installed in. You may then rez that sysop.",
    localizations: {
      fr: {
        title: "Silhouette dans l’ombre",
        rulesText:
          "T: Choisissez dans le HQ un Sysop dont vous pouvez payer l’installation et le rez. Installez-le dans un fort où il peut être installé, puis rezzez-le. Vous pouvez utiliser cette capacité au début d’un piratage.\nA, [2]: Choisissez un Sysop rezzé, dérezzez-le et déplacez-le dans un autre fort existant où il peut être installé. Vous pouvez ensuite rezzer ce Sysop.",
      },
      de: {
        title: "Gestalt im Schatten",
        rulesText:
          "T: Installiere und rezze zu Runbeginn einen Sysop aus dem HQ in einem zulässigen Fort. Beide Kosten müssen bezahlbar sein.\nA, [2]: Derezze einen gerezzten Sysop und verschiebe ihn in ein anderes bestehendes, zulässiges Fort. Du darfst ihn dann rezzen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=2",
        note: "CM-C010, Chrysalid Matrix v1.1e2, Seite 2, Zeile 1, Spalte 1; zweisprachiger Regeltext gemäß Repository-Spoiler.",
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
        rezCost: 1,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey("corp_sysop_root_support"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_sysop_root_support",
      subtype: "sysop",
      relocationCredits: 2,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_remote" },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c010",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C010",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
