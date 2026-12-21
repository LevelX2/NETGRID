import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(183),
    title: "Subliminal Corruption",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run. Give the Corp 1 Bad Publicity point for each advertisement you trash during the run. \n\n(At 7 Bad Publicity, the Corp loses even if it meets victory conditions simultaneously.)",
    localizations: {
      fr: {
        title: "Corruption subliminale",
        rulesText:
          "Effectuez un piratage. Donnez à la Corpo 1 point de mauvaise publicité par carte Publicité que vous effacez pendant ce piratage.\n\n(À 7 points de mauvaise publicité, la Corpo perd, même si elle remplit en même temps ses conditions de victoire.)",
      },
      de: {
        title: "Unterschwellige Korruption",
        rulesText:
          "Führe einen Run durch. Gib der Korp 1 Schlechte Publicity je dabei getrashter Werbung.\n\n(Ab 7 Schlechter Publicity verliert die Korp, auch bei gleichzeitigem Erfüllen anderer Siegbedingungen.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_125_subliminal-corruption",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["bad_publicity"],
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
        credits: 2,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "on_play_run_with_advertisement_bad_publicity",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "chosen_server",
            },
            badPublicityRunAftermath: {
              kind: "trashed_card_subtype_during_run",
              badPublicityPerTrashedCardSubtype: {
                subtype: "advertisement",
                amount: 1,
              },
            },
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
        kind: "plan_role",
        role: "run_pressure",
      },
      {
        kind: "strategic_role",
        role: "punish_payoff",
      },
      {
        kind: "target_preference",
        purpose: "maximize_advertisement_trash_during_run",
        preferences: ["current_run_path_relevance"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_125_subliminal-corruption",
      setId: "proteus",
      collectorNumber: "P125",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
