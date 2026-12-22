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
      "Install only in a subsidiary fort.\nWhile Scalper Mattison is rezzed, the Runner cannot trash other cards in or on this fort, even during the run in which they trash Scalper Mattison.\nIf the Runner trashes him, return all cards with advancement counters inside this fort to HQ.",
    localizations: {
      de: {
        title: "Scalper Mattison",
        rulesText:
          "Installiere diese Karte nur in einem Neben-Datenfort.\nSolange Scalper Mattison gerezzt ist, darf der Runner keine anderen Karten in oder an diesem Fort trashen. Das gilt auch für den Run, in dem er Scalper Mattison trasht.\nTrasht er ihn, nimm alle Karten mit Entwicklungsmarkern aus diesem Fort ins HQ zurück.",
      },
      fr: {
        title: "Scalper Mattison",
        rulesText:
          "N’installez cette carte que dans un fort secondaire.\nTant que Scalper Mattison est rezzé, le Runner ne peut effacer aucune autre carte dans ou sur ce fort, même pendant le piratage où il efface Scalper Mattison.\nS’il l’efface, renvoyez dans le HQ toutes les cartes de ce fort portant des pions Avancement.",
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
