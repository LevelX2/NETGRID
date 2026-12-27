import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(103),
    title: "Washed-Up Solo Construct",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText:
      "“Used to take some convincing.\nNow it just takes a little change.”",
    rulesText:
      "*Trash a program unless Runner pays [1].\n\nGain [3] when you rez Washed-Up Solo Construct.",
    localizations: {
      fr: {
        title: "Réplique d’un solo déchu",
        flavorText:
          "« Avant, il fallait me convaincre.\nMaintenant, il suffit d’une pièce. »",
        rulesText:
          "*Effacez un programme, sauf si le Runner paie [1].\n\nGagnez [3] lorsque vous rezzez Réplique d’un solo déchu.",
      },
      de: {
        title: "Ausgedientes Solo-Konstrukt",
        flavorText:
          "„Früher musste man mich überreden.\nHeute reicht Kleingeld.“",
        rulesText:
          "*Trashe ein Programm, außer der Runner zahlt [1].\n\nBeim Rezzen von Washed-Up Solo Construct erhältst du [3].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_045_washed-up-solo-construct",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["killer", "sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 0,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "subroutine_trash_program_unless_runner_pays_one",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trash_program_unless_runner_pays",
        amount: 1,
      },
    ],
    lifecycle: {
      on_rez: [
        {
          kind: "gain_credits",
          recipient: "corp",
          amount: 3,
          visibility: "public",
        },
      ],
    },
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
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_045_washed-up-solo-construct",
      setId: "proteus",
      collectorNumber: "P045",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
