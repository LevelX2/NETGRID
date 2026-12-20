import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1239),
    title: "Recall Container",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_gain_credits",
        ),
        actionLabel: "Gain 2 credits",
      },
    ],
    rulesText:
      "When the Runner accesses this installed card and has installed hardware, you may pay 2 credits, even if this card is unrezzed. If you do, the Runner must trash 1 installed hardware of their choice that they control.\n\n1 action + trash this card: Gain 2 credits.",
    localizations: {
      fr: {
        title: "Conteneur de rappel",
        rulesText:
          "Lorsque le Runner accède à cette carte installée et qu’il contrôle du matériel installé, vous pouvez payer 2 crédits, même si cette carte n’est pas rezzée. Si vous le faites, le Runner doit effacer 1 carte Matériel installée de son choix parmi celles qu’il contrôle.\n\n1 action + effacer cette carte : gagnez 2 crédits.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_corp_main_gain_credits"),
            actionLabel: "Gagner 2 crédits",
          },
        ],
      },
      de: {
        title: "Rückrufcontainer",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_gain_credits",
            ),
            actionLabel: "Erhalte 2 Credits",
          },
        ],
        rulesText:
          "Wenn der Runner auf diese installierte Karte zugreift und installierte Hardware hat, darfst du 2 Credits bezahlen, auch wenn diese Karte ungerezzt ist. Falls du bezahlst, muss der Runner 1 eigene installierte Hardware seiner Wahl trashen.\n\n1 Aktion + trashe diese Karte: Erhalte 2 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-03875356-e0da-4d2a-835c-e099174471a9:6978961de814c6e024100b099d1d99506823d6267941162fd507ac5202029f0c",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["ambush"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 1,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    accessEffects: [
      {
        capabilityKey: capabilityKey("installed_access_paid_hardware_trash"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        installedSourceActivation: "any_rez_state",
        condition: { kind: "runner_has_installed_cards", target: "hardware" },
        cost: { kind: "corp_may_pay_credits", amount: 2 },
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "trash_installed_runner_cards",
            target: "hardware",
            amount: 1,
            chooser: "runner",
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_gain_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "trash_source", amount: 1 },
        ],
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "remote_asset_economy" },
      { kind: "strategy_anchor", strategyKey: "corp.ambush_bluff" },
      {
        kind: "line_support",
        lineKey: "corp.ambush_bluff",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ambush_bluff",
        role: "punish_payoff",
        roleDetail: "access_hardware_trash_payoff",
        confidence: "medium",
        rationale:
          "Installed access threatens the Runner's cheapest own hardware; the Corp compares that sacrifice with the optional payment.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.asset_economy",
        role: "enabler",
        roleDetail: "one_use_installed_credit_conversion",
        confidence: "medium",
        rationale:
          "An active source can be recycled for a fixed credit payout. Installation, rez and the lost source are separate setup and consumption costs.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c67",
      setId: "maintenance-window",
      collectorNumber: "MW-C67",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
