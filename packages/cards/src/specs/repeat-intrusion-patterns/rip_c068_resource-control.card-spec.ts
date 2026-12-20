import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1304),
    title: "Resource Control",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Each time the Runner draws a card, roll a die. On a 1, gain [1]. On a 2, Runner must discard a card if tagged.",
    localizations: {
      de: {
        title: "Ressourcenkontrolle",
        rulesText:
          "Wirf jedes Mal einen Würfel, wenn der Runner eine Karte zieht. Bei einer 1 erhältst du [1]. Bei einer 2 muss der Runner eine Karte abwerfen, falls er getaggt ist.",
      },
      fr: {
        title: "Contrôle des ressources",
        rulesText:
          "Chaque fois que le Runner pioche une carte, lancez un dé. Sur 1, gagnez [1]. Sur 2, le Runner doit défausser une carte s’il est tagué.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "docs/spoiler/repeat-intrusion-patterns.md#rip-c068--ressourcenkontrolle--resource-control",
        note: "Original-PDF Korp S. 9, Zeile 1, Spalte 4. Ein Wurf je tatsächlich gezogener Karte und aktiver Kopie; der Runner entscheidet privat über seinen Abwurf.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "random"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    corpRunnerDrawDie: { kind: "gain_one_or_tagged_discard_per_runner_draw" },
  },
  planningAnnotations: { schemaVersion: "card-planning-annotations-v1", card: [], capabilities: [] },
  printings: [{
    schemaVersion: "printing-spec-v1",
    printingId: "repeat_intrusion_patterns_rip-c068",
    setId: "repeat-intrusion-patterns",
    collectorNumber: "RIP-C068",
    rarity: "uncommon",
  }],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
