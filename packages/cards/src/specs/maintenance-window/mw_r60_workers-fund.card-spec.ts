import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const withdraw = capabilityKey(
  "abilities_activated_runner_main_take_hosted_credits",
);

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1222),
    title: "Workers' Fund",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you install this card, put 8 credits from the bank on it.\n1 action: Take up to 3 credits from this card and add them to your credit pool.\nWhen there are no credits left on this card, trash it.",
    flavorText: "“Leave some for the night shift.”",
    capabilityText: [{ capabilityKey: withdraw, actionLabel: "Take credits" }],
    localizations: {
      fr: {
        title: "Caisse des travailleurs",
        rulesText:
          "Lorsque vous installez cette carte, placez-y 8 crédits de la banque.\n1 action : Prenez jusqu’à 3 crédits sur cette carte et ajoutez-les à votre réserve.\nLorsqu’il ne reste plus de crédits sur cette carte, effacez-la.",
        flavorText: "« Laissez-en pour l’équipe de nuit. »",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_runner_main_take_hosted_credits"),
            actionLabel: "Prendre des crédits",
          },
        ],
      },
      de: {
        title: "Belegschaftskasse",
        rulesText:
          "Wenn du diese Karte installierst, lege 8 Credits aus der Bank auf sie.\n1 Aktion: Nimm bis zu 3 Credits von dieser Karte in deinen Creditvorrat.\nWenn keine Credits mehr auf dieser Karte liegen, trashe sie.",
        flavorText: "„Lass was für die Nachtschicht.“",
        capabilityText: [
          { capabilityKey: withdraw, actionLabel: "Credits nehmen" },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-6cb4fb45-13a9-43f4-86f4-7c968d693479:6f2c6c233dfe77e46fe63b33cbdd12d265d9af097898872e9657fa67da68e57b",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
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
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 8,
          visibility: "public",
        },
      ],
    },
    // No direct payment purpose: the reserve is converted only by its ability.
    restrictedHostedCreditSource: {
      counterType: "bit",
      usableFor: [],
      availability: "runner_installed",
      onEmpty: "trash_source",
    },
    abilities: [
      {
        capabilityKey: withdraw,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "action", amount: 1 }],
        condition: { kind: "source_has_hosted_credits" },
        effects: [
          {
            kind: "take_hosted_credits",
            source: "source",
            recipient: "controller",
            amount: 3,
            mode: "chosen_up_to_amount",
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
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "recover_economy" },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      { kind: "value_interpretation", axis: "economy", rating: "high" },
    ],
    capabilities: [
      {
        capabilityKey: withdraw,
        annotations: [
          {
            kind: "plan_owner",
            owner: "runner.credit_bank",
            route: "cash_out",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r60",
      setId: "maintenance-window",
      collectorNumber: "MW-R60",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
