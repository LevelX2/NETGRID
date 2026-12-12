import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1227),
    title: "North Quay Leasing",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When you rez North Quay Leasing, put 9 credits from the bank on this card.\nAt the start of your turn, take up to 3 credits from this card into your credit pool.\nWhen no credits remain on North Quay Leasing, trash this card.",
    localizations: {
      de: {
        title: "Nordkai Leasing",
        rulesText:
          "Wenn du Nordkai Leasing rezzt, lege 9 Credits aus der Bank auf diese Karte.\nZu Beginn deines Zuges nimm bis zu 3 Credits von dieser Karte in deinen Creditvorrat.\nWenn keine Credits mehr auf Nordkai Leasing liegen, trashe diese Karte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-a334063f-f912-4696-a865-f3193666df36:d5b9d4eec180b99fad374b552b5a4c63f8628708dd2a3dab8a7ca8750cce6178",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["transactions"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_rez: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 9,
          visibility: "public",
        },
      ],
      start_of_corp_turn: [
        {
          condition: { kind: "source_has_hosted_credits" },
          chooseHostedCreditAmount: true,
          effects: [
            {
              kind: "take_hosted_credits",
              source: "source",
              recipient: "controller",
              amount: 3,
              mode: "up_to_amount_if_available",
              visibility: "public",
            },
          ],
        },
      ],
    },
    // The reserve can only be withdrawn, never spent directly.
    restrictedHostedCreditSource: {
      counterType: "bit",
      usableFor: [],
      availability: "corp_rezzed_root",
      onEmpty: "trash_source",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "remote_asset_economy" },
      {
        kind: "strategy_support",
        strategyKey: "corp.asset_economy",
        role: "engine_anchor",
        roleDetail: "installed_economy_engine",
        confidence: "medium",
        rationale:
          "Finite, freely withdrawn start-of-turn income. Economy pays installation and rez before any later payout.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c61",
      setId: "maintenance-window",
      collectorNumber: "MW-C61",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
