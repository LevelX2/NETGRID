import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(723),
    title: "Sealed Shipment",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When the Runner accesses this installed node, you may pay 2 credits to do 3 net damage to the Runner, even if this node is unrezzed.\n\n1 action + trash this node: Draw 3 cards.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_draw_cards",
        ),
        actionLabel: "Draw 3 cards",
      },
    ],
    localizations: {
      fr: {
        title: "Cargaison scellée",
        rulesText:
          "Lorsque le Runner accède à ce nœud de données installé, vous pouvez payer 2 crédits pour lui infliger 3 points de dégâts réseau, même si ce nœud n’est pas rezzé.\n\n1 action + effacez ce nœud : piochez 3 cartes.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_corp_main_draw_cards"),
            actionLabel: "Piocher 3 cartes",
          },
        ],
      },
      de: {
        title: "Versiegelte Lieferung",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_draw_cards",
            ),
            actionLabel: "Ziehe 3 Karten",
          },
        ],
        rulesText:
          "Wenn der Runner auf diesen installierten Datenknoten zugreift, darfst du 2 Credits bezahlen, um ihm 3 Netzwerkschaden zuzufügen, auch wenn der Datenknoten ungerezzt ist.\n\n1 Aktion + trashe diesen Datenknoten: Ziehe 3 Karten.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-a8173412-cc4a-4b2a-86e9-4228ca9a2cbd:dac31826c6990457e3a10aef962ec0bba37e35a19e75e6e2262906d40d94052d",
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
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    accessEffects: [
      {
        capabilityKey: capabilityKey("installed_access_paid_net_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        installedSourceActivation: "any_rez_state",
        cost: { kind: "corp_may_pay_credits", amount: 2 },
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage",
            recipient: "runner",
            damageType: "net",
            amount: 3,
            preventable: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_draw_cards",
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
            kind: "draw_cards",
            recipient: "controller",
            amount: 3,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "remote_asset_trap" },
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
        roleDetail: "access_net_damage_payoff",
        confidence: "high",
        rationale:
          "An installed shipment threatens paid net damage on access. Using its draw ability consumes the concealed threat.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c52",
      setId: "maintenance-window",
      collectorNumber: "MW-C52",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
