import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1216),
    title: "Return Channel",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You have +1 MU.\n\nWhen you install this card, put 2 credits from the bank on it.\n\nAt the start of each of your turns, replenish the credits on this card from the bank to 2.\n\nYou may spend these credits only to increase your link during traces.",
    localizations: {
      fr: {
        title: "Canal de retour",
        rulesText:
          "Vous avez +1 MU.\n\nLorsque vous installez cette carte, placez-y 2 crédits de la banque.\n\nAu début de chacun de vos tours, complétez les crédits sur cette carte jusqu’à 2 à partir de la banque.\n\nNe dépensez ces crédits que pour augmenter votre Lien pendant les Traces.",
      },
      de: {
        title: "Rückkanal",
        rulesText:
          "Du hast +1 MU.\n\nLege bei der Installation 2 Credits aus der Bank auf diese Karte.\n\nFülle zu Beginn jedes deiner Züge den Creditvorrat auf dieser Karte aus der Bank auf 2 auf.\n\nDu darfst diese Credits nur zum Erhöhen deines Links bei Aufspürversuchen ausgeben.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "mw_r55_return_channel" },
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-b23aba34-64c2-470a-b731-799bbfb2150e:46f62082d8799690a3e2fba6621752a1246db4c613d34d8a11819d5af362b9f2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      memoryLimitBonus: 1,
      recurringCredits: 2,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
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
      { kind: "plan_role", role: "memory_support" },
      { kind: "plan_role", role: "trace_bid_support" },
      { kind: "strategic_role", role: "support_tool" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r55",
      setId: "maintenance-window",
      collectorNumber: "MW-R55",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
