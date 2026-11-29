import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  "schemaVersion": "card-spec-v1",
  "identity": {
    "cardDefinitionId": cardDefinitionId(676),
    "title": "Crash Cart",
    "side": "runner",
    "cardType": "hardware"
  },
  "text": {
    "schemaVersion": "canonical-card-text-v1",
    "rulesText": "2 credits: Prevent 1 Net damage from the current damage packet.\n\nDuring your own run, pay 1 credit and put Crash Cart into maintenance as costs: Prevent up to 3 Net or meat damage from the current damage packet.\n\nMark maintenance with a visible marker. While in maintenance, all abilities are inactive; Repair remains available as a state action.\n\nRepair — Only while Crash Cart is installed and in maintenance, during your main phase outside a run: Spend an action and 2 credits: End its maintenance.",
    "localizations": {
      "de": {
        "title": "Notfallwagen",
        "rulesText": "2 Credits: Verhindere 1 Netzschaden aus dem aktuellen Schadenspaket.\n\nWährend deines eigenen Runs, 1 Credit, versetze Notfallwagen als Kosten in Wartung: Verhindere bis zu 3 Netz- oder Fleischschaden aus dem aktuellen Schadenspaket.\n\nKennzeichne Wartung mit einem sichtbaren Marker. In Wartung sind sämtliche Fähigkeiten abgeschaltet; Reparatur bleibt als Zustandsaktion verfügbar.\n\nReparatur — Nur solange Notfallwagen installiert und in Wartung ist, in deinem Hauptzug außerhalb eines Runs: Eine Aktion und 2 Credits: Beende seine Wartung."
      }
    }
  },
  "rules": {
    "schemaVersion": "card-rules-v1",
    "references": [
      {
        "source": "card_text",
        "reference": "card:mw-r13",
        "note": "Revision 7221c5f1-bc06-4089-b71c-329e55ad18d6"
      },
      {
        "source": "project_ruling",
        "reference": "studio:card:mw-r13:fe19ac18fc7e37746a59d7587c8fc1d630b206de4f4a986a12d14106741d065a"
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
    "damagePreventionSources": [
      {
        "capabilityKey": capabilityKey("damage_prevention_sources_net_credit"),
        "addressability": [
          "plan",
          "action",
          "quote",
          "debug"
        ],
        "kind": "damage_prevention",
        "damageTypes": [
          "net"
        ],
        "amount": 1,
        "cost": {
          "kind": "credit",
          "amount": 2
        },
        "priority": 120,
        "visibility": "public"
      },
      {
        "capabilityKey": capabilityKey("damage_prevention_sources_maintenance_packet"),
        "addressability": [
          "plan",
          "action",
          "quote",
          "debug"
        ],
        "kind": "damage_prevention",
        "damageTypes": [
          "net",
          "meat"
        ],
        "amount": 3,
        "amountMode": "up_to",
        "activeOnlyDuring": "own_run",
        "additionalCost": {
          "kind": "enter_maintenance",
          "amount": 1
        },
        "cost": {
          "kind": "credit",
          "amount": 1
        },
        "priority": 120,
        "visibility": "public"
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
      "printingId": "maintenance_window_mw-r13",
      "setId": "maintenance-window",
      "collectorNumber": "MW-R13",
      "rarity": "uncommon"
    }
  ],
  "publication": {
    "schemaVersion": "card-publication-v1",
    "status": "active"
  }
} satisfies CardSpec;
