import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(377),
    title: "Junkyard BBS",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "A, [1]: Bring the top card from your heap into your hand.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_move_top_trash_to_grip",
        ),
        actionLabel: "Return the top heap card to your hand",
      },
    ],
    localizations: {
      fr: {
        title: "BBS de la casse",
        rulesText:
          "A, [1] : ajoutez à votre main la carte du dessus de votre tas.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_move_top_trash_to_grip",
            ),
            actionLabel: "Reprendre en main la carte du dessus du tas",
          },
        ],
      },
      de: {
        title: "Schrottplatz-BBS",
        rulesText:
          "A, [1]: Nimm die oberste Karte aus deiner Ablage auf die Hand.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_move_top_trash_to_grip",
            ),
            actionLabel: "Oberste Karte der Ablage auf die Hand nehmen",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_165_junkyard-bbs",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["bbs"],
      numeric: {
        installCost: 1,
        memoryCost: null,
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
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_move_top_trash_to_grip",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
          {
            kind: "credit",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "move_top_trash_to_grip",
            recipient: "runner",
            visibility: "hidden_info_barrier",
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
        role: "build_rig",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_165_junkyard-bbs",
      setId: "originalset-v1",
      collectorNumber: "165",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
