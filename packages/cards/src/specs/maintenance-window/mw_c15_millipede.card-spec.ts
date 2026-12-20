import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(670),
    title: "Millipede",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Millipede has +1 strength for each face-up installed program controlled by the Runner beyond their third.\n\n→ Trash a face-up installed program controlled by the Runner of your choice.\n→ End the run.",
    flavorText: "Every new tool gave it another foothold.",
    localizations: {
      fr: {
        title: "Mille-pattes",
        rulesText:
          "Mille-pattes gagne +1 en force par programme installé face visible contrôlé par le Runner au-delà du troisième.\n\n→ Effacez un programme installé face visible contrôlé par le Runner, à votre choix.\n→ Mettez fin au piratage.",
        flavorText: "Chaque nouvel outil lui offrait une prise de plus.",
      },
      de: {
        title: "Tausendfüßler",
        rulesText:
          "Tausendfüßler hat +1 Stärke für jedes offen installierte Programm des Runners über das dritte hinaus.\n\n→ Trashe ein offen installiertes Programm des Runners deiner Wahl.\n→ Beende den Run.",
        flavorText: "Mit jedem neuen Werkzeug fand es einen weiteren Halt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c15",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c15:c5984c34f2adc190abb53710c7058fba252aeeac5009f273a79c819fb1ec8547",
      },
      {
        source: "project_ruling",
        reference: "studio-revision:536a111e-d5a5-47d1-af63-74837dd48f19",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sentry", "killer"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 1,
      },
    },
    relativeIce: {
      capabilityKey: capabilityKey("faceup_program_strength"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "faceup_runner_controlled_programs_above_threshold",
      threshold: 3,
      strengthBonusPerCount: 1,
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("trash_faceup_program"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trash_program",
        programTarget: "faceup_runner_controlled_programs",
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
    card: [
      {
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c15",
      setId: "maintenance-window",
      collectorNumber: "MW-C15",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
