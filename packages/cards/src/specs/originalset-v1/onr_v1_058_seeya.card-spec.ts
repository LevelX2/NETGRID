import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(270),
    title: "SeeYa",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "A, [1]: Expose an installed card.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_expose_installed_card",
        ),
        actionLabel: "Expose an installed Corp card",
      },
    ],
    localizations: {
      fr: {
        title: "À plus !",
        rulesText: "A, [1]: Exposez une carte installée.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_expose_installed_card",
            ),
            actionLabel: "Exposer une carte installée de la Corpo",
          },
        ],
      },
      de: {
        title: "Bis gleich",
        rulesText: "A, [1]: Exponiere eine installierte Karte.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_expose_installed_card",
            ),
            actionLabel: "Installierte Korp-Karte exponieren",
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
        reference: "onr_v1_058_seeya",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["detection"],
      numeric: {
        installCost: 3,
        memoryCost: 1,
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
          "abilities_activated_runner_main_expose_installed_card",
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
            kind: "expose_installed_card",
            target: "chosen_installed_corp_card",
            scope: "any_installed",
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
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "contest_remote",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_expose_installed_card",
        ),
        annotations: [
          {
            kind: "target_preference",
            purpose: "expose_installed_card",
            preferences: [
              "unknown_or_unrezzed_corp_card",
              "server_relevant_to_current_plan",
            ],
            avoid: [
              "already_known_or_rezzed_card",
              "low_information_value_target",
            ],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_058_seeya",
      setId: "originalset-v1",
      collectorNumber: "058",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
