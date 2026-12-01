import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(674),
    title: "Records Vault",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action: Draw 2 cards, then discard 1 card from HQ.\n\nOverload: After a successful HQ run, before the first access: Put 1 or 2 HQ cards facedown on the bottom of R&D in your chosen order, then draw that many cards.\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_corp_draw_then_discard",
        ),
        actionLabel: "Draw 2, then discard 1",
      },
    ],
    localizations: {
      de: {
        title: "Aktentresor",
        rulesText:
          "1 Aktion: Ziehe 2 Karten, dann wirf 1 Karte aus HQ ab.\n\nÜberlastung: Nach einem erfolgreichen HQ-Run, vor dem ersten Zugriff: Lege 1 oder 2 HQ-Karten verdeckt in gewählter Reihenfolge unter R&D und ziehe ebenso viele Karten.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_corp_draw_then_discard",
            ),
            actionLabel: "Ziehe 2, dann wirf 1 ab",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c19",
        note: "Revision 41d17fde-2a4f-4201-8683-d587966990b2",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c19:5504f227667e1eabbc30240ff7dde4c35f9ff52d43fc6f53f5cb984d01cee9e6",
      },
    ],
  },
  engine: {
    successfulRunFollowups: [
      {
        capabilityKey: capabilityKey(
          "successful_run_followups_corp_hq_bottom_then_draw",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_hq_bottom_then_draw",
        timing: "after_successful_run_before_first_access",
        server: "hq",
        min: 1,
        max: 2,
        ordering: "chosen_order",
        cost: {
          kind: "enter_maintenance",
        },
        visibility: "hidden_info_barrier",
      },
    ],
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    maintenance: {
      repair: {
        actions: 1,
        credits: 2,
        timing: "owner_main_outside_run",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_corp_draw_then_discard",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "corp_draw_then_discard",
            drawCount: 2,
            discardCount: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    unique: {
      kind: "unique_by_title",
      controller: "corp",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c19",
      setId: "maintenance-window",
      collectorNumber: "MW-C19",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
