import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(323),
    title: "Social Engineering",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText: "“If you’re counting, you’re not looking.”",
    rulesText:
      "Hide at least 2 of your credits. The Corp guesses how many. If correct, lose those credits. Otherwise choose a fort and a piece of ice on it. Run that fort, automatically passing that ice.",
    localizations: {
      fr: {
        title: "Ingénierie sociale",
        flavorText: "« Qui compte ne regarde pas. »",
        rulesText:
          "Cachez au moins 2 de vos crédits. La Corpo en devine le nombre. Si elle trouve le bon nombre, perdez ces crédits. Sinon, choisissez un fort et une glace installée sur ce fort. Effectuez un piratage de ce fort en franchissant automatiquement cette glace.",
      },
      de: {
        title: "Social Engineering",
        flavorText: "„Wer zählt, schaut weg.“",
        rulesText:
          "Verstecke mindestens 2 deiner Credits. Die Korp rät ihre Anzahl. Rät sie richtig, verliere diese Credits. Sonst wähle ein Fort und ein ICE darauf. Führe dort einen Run durch und passiere dieses ICE automatisch.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_111_social-engineering",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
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
    hiddenReplacementLongtail: {
      capabilityKey: capabilityKey(
        "hidden_replacement_longtail_secret_spend_guess_then_targeted_bypass_run",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "secret_spend_guess_then_targeted_bypass_run",
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "run_pressure",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "runner.run_event_tempo",
      },
      {
        kind: "risk_interpretation",
        risk: "credit_reserve_cost",
        severity: "high",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "hidden_replacement_longtail_secret_spend_guess_then_targeted_bypass_run",
        ),
        annotations: [
          {
            kind: "target_preference",
            purpose: "bypass_chosen_ice",
            preferences: [
              "known_or_rezzed_ice",
              "blocks_relevant_run_path",
              "high_break_cost_without_bonus",
            ],
            avoid: ["insufficient_post_payment_reserve"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_111_social-engineering",
      setId: "originalset-v1",
      collectorNumber: "111",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
