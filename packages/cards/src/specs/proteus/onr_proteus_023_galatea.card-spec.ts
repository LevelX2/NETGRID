import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(81),
    title: "Galatea",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*End the run.\n\nWhen you rez Galatea, you may pay [1], above the rez cost, to make it a code gate instead of a wall.",
    localizations: {
      fr: {
        title: "Galatée",
        rulesText:
          "*Mettez fin au piratage.\n\nLorsque vous rezzez « Galatée », vous pouvez payer [1] en plus de son coût de rez pour en faire une Porte de code au lieu d’un Mur.",
      },
      de: {
        title: "Galatea",
        rulesText:
          "*Beende den Run.\n\nBeim Rezzen von Galatea darfst du zusätzlich [1] zahlen. Dann ist es ein Code Gate statt einer Wall.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_023_galatea",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["wall"],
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
        value: 4,
      },
    },
    variableRez: {
      capabilityKey: capabilityKey("rez_as_wall_or_code_gate"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "alternate_subtype",
      additionalCost: 1,
      baseSubtypes: ["wall"],
      alternateSubtypes: ["code_gate"],
      visibility: "public",
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_end_run"),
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
      {
        kind: "plan_role",
        role: "protect_remote",
      },
      {
        kind: "strategic_role",
        role: "defensive_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "target_preference",
        purpose: "choose_ice_type_or_mode_from_legal_options",
        preferences: [
          "use_choice_option_with_visible_board_payoff",
          "prefer_option_relevant_to_current_run_path",
          "type_with_known_problem_ice",
        ],
        avoid: ["option_with_no_visible_current_payoff"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_023_galatea",
      setId: "proteus",
      collectorNumber: "P023",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
