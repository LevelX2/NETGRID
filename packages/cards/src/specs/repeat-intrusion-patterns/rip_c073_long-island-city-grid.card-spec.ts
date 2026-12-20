import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1173),
    title: "Long Island City Grid",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Reduce the rez cost of cards in or on this fort by [1], to a minimum of [0].\n\nRez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.",
    localizations: {
      de: {
        title: "Stadtnetz von Long Island",
        rulesText:
          "Senke die Rezkosten von Karten in oder an diesem Fort um [1] auf mindestens [0].\n\nRezze eine Region bei der Installation. Installiere eine Region nur, wenn du ihren Rez bezahlen kannst. In jedem Fort darf nur eine Region installiert sein. Trashe ältere Regionen.",
      },
      fr: {
        title: "Réseau de Long Island City",
        rulesText:
          "Réduisez le coût de rez des cartes dans ou sur ce fort de [1], jusqu’à un minimum de [0].\n\nRezzez une Région lorsque vous l’installez. N’installez une Région que si vous pouvez payer son rez. Une seule Région peut être installée dans chaque fort. Effacez les plus anciennes.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=10",
        note: "RIP-C073; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Transcribed text from the curated project spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["region"],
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
    modifiers: [
      {
        kind: "rez_cost",
        operation: "reduce",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        visibility: "public",
        appliesTo: { cardType: "ice", sameServerAsSource: true },
      },
      {
        kind: "rez_cost",
        operation: "reduce",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        visibility: "public",
        appliesTo: { cardType: "asset", sameServerAsSource: true },
      },
      {
        kind: "rez_cost",
        operation: "reduce",
        amount: 1,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        visibility: "public",
        appliesTo: { cardType: "upgrade", sameServerAsSource: true },
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c073",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C073",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
