import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(187),
    title: "Back Door to Netwatch",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[3], [T]: Cancel a successful trace’s effect. If it would have any effect other than or in addition to giving you tags, give the Corp 1 Bad Publicity point.\n\n(Hidden resources are installed face down and enter the heap face up. With 7 or more Bad Publicity points, the Corp loses even if it also meets victory conditions.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("trace_success_cancel_window"),
        actionLabel: "Cancel a successful trace’s effect",
      },
    ],
    localizations: {
      fr: {
        title: "Porte dérobée de Netwatch",
        rulesText:
          "[3], [T] : annulez l’effet d’une Trace réussie. Si cet effet devait produire un autre résultat que l’attribution de tags, seul ou en plus des tags, donnez 1 point de mauvaise publicité à la Corpo.\n\n(Les ressources cachées sont installées face cachée et arrivent dans le tas face visible. Avec 7 points de mauvaise publicité ou plus, la Corpo perd même si elle remplit aussi ses conditions de victoire.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trace_success_cancel_window"),
            actionLabel: "Annuler l’effet d’une Trace réussie",
          },
        ],
      },
      de: {
        title: "Hintertür zu Netwatch",
        rulesText:
          "[3], [T]: Hebe die Wirkung eines erfolgreichen Traces auf. Hätte er andere oder zusätzliche Folgen als Tags, erhält die Korp 1 Bad-Publicity-Punkt.\n\n(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt. Mit mindestens 7 Bad-Publicity-Punkten verliert die Korp auch bei gleichzeitig erfüllten Siegbedingungen.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trace_success_cancel_window"),
            actionLabel: "Wirkung eines erfolgreichen Traces aufheben",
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
        reference: "onr_proteus_129_back-door-to-netwatch",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["bad_publicity", "hidden"],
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
    abilities: [
      {
        capabilityKey: capabilityKey("trace_success_cancel_window"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "trace_success_cancel_window",
        costs: [
          {
            kind: "credit",
            amount: 3,
          },
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "cancel_successful_trace_effect",
            visibility: "hidden_info_barrier",
          },
          {
            kind: "add_bad_publicity_if_cancelled_trace_has_non_tag_effect",
            amount: 1,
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
        role: "trace_defense",
      },
      {
        kind: "plan_role",
        role: "avoid_traces",
      },
      {
        kind: "risk_interpretation",
        risk: "one_shot_trace_cancel_source",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_129_back-door-to-netwatch",
      setId: "proteus",
      collectorNumber: "P129",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
