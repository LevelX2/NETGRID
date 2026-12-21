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
          "Du darfst diese Karte rezzen, wenn der Runner versucht, ein ICE zu trashen.\n[3]: Verhindere, dass der Runner das installierte ICE trasht. Nutze diese Fähigkeit nur bei einem solchen Versuch im Zug des Runners und nur einmal pro Versuch.\nA, [1]: Suche im Archiv ein ICE, zeige es dem Runner und nimm es ins HQ.",
      },
      fr: {
        title: "Sécurité de la copie maîtresse",
        rulesText:
          "Vous pouvez rezzer « Sécurité de la copie maîtresse » chaque fois que le Runner tente d’effacer une glace.\n[3] : Empêchez l’effacement d’une glace installée. N’utilisez cette capacité que pendant le tour du Runner, lorsqu’il tente d’effacer cette glace, et une seule fois par tentative.\nA, [1] : Cherchez une carte glace dans les Archives, montrez-la au Runner, puis placez-la dans le HQ.",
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
