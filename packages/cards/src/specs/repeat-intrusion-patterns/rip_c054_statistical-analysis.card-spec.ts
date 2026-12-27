import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1154),
    title: "Statistical Analysis",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Draw three cards. Place two cards stored in HQ on top of R&D in any order you choose.",
    flavorText:
      "“Two out of three experts agree with us.\nWe’re recalculating the third.”",
    localizations: {
      de: {
        title: "Statistische Auswertung",
        rulesText:
          "Ziehe drei Karten. Lege zwei im HQ gespeicherte Karten in beliebiger Reihenfolge oben auf F&E.",
        flavorText:
          "„Zwei von drei Gutachtern sind dafür.\nDen dritten berechnen wir neu.“",
      },
      fr: {
        title: "Analyse statistique",
        rulesText:
          "Piochez trois cartes. Placez deux cartes stockées dans le HQ au sommet de la R&D, dans l’ordre de votre choix.",
        flavorText:
          "« Deux experts sur trois sont d’accord.\nOn recalcule le troisième. »",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c054--statistische-auswertung--statistical-analysis",
        note: "RIP-C054; Korp Seite 7, Zeile 2, Spalte 2. Erst den vollständigen Ziehevorgang abschließen, danach zwei beliebige HQ-Karten wählen. Position 1 liegt oben.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["research"],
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
        credits: 1,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    corpUtility: {
      capabilityKey: capabilityKey("corp_utility_draw_order_hq_on_rd"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "draw_corp_cards_then_order_hq_on_rd",
      drawCount: 3,
      putBackCount: 2,
      visibility: "hidden_info_barrier",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c054",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C054",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
