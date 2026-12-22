import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(321),
    title: "Security Code WORM Chip",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if you made a successful run on HQ this turn.\nTrash a piece of unrezzed ice.",
    localizations: {
      fr: {
        title: "Puce WORM pour codes de sécurité",
        rulesText:
          "Ne jouez cette carte que si vous avez effectué un piratage réussi sur le HQ ce tour-ci.\nEffacez une glace non rezzée.",
      },
      de: {
        title: "Sicherheitscode auf WORM",
        rulesText:
          "Spiele diese Karte nur, wenn du in diesem Zug einen erfolgreichen Run auf HQ durchgeführt hast.\nTrashe ein ungerezztes ICE.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_109_security-code-worm-chip",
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
        credits: 0,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("abilities_on_play_trash_unrezzed_ice"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "runner_made_successful_run_on_server_this_turn",
          server: "hq",
        },
        effects: [
          {
            kind: "trash_unrezzed_ice",
            target: "chosen_unrezzed_ice",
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
        purpose: "unrezzed_ice_trash",
        preferences: ["relevant_server_ice", "blocks_relevant_run_path"],
        avoid: ["irrelevant_server_ice"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_109_security-code-worm-chip",
      setId: "originalset-v1",
      collectorNumber: "109",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
