import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(726),
    title: "Direction-Finding Hub",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("gain_two_credits"),
        actionLabel: "Gain 2 credits",
      },
      {
        capabilityKey: capabilityKey("overload_trace_base_strength"),
        actionLabel: "Overload for +3 trace base strength",
      },
    ],
    rulesText:
      "1 action: Gain 2 credits.\n\nOverload: When you initiate a trace, before payments: Increase its base strength by 3 for that trace.\n\nMaintenance: 1 action + 1 credit.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    localizations: {
      fr: {
        title: "Centre de radiogoniométrie",
        rulesText:
          "1 action : gagnez 2 crédits.\n\nSurcharge : lorsque vous lancez une Trace, avant les paiements, augmentez sa force de base de 3 pour cette Trace.\n\nMaintenance : 1 action + 1 crédit.\n\n(Surcharge : placez 1 pion Surcharge sur cette carte ; aucune capacité active.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("gain_two_credits"),
            actionLabel: "Gagner 2 crédits",
          },
          {
            capabilityKey: capabilityKey("overload_trace_base_strength"),
            actionLabel: "Surcharger pour augmenter de 3 la force de base de la Trace",
          },
        ],
      },
      de: {
        title: "Peilzentrale",
        capabilityText: [
          {
            capabilityKey: capabilityKey("gain_two_credits"),
            actionLabel: "Erhalte 2 Credits",
          },
          {
            capabilityKey: capabilityKey("overload_trace_base_strength"),
            actionLabel: "Überlastung für +3 Basisstärke beim Aufspürversuch",
          },
        ],
        rulesText:
          "1 Aktion: Erhalte 2 Credits.\n\nÜberlastung: Zu Beginn eines von dir gestarteten Aufspürversuchs, vor den Zahlungen: Erhöhe die Basisstärke dieses Aufspürversuchs um 3.\n\nWartung: 1 Aktion + 1 Credit.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      { source: "card_text", reference: "card:mw-c55" },
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-667e22e4-b07c-4f4e-8138-02ae83146ed9:858303b817f612326d2784ebe88bcfd34d391e544f8509eed96284b9e0fd56f1",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    maintenance: {
      repair: { actions: 1, credits: 1, timing: "owner_main_outside_run" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("gain_two_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "gain_credits",
            recipient: "controller",
            amount: 2,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey("overload_trace_base_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "trace_start_window",
        costs: [{ kind: "enter_maintenance", amount: 1 }],
        effects: [
          {
            kind: "increase_trace_base_strength",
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
      { kind: "plan_role", role: "gain_credits" },
      { kind: "plan_role", role: "remote_asset_economy" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c55",
      setId: "maintenance-window",
      collectorNumber: "MW-C55",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
