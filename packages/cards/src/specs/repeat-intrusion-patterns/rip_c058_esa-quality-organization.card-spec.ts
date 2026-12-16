import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const qualityToCredit = capabilityKey(
  "abilities_activated_corp_quality_counter_credit",
);

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1158),
    title: "ESA Quality Organization",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Place a quality counter on ESA Quality Organization when it is rezzed. If you use the counter, replace it at the start of your next turn.\n\nQuality counter: Gain [1].",
    capabilityText: [
      {
        capabilityKey: qualityToCredit,
        actionLabel: "Spend a quality counter: gain 1 credit",
      },
    ],
    localizations: {
      de: {
        title: "ESA-Qualitätsorganisation",
        rulesText:
          "Lege beim Rezzen dieser Node einen Qualitätsmarker darauf. Verwendest du den Marker, ersetze ihn zu Beginn deines nächsten Zuges.\n\nQualitätsmarker: Erhalte [1].",
        capabilityText: [
          {
            capabilityKey: qualityToCredit,
            actionLabel: "Qualitätsmarker ausgeben: 1 Credit erhalten",
          },
        ],
      },
      fr: {
        title: "Organisation qualité ESA",
        rulesText:
          "Placez un marqueur qualité sur ce nœud quand il est activé. Si vous utilisez ce marqueur, remplacez-le au début de votre prochain tour.\n\nMarqueur qualité : gagnez [1].",
        capabilityText: [
          {
            capabilityKey: qualityToCredit,
            actionLabel: "Dépenser un marqueur qualité : gagner 1 crédit",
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
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c058--esa-qualitätsorganisation--esa-quality-organization",
        note: "RIP-C058; Original-PDF S. 8 Zeile 1 Spalte 2. Kein Klick zur Umwandlung. Bezahlt als öffentlicher Gegenwert in den allgemeinen Kreditpool. Nur der verbrauchte Marker wird zum nächsten Korp-Zug ersetzt.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_rez: [
        {
          kind: "add_counters_to_source",
          counterType: "quality",
          amount: 1,
          visibility: "public",
        },
      ],
    },
    corpUtility: {
      capabilityKey: capabilityKey(
        "corp_utility_recurring_liquid_counter_pool",
      ),
      addressability: ["plan", "quote", "debug"],
      kind: "recurring_liquid_counter_pool",
      counterType: "quality",
      visibility: "public",
    },
    abilities: [
      {
        capabilityKey: qualityToCredit,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_paid",
        additionalTimings: [{ timing: "corp_during_run" }],
        costs: [
          {
            kind: "source_counter",
            counterType: "quality",
            amount: 1,
            source: "source",
          },
        ],
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "remote_asset_economy" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c058",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C058",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
