import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(703),
    title: "Sheet Pile",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the beginning of each encounter with Sheet Pile, you may give it +4 strength for this encounter. If you do, place 1 wear counter on it at the end of this encounter.\n\n→ End the run.",
    localizations: {
      fr: {
        title: "Palplanche",
        rulesText:
          "Au début de chaque rencontre avec Palplanche, vous pouvez lui donner +4 en force pour cette rencontre. Si vous le faites, placez 1 marqueur de tension sur cette glace à la fin de la rencontre.\n\n→ Mettez fin au piratage.",
      },
      de: {
        title: "Spundwand",
        rulesText:
          "Zu Beginn jeder Begegnung mit Spundwand darfst du ihr für diese Begegnung +4 Stärke geben. Wenn du das tust, lege am Ende dieser Begegnung 1 Verschleißmarker auf sie.\n\n→ Beende den Run.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-97ae5a6f-8a98-43b2-bd95-e52cabbc403b:a515b0b59f74344f5bd741cf788e3bdd9f5c742f2dd686a8a03d70fb95269cca",
      },
      {
        source: "project_ruling",
        reference: "docs/architecture/card-rules/ice-strain.md",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["wall"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 2 },
    },
    iceEncounter: {
      capabilityKey: capabilityKey("encounter_strength_with_strain"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "optional_strength_with_encounter_end_counter",
      effect: {
        kind: "add_current_encounter_ice_strength",
        target: "encountered_ice",
        amount: 4,
        expires: "encounter_end",
        encounterEndCounter: {
          counterType: "strain",
          amount: 1,
          counterEffect: {
            kind: "ice_strength",
            amountPerCounter: -1,
            minimumStrength: 0,
          },
        },
        visibility: "public",
      },
      visibility: "public",
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      { kind: "plan_role", role: "protect_remote" },
      { kind: "strategic_role", role: "tax_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c42",
      setId: "maintenance-window",
      collectorNumber: "MW-C42",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
