import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(58),
    title: "Phone Freak",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put 3 credits from the bank on Phone Freak when it is installed. Use these bits only to pay for increasing your link. If you use any of these bits, replace them from the bank at the start of your next turn.",
    localizations: {
      fr: {
        title: "Pirate téléphonique",
        rulesText:
          "À l’installation, placez 3 crédits de la banque sur Pirate téléphonique. N’utilisez ces crédits que pour augmenter votre Link. Si vous en utilisez, remettez les crédits dépensés depuis la banque au début de votre prochain tour.",
      },
      de: {
        title: "Telefonfreak",
        rulesText:
          "Lege beim Installieren [3] aus der Bank auf Telefonfreak. Nutze sie nur zur Erhöhung deines Links. Verwendete Credits werden zu Beginn deines nächsten Zuges aus der Bank aufgefüllt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_054_phone-freak",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["connection"],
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
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 3,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      capacity: 3,
      counterType: "bit",
      usableFor: ["increase_link"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "rig_setup",
      },
      {
        kind: "plan_role",
        role: "trace_defense",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
      },
      {
        kind: "value_interpretation",
        axis: "economy",
        rating: "low",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "low",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "low",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_054_phone-freak",
      setId: "classic",
      collectorNumber: "C054",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
