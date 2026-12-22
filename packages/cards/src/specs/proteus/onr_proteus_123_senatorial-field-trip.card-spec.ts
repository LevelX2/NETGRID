import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(181),
    title: "Senatorial Field Trip",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if the Corp rezzed a piece of Black Ice this turn. The Corp either derezzes that piece of ice or receives 2 Bad Publicity points. \n\n(At 7 Bad Publicity, the Corp loses even if it meets victory conditions simultaneously.)",
    localizations: {
      fr: {
        title: "Visite de terrain du Sénat",
        rulesText:
          "Ne jouez cette carte que si la Corpo a rezzé une glace noire ce tour-ci.\n\nLa Corpo dérezze cette glace\nou reçoit 2 points de mauvaise publicité.\n\n(À 7 points de mauvaise publicité, la Corpo perd, même si elle remplit en même temps ses conditions de victoire.)",
      },
      de: {
        title: "Senatoren auf Ortstermin",
        rulesText:
          "Nur nachdem die Korp in diesem Zug ein Black ICE gerezzt hat. Sie derezzt dieses ICE oder erhält 2 Schlechte Publicity.\n\n(Ab 7 Schlechter Publicity verliert die Korp, auch bei gleichzeitigem Erfüllen anderer Siegbedingungen.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_123_senatorial-field-trip",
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
        credits: 1,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "on_play_derez_last_black_ice_or_bad_publicity",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "corp_rezzed_black_ice_this_turn",
        },
        effects: [
          {
            kind: "corp_choice_derez_last_rezzed_black_ice_or_bad_publicity",
            badPublicity: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "ice_control" },
      { kind: "plan_role", role: "bad_publicity_pressure" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_123_senatorial-field-trip",
      setId: "proteus",
      collectorNumber: "P123",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
