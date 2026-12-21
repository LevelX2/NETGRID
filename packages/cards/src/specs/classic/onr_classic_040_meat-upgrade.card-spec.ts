import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(44),
    title: "Meat Upgrade",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Remove up to two tags, at no cost, and draw three cards. \n\n(Double prep: Playing this costs two consecutive actions instead of one.)",
    localizations: {
      fr: {
        title: "Augmentation corporelle",
        rulesText:
          "Retirez jusqu’à deux tags sans frais et piochez trois cartes.\n\n(Double préparation : jouer cette carte coûte deux actions consécutives au lieu d’une.)",
      },
      de: {
        title: "Körper-Upgrade",
        rulesText:
          "Entferne kostenlos bis zu 2 Tags und ziehe 3 Karten.\n\n(Doppel-Prep: Das Ausspielen kostet 2 aufeinanderfolgende Aktionen statt 1.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_040_meat-upgrade",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["double"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: {
        kind: "fixed",
        credits: 2,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("on_play_remove_tags_and_draw"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: {
          kind: "printed",
          additionalClicks: 1,
        },
        effects: [
          {
            kind: "remove_tags",
            recipient: "runner",
            mode: "up_to_amount",
            amount: 2,
            visibility: "public",
          },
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
      {
        kind: "plan_role",
        role: "draw_for_answers",
      },
      { kind: "plan_role", role: "tag_clear" },
      { kind: "plan_role", role: "tag_defense" },
      {
        kind: "strategic_role",
        role: "defensive_tool",
      },
      {
        kind: "line_support",
        lineKey: "runner.survival_defense",
        support: "supports",
      },
      {
        kind: "tactic_interpretation",
        signal: "draw.card",
        use: "draw.card",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_040_meat-upgrade",
      setId: "classic",
      collectorNumber: "C040",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
