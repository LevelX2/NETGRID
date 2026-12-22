import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1159),
    title: "Falsified Debit",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "You may advance Falsified Debit only after you rez it. You may only rez Falsified Debit if the Runner is tagged.\nFor each advancement counter on Falsified Debit, the Runner must pay [1] at the start of the Runner's turn.",
    localizations: {
      de: {
        title: "Gefälschte Abbuchung",
        rulesText:
          "Du darfst diese Node erst nach dem Rezzen entwickeln. Du darfst sie nur rezzen, wenn der Runner getaggt ist.\nFür jeden Entwicklungsmarker auf dieser Node muss der Runner zu Beginn seines Zuges [1] zahlen.",
      },
      fr: {
        title: "Débit frauduleux",
        rulesText:
          "Vous ne pouvez avancer Débit frauduleux qu’après l’avoir rezzé. Vous ne pouvez le rezzer que si le Runner est tagué.\nAu début de son tour, le Runner doit payer [1] par pion Avancement sur Débit frauduleux.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c059--gefälschte-abbuchung--falsified-debit",
        note: "RIP-C059; Korp Seite 8, Zeile 1, Spalte 3. Der Tag ist Rez-Bedingung, nicht Voraussetzung für spätere Abbuchungen. Zahlung aus vorhandenen Credits, ohne neue Schuld.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "transactions"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    advanceable: { while: "installed_and_rezzed" },
    rezRestriction: { kind: "runner_tagged" },
    runnerStartAdvancementDebit: {
      capabilityKey: capabilityKey("runner_start_advancement_debit"),
      addressability: ["plan", "debug"],
      kind: "lose_runner_credits_per_advancement",
      creditsPerAdvancement: 1,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c059",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C059",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
