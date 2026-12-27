import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(260),
    title: "Poltergeist",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put [2] on Poltergeist when it is installed. Use these bits only to pay for trashing nodes. If you use any of these bits, replace them at the start of your next turn.",
    flavorText: "“Did that chair just quit?”",
    localizations: {
      fr: {
        title: "Poltergeist",
        rulesText:
          "Lorsque vous installez Poltergeist, placez-y [2]. N’utilisez ces crédits que pour payer l’effacement de nœuds. Si vous utilisez de ces crédits, reconstituez-les au début de votre prochain tour.",
        flavorText: "« La chaise vient de démissionner ? »",
      },
      de: {
        title: "Poltergeist",
        rulesText:
          "Lege beim Installieren [2] auf Poltergeist. Nutze sie nur, um Nodes zu trashen. Verwendete Credits werden zu Beginn deines nächsten Zuges aufgefüllt.",
        flavorText: "„Hat der Stuhl eben gekündigt?“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_048_poltergeist",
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
      recurringCredits: 2,
    },
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 2,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      capacity: 2,
      counterType: "bit",
      usableFor: ["trash_nodes"],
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
        role: "node_trash_credit_support",
      },
      {
        kind: "plan_role",
        role: "access_trash_support",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_048_poltergeist",
      setId: "originalset-v1",
      collectorNumber: "048",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
