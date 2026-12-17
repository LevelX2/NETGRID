import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1014),
    title: "Department of Plausible Deniability",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may rez Department of Plausible Deniability whenever Runner attempts to give you one or more Bad Publicity points. If you do so, X=1; otherwise, X=3.\n[1], trash a rezzed sysop: Prevent 1 Bad Publicity point that Runner is about to give you.\nA, [1]: Search the Archives for an upgrade card, show it to Runner, and store it into HQ.",
    localizations: {
      de: {
        title: "Abteilung für glaubhafte Dementis",
        rulesText:
          "Du darfst diese Karte rezzen, wenn der Runner versucht, dir einen oder mehrere Punkte schlechte Publicity zu geben. Dann gilt X = 1, sonst X = 3.\n[1], trashe einen gerezzten Sysop: Verhindere 1 Punkt schlechte Publicity, den der Runner dir gerade geben will.\nA, [1]: Durchsuche das Archiv nach einem Upgrade, zeige es dem Runner und speichere es im HQ.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c014--abteilung-für-glaubhafte-dementis--department-of-plausible-deniability",
        note: "CM-C014, Korp Seite 2, Zeile 2, Spalte 2, Chrysalid Matrix v1.1e2; kuratierte Transkription.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 4,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      kind: "corp_archives_to_hq",
      capabilityKey: capabilityKey("archive_upgrade_recovery"),
      addressability: ["plan", "action", "quote", "debug"],
      filter: { cardType: "upgrade" },
      maxSelections: 1,
      revealToRunner: true,
      activatedRecovery: { actions: 1, credits: 1 },
      visibility: "hidden_info_barrier",
    },
    corpBadPublicityDefense: {
      kind: "prevent_runner_bad_publicity_with_rezzed_sysop",
      responseRezCredits: 1,
      preventionCredits: 1,
      preventedPoints: 1,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c014",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C014",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
