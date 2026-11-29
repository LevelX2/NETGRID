import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  "schemaVersion": "card-spec-v1",
  "identity": {
    "cardDefinitionId": cardDefinitionId(678),
    "title": "Alibi Contact",
    "side": "runner",
    "cardType": "resource"
  },
  "text": {
    "schemaVersion": "canonical-card-text-v1",
    "rulesText": "When you would receive a tag during your own run, you may trash Alibi Contact as a cost: Avoid that single tag and draw 2 cards. Use this ability only if that tag can be avoided.",
    "localizations": {
      "de": {
        "title": "Alibikontakt",
        "rulesText": "Wenn du während deines eigenen Runs einen Tag erhalten würdest, darfst du Alibikontakt als Kosten trashen: Vermeide genau diesen Tag und ziehe 2 Karten. Verwende diese Fähigkeit nur, wenn dieser Tag vermieden werden kann."
      }
    }
  },
  "rules": {
    "schemaVersion": "card-rules-v1",
    "references": [
      {
        "source": "card_text",
        "reference": "card:mw-r22",
        "note": "Revision 2713edd4-5721-433d-b6b1-49e02e4e9418"
      },
      {
        "source": "project_ruling",
        "reference": "studio:card:mw-r22:263b76007d050a4949cc80854de433cb3e7d56e4870b1aa898ff01f73b5c146e"
      }
    ]
  },
  "engine": {
    "schemaVersion": "card-mechanical-spec-v1",
    "characteristics": {
      "faction": "neutral_demo",
      "subtypes": [
        "connection"
      ],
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
    "tagPreventionSources": [
      {
        "capabilityKey": capabilityKey("tag_prevention_sources_avoid_tag"),
        "addressability": [
          "plan",
          "action",
          "quote",
          "debug"
        ],
        "kind": "avoid_tag",
        "amount": 1,
        "cost": {
          "kind": "trash_source"
        },
        "activeOnlyDuring": "own_run",
        "onAvoid": {
          "kind": "draw_cards",
          "recipient": "runner",
          "amount": 2
        },
        "priority": 120,
        "visibility": "public"
      }
    ]
  },
  "planningAnnotations": {
    "schemaVersion": "card-planning-annotations-v1",
    "card": [],
    "capabilities": []
  },
  "printings": [
    {
      "schemaVersion": "printing-spec-v1",
      "printingId": "maintenance_window_mw-r22",
      "setId": "maintenance-window",
      "collectorNumber": "MW-R22",
      "rarity": "rare"
    }
  ],
  "publication": {
    "schemaVersion": "card-publication-v1",
    "status": "active"
  }
} satisfies CardSpec;
