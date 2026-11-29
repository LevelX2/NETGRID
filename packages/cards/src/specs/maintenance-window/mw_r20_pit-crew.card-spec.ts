import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  "schemaVersion": "card-spec-v1",
  "identity": {
    "cardDefinitionId": cardDefinitionId(677),
    "title": "Pit Crew",
    "side": "runner",
    "cardType": "resource"
  },
  "text": {
    "schemaVersion": "canonical-card-text-v1",
    "capabilityText": [{ "capabilityKey": capabilityKey("abilities_activated_runner_main_repair_maintained_cards"), "actionLabel": "Repair one or two other cards" }],
    "rulesText": "The credit cost of normally repairing another card you control is reduced by 1, to a minimum of 1 credit.\n\nOnly during your main phase, outside a run: Spend an action, put Pit Crew into maintenance, and pay the printed repair credit costs of one or two different other cards you control in maintenance: Repair those cards. Choose only cards with printed repair credit costs. Cost modifiers do not apply to this payment; omit the normal repair action for each target.\n\nMark maintenance with a visible marker. While in maintenance, all abilities are inactive; Repair remains available as a state action.\n\nRepair — Only while Pit Crew is installed and in maintenance, during your main phase outside a run: Spend an action and 2 credits: End its maintenance.",
    "localizations": {
      "de": {
        "capabilityText": [{ "capabilityKey": capabilityKey("abilities_activated_runner_main_repair_maintained_cards"), "actionLabel": "Repariere ein oder zwei andere Karten" }],
        "title": "Boxenteam",
        "rulesText": "Die Creditkosten der normalen Reparatur einer anderen eigenen Karte sind um 1 reduziert, mindestens auf 1 Credit.\n\nNur in deinem Hauptzug außerhalb eines Runs: Eine Aktion, versetze Boxenteam in Wartung und bezahle die aufgedruckten Reparaturcredits von ein oder zwei verschiedenen anderen eigenen Karten in Wartung: Repariere diese Karten. Wähle nur Karten mit aufgedruckten Reparaturcredits. Kostenmodifikatoren gelten für diese Zahlung nicht; die normale Reparaturaktion je Ziel entfällt.\n\nKennzeichne Wartung mit einem sichtbaren Marker. In Wartung sind alle Fähigkeiten abgeschaltet; Reparatur bleibt als Zustandsaktion verfügbar.\n\nReparatur — Nur wenn Boxenteam installiert und in Wartung ist, in deinem Hauptzug außerhalb eines Runs: Eine Aktion und 2 Credits: Beende seine Wartung."
      }
    }
  },
  "rules": {
    "schemaVersion": "card-rules-v1",
    "references": [
      {
        "source": "card_text",
        "reference": "card:mw-r20",
        "note": "Revision a5dfaf68-5191-46ba-b776-6c0648e0d765"
      },
      {
        "source": "project_ruling",
        "reference": "studio:card:mw-r20:d3a88a0e5d74df68b43d036461431c745e9b2426f4ef894a8af1de2e5688e24e"
      }
    ]
  },
  "engine": {
    "schemaVersion": "card-mechanical-spec-v1",
    "characteristics": {
      "faction": "neutral_demo",
      "subtypes": [],
      "numeric": {
        "installCost": 2,
        "memoryCost": null,
        "rezCost": null,
        "trashCost": null,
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
      "controller": "runner"
    },
    "modifiers": [
      {
        "kind": "maintenance_repair_cost",
        "operation": "reduce",
        "amount": 1,
        "minimum": 1,
        "target": "other_own_installed_cards",
        "activeWhile": "installed",
        "sourceZone": "runner_installed",
        "appliesTo": { "side": "runner", "repairAction": "normal" },
        "visibility": "public"
      }
    ],
    "abilities": [
      {
        "capabilityKey": capabilityKey("abilities_activated_runner_main_repair_maintained_cards"),
        "addressability": [
          "plan",
          "action",
          "quote",
          "debug"
        ],
        "kind": "activated",
        "timing": "runner_main",
        "costs": [
          {
            "kind": "action",
            "amount": 1
          },
          {
            "kind": "enter_maintenance",
            "amount": 1
          }
        ],
        "effects": [
          {
            "kind": "repair_maintained_cards",
            "minTargets": 1,
            "maxTargets": 2,
            "excludeSource": true,
            "payment": {
              "kind": "printed_repair_credits",
              "reductionPerTarget": 0,
              "minimumPerTarget": 0,
              "modifiers": "ignore"
            },
            "visibility": "public"
          }
        ]
      }
    ],
    "maintenance": {
      "repair": {
        "actions": 1,
        "credits": 2,
        "timing": "owner_main_outside_run"
      }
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
      "printingId": "maintenance_window_mw-r20",
      "setId": "maintenance-window",
      "collectorNumber": "MW-R20",
      "rarity": "uncommon"
    }
  ],
  "publication": {
    "schemaVersion": "card-publication-v1",
    "status": "active"
  }
} satisfies CardSpec;
