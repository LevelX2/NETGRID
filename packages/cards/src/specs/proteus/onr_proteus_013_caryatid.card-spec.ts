import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(71),
    title: "Caryatid",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*End the run.\n\nWhen you rez Caryatid, you may pay [1], above the rez cost, to make it a code gate instead of a wall.",
    localizations: {
      fr: {
        title: "Cariatide",
        rulesText:
          "*Mettez fin au piratage.\n\nLorsque vous rezzez « Cariatide », vous pouvez payer [1] en plus de son coût de rez pour en faire une Porte de code au lieu d’un Mur.",
      },
      de: {
        title: "Karyatide",
        rulesText:
          "*Beende den Run.\n\nBeim Rezzen von Caryatid darfst du zusätzlich [1] zahlen. Dann ist es ein Code Gate statt einer Wall.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_013_caryatid",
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
        rezCost: 7,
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
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("rez_as_wall_or_code_gate"),
        annotations: [
          {
            kind: "target_preference",
            purpose: "choose_ice_type_or_mode_from_legal_options",
            preferences: [
              "type_missing_in_current_rig",
              "type_blocking_relevant_run_path",
              "prefer_option_relevant_to_current_run_path",
            ],
            avoid: ["insufficient_post_payment_reserve"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_013_caryatid",
      setId: "proteus",
      collectorNumber: "P013",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
