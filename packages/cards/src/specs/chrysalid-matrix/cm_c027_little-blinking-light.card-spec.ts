import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1027),
    title: "Little Blinking Light",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Put 1 −1 strength counter on an installed icebreaker.\n→ End the run.",
    flavorText: "“It blinks in time with my pulse.”\n“Other way around.”",
    localizations: {
      fr: {
        title: "Petit voyant clignotant",
        rulesText:
          "→ Placez 1 pion −1 en force sur un brise-glace installé.\n→ Mettez fin au piratage.",
        flavorText:
          "« Ça clignote au rythme de mon pouls. »\n« C’est l’inverse. »",
      },
      de: {
        title: "Kleines Blinklicht",
        rulesText:
          "→ Lege 1 −1-Stärkemarker auf einen installierten Icebreaker.\n→ Beende den Run.",
        flavorText: "„Es blinkt im Takt meines Pulses.“\n„Andersrum.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=3",
        note: "CM-C027; Chrysalid Matrix v1.1e2; Seite 3, Zeile 3, Spalte 3; SHA-256 51c18d12cc36506ab5a0e52db2d7e2b277bfa7695c2f5f83059aa24607dfc257.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-c027:e89b54e2804b27fabf943dc9aeb063872bdd155dd813083df2104b6396fbb8d1",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 1 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "subroutine_add_icebreaker_strength_penalty",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "add_icebreaker_strength_penalty",
        amount: 1,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c027",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C027",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
