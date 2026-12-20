import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(386),
    title: "Rigged Investments",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put [12] from the bank on Rigged Investments when it is installed.\n\nAt the start of each of your turns, take [1] from Rigged Investments.\n\nWhen all the bits have been removed, trash Rigged Investments.",
    localizations: {
      fr: {
        title: "Placements truqués",
        rulesText:
          "À l’installation, placez [12] de la banque sur Placements truqués.\n\nAu début de chacun de vos tours, prenez [1] sur Placements truqués.\n\nLorsqu’il n’y a plus de crédits sur Placements truqués, effacez cette carte.",
      },
      de: {
        title: "Manipulierte Anlagen",
        rulesText:
          "Lege beim Installieren [12] aus der Bank darauf.\n\nNimm zu Beginn jedes deiner Züge [1] davon.\n\nSind alle Credits entfernt, trashe diese Karte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_174_rigged-investments",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 4,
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
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 12,
          visibility: "public",
        },
      ],
      start_of_runner_turn: [
        {
          condition: {
            kind: "source_has_hosted_credits",
          },
          effects: [
            {
              kind: "take_hosted_credits",
              source: "source",
              recipient: "controller",
              amount: 1,
              mode: "up_to_amount_if_available",
              visibility: "public",
            },
            {
              kind: "trash_source_when_empty",
              source: "source",
              visibility: "public",
            },
          ],
        },
      ],
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_economy",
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
        risk: "slow_payback",
        severity: "high",
      },
      {
        kind: "risk_interpretation",
        risk: "resource_trash_before_break_even",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "liquidity_delay",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_174_rigged-investments",
      setId: "originalset-v1",
      collectorNumber: "174",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
