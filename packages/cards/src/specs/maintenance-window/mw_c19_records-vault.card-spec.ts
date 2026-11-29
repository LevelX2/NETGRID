import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  "schemaVersion": "card-spec-v1",
  "identity": {
    "cardDefinitionId": cardDefinitionId(674),
    "title": "Records Vault",
    "side": "corp",
    "cardType": "asset"
  },
  "text": {
    "schemaVersion": "canonical-card-text-v1",
    "rulesText": "Action: Draw 2 cards, then discard 1 card from HQ.\n\nWhen a run on HQ is successful, before the first access of that run, you may choose one or two cards in HQ and put Records Vault into maintenance as a cost: Put the chosen cards facedown on the bottom of R&D in an order of your choice. Then draw that many cards.\n\nRepair — Only while Records Vault is installed and in maintenance, during your main phase outside a run: Spend an action and 2 credits: End its maintenance.",
    "capabilityText": [
      {
        "capabilityKey": capabilityKey("abilities_activated_corp_main_corp_draw_then_discard"),
        "actionLabel": "Draw 2, then discard 1"
      }
    ],
    "localizations": {
      "de": {
        "title": "Aktentresor",
        "rulesText": "Eine Aktion: Ziehe 2 Karten und wirf danach 1 Karte aus HQ ab.\n\nWenn ein Run auf HQ erfolgreich ist, vor dem ersten Zugriff dieses Runs, darfst du eine oder zwei Karten aus HQ wählen und Aktentresor als Kosten in Wartung versetzen: Lege die gewählten Karten verdeckt in einer Reihenfolge deiner Wahl unter R&D. Ziehe danach ebenso viele Karten.\n\nReparatur — Nur während Aktentresor installiert und in Wartung ist, in deinem Hauptzug außerhalb eines Runs: Eine Aktion und 2 Credits: Beende seine Wartung.",
        "capabilityText": [
          {
            "capabilityKey": capabilityKey("abilities_activated_corp_main_corp_draw_then_discard"),
            "actionLabel": "Ziehe 2, dann wirf 1 ab"
          }
        ]
      }
    }
  },
  "rules": {
    "schemaVersion": "card-rules-v1",
    "references": [
      {
        "source": "card_text",
        "reference": "card:mw-c19",
        "note": "Revision 41d17fde-2a4f-4201-8683-d587966990b2"
      },
      {
        "source": "project_ruling",
        "reference": "studio:card:mw-c19:5504f227667e1eabbc30240ff7dde4c35f9ff52d43fc6f53f5cb984d01cee9e6"
      }
    ]
  },
  "engine": {
    "successfulRunFollowups": [
      {
        "capabilityKey": capabilityKey("successful_run_followups_corp_hq_bottom_then_draw"),
        "addressability": [
          "plan",
          "action",
          "quote",
          "debug"
        ],
        "kind": "corp_hq_bottom_then_draw",
        "timing": "after_successful_run_before_first_access",
        "server": "hq",
        "min": 1,
        "max": 2,
        "ordering": "chosen_order",
        "cost": {
          "kind": "enter_maintenance"
        },
        "visibility": "hidden_info_barrier"
      }
    ],
    "schemaVersion": "card-mechanical-spec-v1",
    "characteristics": {
      "faction": "neutral_demo",
      "subtypes": [
        "node"
      ],
      "numeric": {
        "installCost": null,
        "memoryCost": null,
        "rezCost": 2,
        "trashCost": 3,
        "advancementRequirement": null,
        "agendaPoints": null
      },
      "playCost": null,
      "strength": {
        "kind": "not_applicable"
      }
    },
    "maintenance": {
      "repair": {
        "actions": 1,
        "credits": 2,
        "timing": "owner_main_outside_run"
      }
    },
    "abilities": [
      {
        "capabilityKey": capabilityKey("abilities_activated_corp_main_corp_draw_then_discard"),
        "addressability": [
          "plan",
          "action",
          "quote",
          "debug"
        ],
        "kind": "activated",
        "timing": "corp_main",
        "costs": [
          {
            "kind": "action",
            "amount": 1
          }
        ],
        "effects": [
          {
            "kind": "corp_draw_then_discard",
            "drawCount": 2,
            "discardCount": 1,
            "visibility": "hidden_info_barrier"
          }
        ]
      }
    ],
    "unique": {
      "kind": "unique_by_title",
      "controller": "corp"
    }
  },
  "planningAnnotations": {
    "schemaVersion": "card-planning-annotations-v1",
    "card": [],
    "capabilities": []
  },
  "printings": [
    {
      "schemaVersion": "printing-spec-v1",
      "printingId": "maintenance_window_mw-c19",
      "setId": "maintenance-window",
      "collectorNumber": "MW-C19",
      "rarity": "rare"
    }
  ],
  "publication": {
    "schemaVersion": "card-publication-v1",
    "status": "active"
  }
} satisfies CardSpec;
