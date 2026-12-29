import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(86),
    title: "Lesser Arcana",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“One moment. I’m reshuffling the wall.”",
    rulesText:
      "*End the run.\n\nWhen you rez Lesser Arcana, you may pay 1 credit, above the rez cost, to make it a wall instead of a sentry.",
    localizations: {
      fr: {
        title: "Arcanes mineurs",
        flavorText: "« Un instant. Je rebats le mur. »",
        rulesText:
          "*Mettez fin au piratage.\n\nLorsque vous rezzez Arcanes mineurs, vous pouvez payer 1 crédit en plus du coût de rez pour en faire un Mur au lieu d’une Sentinelle.",
      },
      de: {
        title: "Kleine Arkana",
        flavorText: "„Einen Augenblick. Ich mische die Mauer neu.“",
        rulesText:
          "*Beende den Run.\n\nBeim Rezzen von Lesser Arcana darfst du zusätzlich 1 Credit zahlen. Dann ist es eine Wall statt eines Sentrys.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_028_lesser-arcana",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 7,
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
      capabilityKey: capabilityKey("rez_as_sentry_or_wall"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "alternate_subtype",
      additionalCost: 1,
      baseSubtypes: ["sentry"],
      alternateSubtypes: ["wall"],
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
        purpose: "choose_sentry_or_wall_rez_mode",
        preferences: [
          "use_choice_option_with_visible_board_payoff",
          "prefer_option_relevant_to_current_run_path",
          "type_missing_in_current_rig",
        ],
        avoid: ["option_with_no_visible_current_payoff"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_028_lesser-arcana",
      setId: "proteus",
      collectorNumber: "P028",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
