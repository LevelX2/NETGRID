import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1166),
    title: "Remote Development Station",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may advance Remote Development Station before and after you rez it. You may rez it at any time.\n\nIf you overwrite it, draw 3 cards for each advancement counter on it.\nIf the Runner trashes it, discard 1 card for each advancement counter on it.",
    localizations: {
      de: {
        title: "Externe Entwicklungsstation",
        rulesText:
          "Du darfst diese Node vor und nach dem Rezzen entwickeln und jederzeit rezzen.\n\nÜberschreibst du sie, ziehe je Entwicklungsmarker 3 Karten.\nTrasht sie der Runner, wirf je Entwicklungsmarker 1 Karte ab.",
      },
      fr: {
        title: "Station de développement à distance",
        rulesText:
          "Vous pouvez avancer Station de développement à distance avant et après son rez. Vous pouvez la rezzer à tout moment.\n\nSi vous la remplacez, piochez 3 cartes par pion Avancement qu’elle porte.\nSi le Runner l’efface, défaussez 1 carte par pion Avancement qu’elle porte.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=9",
        note: "RIP-C066; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    advanceable: {
      while: "installed_before_and_after_rez",
    },
    lifecycle: {
      can_rez_at_start_of_corp_turn: true,
      on_corp_root_departure: {
        drawPerAdvancementOnOverwrite: 3,
        discardPerAdvancementOnRunnerTrash: 1,
        visibility: "public",
      },
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c066",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C066",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
