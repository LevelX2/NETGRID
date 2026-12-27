import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(447),
    title: "Data Naga",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "Before the bite, the cube had seven sides.",
    rulesText: "[Subroutine] Trash a program.\n[Subroutine] End the run.",
    localizations: {
      fr: {
        title: "Naga de données",
        flavorText: "Avant la morsure, le cube avait sept faces.",
        rulesText:
          "[Subroutine] Effacez un programme.\n[Subroutine] Mettez fin au piratage.",
      },
      de: {
        title: "Daten-Naga",
        flavorText: "Vor dem Biss hatte dieser Würfel\nnoch sieben Seiten.",
        rulesText:
          "[Subroutine] Trashe ein Programm.\n[Subroutine] Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_235_data-naga",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["killer", "sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 9,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 5,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_subroutines_trash_program"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trash_program",
      },
      {
        capabilityKey: capabilityKey("printed_subroutines_end_the_run"),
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
        role: "build_scoring_remote",
      },
      {
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_235_data-naga",
      setId: "originalset-v1",
      collectorNumber: "235",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
