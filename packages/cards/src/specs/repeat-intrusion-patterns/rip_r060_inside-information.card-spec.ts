import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1314),
    title: "Inside Information",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[2], T: Prevent an ice subroutine from taking effect.\n\nHidden resources are installed face down but are trashed face up.",
    capabilityText: [{ capabilityKey: capabilityKey("prevent_encountered_ice_subroutine"), actionLabel: "Prevent a subroutine" }],
    localizations: {
      de: {
        title: "Interna",
        rulesText:
          "[2], T: Verhindere, dass eine ICE-Subroutine wirksam wird.\n\nVerborgene Ressourcen werden verdeckt installiert, aber offen in die Ablage gelegt.",
        capabilityText: [{ capabilityKey: capabilityKey("prevent_encountered_ice_subroutine"), actionLabel: "Subroutine verhindern" }],
      },
      fr: {
        title: "Informations privilégiées",
        rulesText:
          "[2], T : Empêchez une routine d’une glace de produire son effet.\n\nLes ressources cachées sont installées face cachée, mais sont mises dans le tas face visible.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("prevent_encountered_ice_subroutine"),
            actionLabel: "Empêcher une routine de produire son effet",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r060--interna--inside-information",
        note: "RIP-R060; kuratierter Spoiler, Runner-PDF S. 8, Zeile 1, Spalte 4. Selbsttrash ohne Offenlegung vor der Zahlung. Verhindern zählt nicht als Bruch und tritt vor Ausführung der betreffenden Subroutine ein.",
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
    runnerUtilityLongtail: {
      kind: "hidden_resource_prevent_encountered_subroutine",
      capabilityKey: capabilityKey("prevent_encountered_ice_subroutine"),
      addressability: ["plan", "action", "quote", "debug"],
      creditCost: 2,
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
      printingId: "repeat_intrusion_patterns_rip-r060",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R060",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
