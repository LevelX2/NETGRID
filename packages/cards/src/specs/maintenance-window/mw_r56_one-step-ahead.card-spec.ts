import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1217),
    title: "One Step Ahead",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Draw 3 cards.\nYou may remove 1 tag.",
    flavorText:
      "“They’re looking for a man in a yellow coat.”\n“Good. How much for the blue one?”",
    localizations: {
      fr: {
        title: "Un temps d’avance",
        rulesText:
          "Piochez 3 cartes.\nVous pouvez retirer 1 tag.",
        flavorText: "« Ils cherchent un homme en manteau jaune. »\n« Bien. Combien pour le bleu ? »",
      },
      de: {
        title: "Einen Schritt voraus",
        rulesText: "Ziehe 3 Karten.\nDu darfst 1 Tag entfernen.",
        flavorText:
          "„Sie suchen einen Mann im gelben Mantel.“\n„Gut. Was kostet der blaue?“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-49990e79-dbf3-41bd-83c0-fbe1ab3fb349:275e465cf04e847f5874cce3f9fd8945dcb9b8cce08fc8c0ed22bcea77c485d1",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 1 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("on_play_draw_then_remove_tags"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "draw_cards",
            recipient: "controller",
            amount: 3,
            visibility: "public",
          },
          {
            kind: "remove_tags",
            recipient: "runner",
            mode: "up_to_amount",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r56",
      setId: "maintenance-window",
      collectorNumber: "MW-R56",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
