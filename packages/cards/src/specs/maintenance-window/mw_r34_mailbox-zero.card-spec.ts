import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(689),
    title: "Mailbox Zero",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Your maximum hand size is increased by 1.\nOverload: 1 action: Draw 3 cards.\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: 1 overload counter on this card; no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_draw_cards",
        ),
        actionLabel: "Draw 3 cards",
      },
    ],
    localizations: {
      fr: {
        title: "Boîte de réception zéro",
        rulesText:
          "La taille maximale de votre main augmente de 1.\nSurcharge : 1 action : Piochez 3 cartes.\nMaintenance : 1 action + 2 crédits : Retirez le pion Surcharge.\n\n(Surcharge : 1 pion Surcharge sur cette carte ; aucune capacité active.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_runner_main_draw_cards"),
            actionLabel: "Piocher 3 cartes",
          },
        ],
      },
      de: {
        title: "Briefkasten Null",
        rulesText:
          "Deine maximale Handgröße ist um 1 erhöht.\nÜberlastung: 1 Aktion: Ziehe 3 Karten.\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_draw_cards",
            ),
            actionLabel: "Ziehe 3 Karten",
          },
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
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-56059b41-7721-4b5f-a198-87e2a12c2bc8:ac0c930c37023b2d10f11b237b20c578852128f19401715560f5f3496a2366e0",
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
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
    },
    modifiers: [
      {
        kind: "hand_size",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_draw_cards",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "enter_maintenance", amount: 1 },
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
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r34",
      setId: "maintenance-window",
      collectorNumber: "MW-R34",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
