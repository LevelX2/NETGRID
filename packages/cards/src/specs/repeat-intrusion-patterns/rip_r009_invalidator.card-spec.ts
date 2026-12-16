import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const trashUnscorable = capabilityKey(
  "runner_utility_trash_accessed_unscorable_agenda",
);

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1186),
    title: "Invalidator",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "If you access an agenda, but cannot score it, you may trash that agenda.",
    capabilityText: [
      {
        capabilityKey: trashUnscorable,
        actionLabel: "Trash the unscorable agenda",
      },
    ],
    localizations: {
      de: {
        title: "Entwerter",
        rulesText:
          "Greifst du auf eine Agenda zu, kannst sie aber nicht stehlen, darfst du sie trashen.",
        capabilityText: [
          {
            capabilityKey: trashUnscorable,
            actionLabel: "Nicht stehlbare Agenda trashen",
          },
        ],
      },
      fr: {
        title: "Invalidateur",
        rulesText:
          "Lorsque vous accédez à un projet sans pouvoir le marquer, vous pouvez détruire ce projet.",
        capabilityText: [
          {
            capabilityKey: trashUnscorable,
            actionLabel: "Détruire le projet qui ne peut pas être marqué",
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
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r009--entwerter--invalidator",
        note: "RIP-R009, Original-PDF S. 2, Zeile 1 Spalte 1. Eine nicht erfüllbare Stehlbedingung oder ein gedrucktes Wertungsverbot beim laufenden Zugriff erlaubt das optionale kostenlose Trashen genau dieser Agenda. Freiwilliger Verzicht auf eine mögliche Wertung genügt nicht.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerUtilityLongtail: {
      capabilityKey: trashUnscorable,
      addressability: ["plan", "action", "quote", "debug"],
      kind: "trash_accessed_unscorable_agenda",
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
      printingId: "repeat_intrusion_patterns_rip-r009",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R009",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
