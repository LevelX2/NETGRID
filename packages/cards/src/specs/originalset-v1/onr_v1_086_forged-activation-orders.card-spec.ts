import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(298),
    title: "Forged Activation Orders",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose an unrezzed piece of ice. The Corp either rezzes that piece of ice or trashes it.",
    localizations: {
      fr: {
        title: "Faux ordres d’activation",
        rulesText:
          "Choisissez une glace non rezzée. La Corpo doit la rezzer ou l’effacer.",
      },
      de: {
        title: "Gefälschte Startbefehle",
        rulesText:
          "Wähle ein ungerezztes ICE.\nDie Korp rezzt dieses ICE oder trasht es.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_086_forged-activation-orders",
      },
      {
        source: "project_ruling",
        reference:
          "docs/source/Netrunner Errata 1.70.md#Forged Activation Orders",
        note: "The April 21, 1997 erratum restricts the target to unrezzed ice.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sabotage"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: {
        kind: "fixed",
        credits: 1,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_on_play_corp_choice_rez_or_trash_ice",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "corp_choice_rez_or_trash_ice",
            target: "chosen_installed_ice",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "target_preference",
        purpose: "choose_publicly_assessable_ice_for_rez_or_trash_pressure",
        preferences: [
          "known_or_rezzed_ice",
          "high_rez_cost_tax",
          "server_relevant_to_current_plan",
        ],
        avoid: ["hidden_info_dependent_choice", "irrelevant_server_ice"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_086_forged-activation-orders",
      setId: "originalset-v1",
      collectorNumber: "086",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
