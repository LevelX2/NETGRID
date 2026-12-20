import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

/** Isolated authoring source; activated only by the named native test adapter. */
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(645),
    title: "Mongoose",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Trash an installed program controlled by the Runner unless the Runner pays 2 credits.",
    flavorText: "First the rustle. Then the empty socket.",
    localizations: {
      fr: {
        title: "Mangouste",
        rulesText:
          "→ Effacez un programme installé contrôlé par le Runner, sauf s’il paie 2 crédits.",
        flavorText: "D’abord le bruissement. Puis la prise vide.",
      },
      de: {
        title: "Mungo",
        rulesText:
          "→ Trashe ein installiertes Programm des Runners, es sei denn, der Runner zahlt 2 Credits.",
        flavorText: "Erst das Rascheln. Dann die leere Buchse.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c08:9ddb5a3e0f55e0946216521ebf8a8a56cfcc40754f652b561ea8cf943c135bc0",
        note: "Canonical revision 2e762d24-9c1a-4d9b-af79-022c9844e889.",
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
        rezCost: 2,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 2 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "subroutine_trash_program_unless_runner_pays",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trash_program_unless_runner_pays",
        amount: 2,
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      { kind: "strategic_role", role: "tax_tool" },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_c08_mongoose_prototype",
      setId: "maintenance-window",
      collectorNumber: "MW-C08",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
