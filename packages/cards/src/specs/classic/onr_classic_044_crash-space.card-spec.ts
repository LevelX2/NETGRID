import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(48),
    title: "Crash Space",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain [1] at the start of each of your turns.\n\nAll trace attempts automatically succeed and give you a tag in addition to their other effects.\n\nWhen this leaves play, lose [2].\n\nA: Trash this card.\n\n(Only one unique card of each name may be in play. Trash all but one.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("trash_source_action"),
        actionLabel: "Trash",
      },
    ],
    localizations: {
      fr: {
        title: "Piaule de secours",
        rulesText:
          "Gagnez [1] au début de chacun de vos tours.\n\nToutes les tentatives de Trace réussissent automatiquement et vous donnent un tag en plus de leurs autres effets.\n\nQuand Piaule de secours quitte le jeu, perdez [2].\n\nA: Effacez cette carte.\n\n(Une seule carte unique de chaque nom peut être en jeu. Effacez tous les exemplaires sauf un.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_source_action"),
            actionLabel: "Effacer",
          },
        ],
      },
      de: {
        title: "Absteige",
        rulesText:
          "Erhalte zu Beginn jedes deiner Züge [1].\n\nAlle Trace-Versuche sind automatisch erfolgreich und geben dir zusätzlich zu ihren anderen Folgen einen Tag.\n\nVerlässt diese Karte das Spiel, verliere [2].\n\nA: Trashe diese Karte.\n\n(Nur eine einzigartige Karte je Name im Spiel. Bei mehreren: Trashe alle bis auf eine.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_source_action"),
            actionLabel: "Trashen",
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
        reference: "onr_classic_044_crash-space",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["unique"],
      numeric: {
        installCost: 2,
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
    unique: {
      kind: "unique_by_title",
      controller: "runner",
    },
    lifecycle: {
      start_of_runner_turn: [
        {
          effects: [
            {
              kind: "gain_credits",
              recipient: "runner",
              amount: 1,
              visibility: "public",
            },
          ],
        },
      ],
      on_leave_play: [
        {
          kind: "lose_credits",
          recipient: "runner",
          amount: 2,
          visibility: "public",
        },
      ],
    },
    abilities: [
      {
        capabilityKey: capabilityKey("trash_source_action"),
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
            kind: "trash_source",
            visibility: "public",
          },
        ],
      },
    ],
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("trace_auto_success_add_tag"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "trace_attempts_auto_success_add_tag",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "find_economy",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "high",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "medium",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("trash_source_action"),
        annotations: [
          { kind: "plan_owner", owner: "runner.resource_lifecycle" },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_044_crash-space",
      setId: "classic",
      collectorNumber: "C044",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
