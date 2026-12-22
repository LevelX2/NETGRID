import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1259),
    title: "WuTech Memory Prototype",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+2 MU.\nGain [1] when you install WuTech Memory Prototype.\nIf any of your programs or hardware is removed from play, trash WuTech Memory Prototype.",
    localizations: {
      de: {
        title: "WuTech-Speicherprototyp",
        rulesText:
          "Du erhältst 2 zusätzliche MU.\nErhalte [1], wenn du diese Hardware installierst.\nVerlässt eines deiner Programme oder eine deiner Hardwarekarten das Spiel, trashe diese Hardware.",
      },
      fr: {
        title: "Prototype de mémoire WuTech",
        rulesText:
          "Vous gagnez 2 MU.\nGagnez [1] lorsque vous installez Prototype de mémoire WuTech.\nSi un de vos programmes ou matériels quitte le jeu, effacez Prototype de mémoire WuTech.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r045--wutech-speicherprototyp--wutech-memory-prototype",
        note: "RIP-R045; Runner Seite 6, Zeile 2, Spalte 1. Removed from play meint Abgang aus der installierten Zone, nicht ausschließlich die Zone außerhalb des Spiels. Die rechnerische App-ID 1222 gehört Workers’ Fund; 1259 bindet unverändert RIP-R045.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["chip"],
      numeric: {
        installCost: 0,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
      memoryLimitBonus: 2,
    },
    lifecycle: {
      on_install: [
        {
          kind: "gain_credits",
          recipient: "controller",
          amount: 1,
          visibility: "public",
        },
      ],
      on_other_runner_installation_leaves: {
        watchedTypes: ["program", "hardware"],
        effect: "trash_source",
        visibility: "public",
      },
    },
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 2,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r045",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R045",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
