import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1310),
    title: "Scalper Mattison",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Subsidiary fort only. While rezzed, the Runner cannot trash other cards in or on this fort, even during the run that trashes Scalper. If the Runner trashes Scalper, return all advanced cards inside this fort to HQ.",
    localizations: {
      de: {
        title: "Scalper Mattison",
        rulesText:
          "Nur im Nebenfort.\nGerezzt verbietet Scalper dem Runner, andere Karten in/an diesem Fort zu trashen, auch im Run, der ihn trasht.\nTrasht ihn der Runner, gehen Karten mit Entwicklungsmarkern im Fort zurück ins HQ.",
      },
      fr: {
        title: "Scalper Mattison",
        rulesText:
          "Fort secondaire uniquement. Tant que l’Extension Scalper Mattison est rezzée, le Runner ne peut pas effacer d’autres cartes dans ou sur ce fort, même pendant le piratage au cours duquel il efface cette carte. S’il efface cette carte, renvoyez toutes les cartes avancées à l’intérieur de ce fort dans le HQ.",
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
        note: "RIP-C075; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Transcribed text from the curated project spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sysop", "unique"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [{ kind: "install_only_inside_subsidiary_data_fort", visibility: "public" }],
    unique: { kind: "unique_by_title", controller: "corp" },
    corpFortTrashProtection: { kind: "other_cards_and_return_advanced_root_on_runner_trash" },
  },
  planningAnnotations: { schemaVersion: "card-planning-annotations-v1", card: [], capabilities: [] },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c075",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C075",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
