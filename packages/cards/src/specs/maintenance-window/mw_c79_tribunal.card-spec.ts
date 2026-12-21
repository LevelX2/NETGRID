import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1317),
    title: "Tribunal",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ The Runner chooses and trashes 1 of their installed programs.\n→ The Runner chooses and trashes 1 of their installed hardware cards.\n→ Do 2 Net damage.\n→ End the run.\n\nAfter an encounter in which the Runner breaks all subroutines on Tribunal, put 2 wear counters on it.",
    localizations: {
      fr: {
        title: "Tribunal",
        rulesText:
          "→ Le Runner choisit et efface 1 de ses programmes installés.\n→ Le Runner choisit et efface 1 de ses cartes de matériel installées.\n→ Infligez 2 dégâts réseau.\n→ Mettez fin au piratage.\n\nAprès une rencontre pendant laquelle le Runner neutralise toutes les routines de « Tribunal », placez-y 2 marqueurs de tension.",
      },
      de: {
        title: "Tribunal",
        rulesText:
          "→ Der Runner wählt 1 eigenes installiertes Programm und trasht es.\n→ Der Runner wählt 1 eigene installierte Hardware und trasht sie.\n→ Verursache 2 Netzwerkschaden.\n→ Beende den Run.\n\nBricht der Runner in einer Begegnung alle Subroutinen dieses ICE, erhält es danach 2 Verschleißmarker.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "maintenance-window-166:847233424b09f75f301362ba7086cfe38c5f5eaf:E2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sentry", "killer", "ap"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 11,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 6 },
    },
    encounterCompletionIceCounters: {
      when: "all_subroutines_broken",
      counterType: "strain",
      amount: 2,
      visibility: "public",
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("runner_select_program_to_trash"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_select_installed_trash",
        targetType: "program",
      },
      {
        capabilityKey: capabilityKey("runner_select_hardware_to_trash"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_select_installed_trash",
        targetType: "hardware",
      },
      {
        capabilityKey: capabilityKey("net_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: 2,
        preventable: true,
      },
      {
        capabilityKey: capabilityKey("end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "strategic_role", role: "tax_tool" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c79",
      setId: "maintenance-window",
      collectorNumber: "MW-C79",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
