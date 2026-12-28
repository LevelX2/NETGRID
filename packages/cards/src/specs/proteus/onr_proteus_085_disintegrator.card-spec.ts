import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(143),
    title: "Disintegrator",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“The lock’s gone. So’s the door.”",
    rulesText:
      "[2]: Derez a piece of ice and end your run. Use this ability only when you have just broken all the subroutines of that piece of ice and have successfully passed it.",
    localizations: {
      fr: {
        title: "Désintégrateur",
        flavorText: "« La serrure a disparu. La porte aussi. »",
        rulesText:
          "[2]: Dérezzez une glace et mettez fin à votre piratage. N’utilisez cette capacité que si vous venez de neutraliser toutes les routines de cette glace et de la franchir avec succès.",
      },
      de: {
        title: "Desintegrator",
        flavorText: "„Das Schloss ist weg. Die Tür auch.“",
        rulesText:
          "[2]: Derezze ein ICE und beende den Run. Nur unmittelbar nachdem du sämtliche Subroutinen dieses ICE gebrochen und es erfolgreich passiert hast.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_085_disintegrator",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: [],
      numeric: {
        installCost: 6,
        memoryCost: 2,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("post_pass_derez_fully_broken_ice_end_run"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "derez_fully_broken_passed_ice_and_end_run",
      cost: {
        kind: "credit",
        amount: 2,
      },
      timing: "after_passing_fully_broken_ice",
      target: "that_ice",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "ice_control",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_085_disintegrator",
      setId: "proteus",
      collectorNumber: "P085",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
