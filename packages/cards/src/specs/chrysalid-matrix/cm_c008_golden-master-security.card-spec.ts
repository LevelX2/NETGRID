import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1008),
    title: "Golden Master Security",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may rez Golden Master Security whenever Runner attempts to trash a piece of ice.\n[3]: Prevent a piece of installed ice from being trashed. Use this ability only during Runner’s turn, only when Runner attempts to trash that piece of ice, and only once per attempt.\nA, [1]: Search the Archives for any ice card, show it to Runner, and store it in HQ.",
    localizations: {
      de: {
        title: "Golden-Master-Sicherung",
        rulesText:
          "Du darfst diese Karte rezzen, wenn der Runner versucht, ein ICE zu trashen.\n[3]: Verhindere, dass ein installiertes ICE getrasht wird. Nutze diese Fähigkeit nur im Zug des Runners, nur wenn er versucht, dieses ICE zu trashen, und nur einmal pro Versuch.\nA, [1]: Durchsuche das Archiv nach einer beliebigen ICE-Karte, zeige sie dem Runner und speichere sie im HQ.",
      },
      fr: {
        title: "Sécurité de la copie maîtresse",
        rulesText:
          "Vous pouvez activer la Sécurité de la copie maîtresse chaque fois que le Runner tente de détruire une glace.\n[3] : Empêchez la destruction d’une glace installée. Utilisez cette capacité uniquement pendant le tour du Runner, lorsqu’il tente de détruire cette glace, et une seule fois par tentative.\nA, [1] : Cherchez une glace dans les Archives, révélez-la au Runner et stockez-la dans le QG.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c008--golden-master-sicherung--golden-master-security (Chrysalid Matrix 1.1e2, Korp S. 1, Zeile 3, Spalte 2)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      kind: "corp_archives_to_hq",
      capabilityKey: capabilityKey(
        "installed_ice_trash_protection_and_recovery",
      ),
      addressability: ["plan", "action", "choice", "quote", "debug"],
      filter: { cardType: "ice" },
      maxSelections: 1,
      revealToRunner: true,
      activatedRecovery: { actions: 1, credits: 1 },
      installedIceTrashProtection: { credits: 3, mayRezOnAttempt: true },
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "ice_recovery" },
      { kind: "strategic_role", role: "defensive_tool" },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c008",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C008",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
