import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1293),
    title: "Hollow Victory",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[6], T: Treat the Corporate bonus for the agenda just scored as if it didn't exist. You may only use this ability when an agenda is scored.\n\nHidden Resources are installed face down, but are put into the trash face up.",
    localizations: {
      de: {
        title: "Hohler Sieg",
        rulesText:
          "[6], T: Behandle den Bonus der Korp für die gerade gewertete Agenda so, als gäbe es ihn nicht. Nutze diese Fähigkeit nur, wenn eine Agenda gewertet wird.\n\nVerborgene Ressourcen werden verdeckt installiert, aber offen in die Ablage gelegt.",
      },
      fr: {
        title: "Victoire illusoire",
        rulesText:
          "[6], T : Traitez le bonus de la Corpo pour l’Agenda qui vient d’être marqué comme s’il n’existait pas. N’utilisez cette capacité que lorsqu’un Agenda est marqué.\n\nLes ressources cachées sont installées face cachée, mais sont mises dans le tas face visible.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r058--hohler-sieg--hollow-victory",
        note: "Original-PDF Runner S. 8, Zeile 1 Spalte 2. Der Bonus aus der Wertung entfällt; die Agenda bleibt regulär gewertet.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["hidden"],
      numeric: {
        installCost: 0,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerScoreBonusInterrupt: {
      kind: "prevent_scored_agenda_bonus",
      creditCost: 6,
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
      printingId: "repeat_intrusion_patterns_rip-r058",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R058",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
