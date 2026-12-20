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
      "When Runner would give you Bad Publicity, you may rez this card for [1] instead of [3].\n[1], trash a rezzed sysop: Prevent 1 Bad Publicity point Runner is about to give you.\nA, [1]: Search Archives for an upgrade, show it to Runner and put it in HQ.",
    localizations: {
      fr: {
        title: "Service des démentis plausibles",
        rulesText:
          "Lorsque le Runner est sur le point de vous donner de la Mauvaise publicité, vous pouvez rezzer cette carte pour [1] au lieu de [3].\n[1], effacez un Sysop rezzé : Prévenez 1 point de Mauvaise publicité que le Runner est sur le point de vous donner.\nA, [1] : Cherchez une mise à niveau dans les Archives, montrez-la au Runner et placez-la dans le HQ.",
      },
      de: {
        title: "Abteilung für glaubhafte Dementis",
        rulesText:
          "Wenn der Runner dir schlechte Publicity geben würde, darfst du diese Karte für [1] statt [3] rezzen.\n[1], trashe einen gerezzten Sysop: Verhindere 1 Punkt schlechte Publicity, den der Runner dir gerade geben würde.\nA, [1]: Suche im Archiv ein Upgrade, zeige es dem Runner und nimm es ins HQ.",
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
