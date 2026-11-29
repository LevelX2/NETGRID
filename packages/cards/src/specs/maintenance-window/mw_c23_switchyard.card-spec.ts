import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  "schemaVersion": "card-spec-v1",
  "identity": {
    "cardDefinitionId": cardDefinitionId(652),
    "title": "Switchyard",
    "side": "corp",
    "cardType": "upgrade"
  },
  "text": {
    "schemaVersion": "canonical-card-text-v1",
    "rulesText": "The credit cost to install ice on this data fort is reduced by 1, to a minimum of 0.\n\nDuring a Runner run on this data fort, after the Runner passes its last piece of ice and before the run becomes successful, you may choose a rezzed piece of ice that is not in maintenance from another data fort you control. Pay 2 credits and put Switchyard into maintenance as costs to move the chosen ice to the innermost position of this data fort. The Runner is now approaching that ice, with the normal windows and opportunities to jack out.\n\nRepair: 1 action and 3 credits.",
    "capabilityText": [
      {
        "capabilityKey": capabilityKey("move_rezzed_other_fort_ice_after_last_ice"),
        "actionLabel": "Move rezzed ice from another fort"
      }
    ],
    "localizations": {
      "de": {
        "title": "Stellwerk",
        "rulesText": "Die Creditkosten für ICE-Installationen auf diesem Datenfort sind um 1 reduziert, mindestens auf 0.\n\nWährend eines Runner-Runs auf dieses Datenfort, nachdem der Runner dessen letztes ICE passiert hat und bevor der Run erfolgreich wird, darfst du ein gerezztes ICE ohne Wartungszustand von einem anderen eigenen Datenfort wählen. Bezahle 2 Credits und versetze Stellwerk als Kosten in Wartung, um das gewählte ICE an die innerste Position dieses Datenforts zu verschieben. Der Runner nähert sich nun diesem ICE mit den normalen Fenstern und Ausstiegsmöglichkeiten.\n\nReparatur: 1 Aktion und 3 Credits.",
        "capabilityText": [
          {
            "capabilityKey": capabilityKey("move_rezzed_other_fort_ice_after_last_ice"),
            "actionLabel": "Gerezztes ICE von einem anderen Fort verschieben"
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
        "reference": "card:mw-c23",
        "note": "Current set design 33363beb-150c-4981-9cd5-7d59d65065f7"
      },
      {
        "source": "project_ruling",
        "reference": "studio:card:mw-c23:bbf0baba82b2121b5adc7791a720d6e3aa223a0b25e3d5cc30911dad00cc77d3"
      }
    ]
  },
  "engine": {
    "schemaVersion": "card-mechanical-spec-v1",
    "characteristics": {
      "faction": "neutral_demo",
      "subtypes": [],
      "numeric": {
        "installCost": null,
        "memoryCost": null,
        "rezCost": 2,
        "trashCost": 2,
        "advancementRequirement": null,
        "agendaPoints": null
      },
      "playCost": null,
      "strength": {
        "kind": "not_applicable"
      }
    },
    "unique": {
      "kind": "unique_by_title",
      "controller": "corp"
    },
    "maintenance": {
      "repair": {
        "actions": 1,
        "credits": 3,
        "timing": "owner_main_outside_run"
      }
    },
    "modifiers": [
      {
        "kind": "install_cost",
        "operation": "reduce",
        "amount": 1,
        "activeWhile": "rezzed",
        "sourceZone": "corp_root",
        "visibility": "public",
        "appliesTo": {
          "side": "corp",
          "cardType": "ice",
          "sameServerAsSource": true
        }
      }
    ],
    "fortRunWindows": [
      {
        "capabilityKey": capabilityKey("move_rezzed_other_fort_ice_after_last_ice"),
        "addressability": [
          "plan",
          "action",
          "quote",
          "debug"
        ],
        "kind": "move_rezzed_ice_from_other_fort_to_innermost",
        "timing": "pass_last_ice_on_this_fort",
        "cost": {
          "kind": "credit",
          "amount": 2
        },
        "maintenanceCost": {
          "kind": "enter_maintenance"
        },
        "target": "rezzed_non_maintenance_ice_on_other_own_fort",
        "visibility": "public"
      }
    ]
  },
  "planningAnnotations": {
    "schemaVersion": "card-planning-annotations-v1",
    "card": [
      {
        "kind": "plan_role",
        "role": "remote_upgrade_support"
      },
      {
        "kind": "strategic_role",
        "role": "tax_tool"
      },
      {
        "kind": "value_interpretation",
        "axis": "remote_root_value",
        "rating": "medium"
      }
    ],
    "capabilities": []
  },
  "printings": [
    {
      "schemaVersion": "printing-spec-v1",
      "printingId": "maintenance_window_mw-c23",
      "setId": "maintenance-window",
      "collectorNumber": "MW-C23",
      "rarity": "rare"
    }
  ],
  "publication": {
    "schemaVersion": "card-publication-v1",
    "status": "active"
  }
} satisfies CardSpec;
