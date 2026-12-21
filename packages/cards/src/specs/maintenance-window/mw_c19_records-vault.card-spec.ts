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
      "When the Runner accesses this installed card, you may pay 2 credits, even if it is unrezzed. If you do, give the Runner 2 tags.\n\nOverload: On HQ run success, before first access: Put up to 2 HQ cards facedown on the bottom of R&D in any order. Draw that many.\n\nMaintenance: 1 action + 2 credits: Remove the overload counter.\n\n(Overload: Put 1 overload counter on this card; no active abilities.)",
    localizations: {
      fr: {
        title: "Coffre des registres",
        rulesText:
          "Lorsque le Runner accède à cette carte installée, même non rezzée, vous pouvez payer 2 crédits pour lui donner 2 tags.\n\nSurcharge : Lors d’un piratage réussi du HQ, avant le premier accès : Placez jusqu’à 2 cartes du HQ face cachée sous la R&D, dans l’ordre de votre choix. Piochez-en autant.\n\nMaintenance : 1 action + 2 crédits : Retirez le pion Surcharge.\n\n(Surcharge : 1 pion Surcharge sur cette carte ; aucune capacité active.)",
      },
      de: {
        title: "Aktentresor",
        rulesText:
          "Wenn der Runner auf diese installierte Karte zugreift, darfst du 2 Credits bezahlen, auch wenn sie ungerezzt ist. Falls du bezahlst, erhält der Runner 2 Tags.\n\nÜberlastung: HQ-Run erfolgreich, vor dem 1. Zugriff: Lege bis zu 2 HQ-Karten verdeckt unter F&E, Reihenfolge frei. Ziehe so viele.\n\nWartung: 1 Aktion + 2 Credits: Entferne den Überlastungsmarker.\n\n(Überlastung: 1 Überlastungsmarker auf diese Karte; keine aktiven Fähigkeiten.)",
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
        min: 0,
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
      subtypes: ["node", "ambush"],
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
    accessEffects: [
      {
        capabilityKey: capabilityKey("installed_access_paid_tags"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        installedSourceActivation: "any_rez_state",
        cost: { kind: "corp_may_pay_credits", amount: 2 },
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "add_tags",
            recipient: "runner",
            amount: 2,
            visibility: "public",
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
