import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(343),
    title: "Microtech Backup Drive",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When one or more installed programs would enter the heap at once, you may instead store any of them on this card in any order.\n\nWhen this card leaves play, trash all cards on it.\n\nA: Return the top stored card to your hand.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_move_top_hosted_program_to_grip",
        ),
        actionLabel: "Return the top stored program to your hand",
      },
    ],
    localizations: {
      fr: {
        title: "Disque de sauvegarde Microtech",
        rulesText:
          "Lorsqu’un ou plusieurs programmes installés devraient rejoindre le tas en même temps, vous pouvez à la place stocker tout ou partie de ces programmes sur cette carte, dans l’ordre de votre choix.\n\nLorsque cette carte quitte le jeu, effacez toutes les cartes qui s’y trouvent.\n\nA: Reprenez en main la carte stockée au sommet.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_move_top_hosted_program_to_grip",
            ),
            actionLabel: "Reprendre en main le programme stocké au sommet",
          },
        ],
      },
      de: {
        title: "Microtech-Sicherungslaufwerk",
        rulesText:
          "Würden ein oder mehrere installierte Programme gleichzeitig in die Ablage gelangen, darfst du stattdessen beliebig viele davon in beliebiger Reihenfolge auf diese Karte legen.\n\nVerlässt diese Karte das Spiel, trashe alle Karten darauf.\n\nA: Nimm die oberste Karte darauf auf die Hand.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_move_top_hosted_program_to_grip",
            ),
            actionLabel: "Oberstes gesichertes Programm auf die Hand nehmen",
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
        reference: "onr_v1_131_microtech-backup-drive",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 0,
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
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey(
        "runner_utility_longtail_replace_installed_program_trash_with_host_on_source",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "replace_installed_program_trash_with_host_on_source",
      visibility: "hidden_info_barrier",
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_move_top_hosted_program_to_grip",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "move_top_hosted_program_to_grip",
            recipient: "runner",
            host: "source",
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
        kind: "risk_interpretation",
        risk: "host_leaves_play_trashes_hosted_programs",
        severity: "high",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "runner_utility_longtail_replace_installed_program_trash_with_host_on_source",
        ),
        annotations: [
          {
            kind: "target_preference",
            purpose: "preserve_trashed_programs_for_ordered_recovery",
            preferences: [
              "best_cards_for_current_plan",
              "program_repairs_missing_coverage",
              "currently_used_breaker",
            ],
            avoid: ["low_value_program"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_131_microtech-backup-drive",
      setId: "originalset-v1",
      collectorNumber: "131",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
