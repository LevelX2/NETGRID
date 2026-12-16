import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1277),
    title: "Celeritine™ Auto-Inject",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Gain [3] at the start each run. When each run is over, pay [3]. For each run after the first in a turn, take 1 meat damage when the run is complete; this damage cannot be prevented.",
    localizations: {
      de: {
        title: "Celeritine™-Autoinjektor",
        rulesText:
          "Erhalte zu Beginn jedes Runs [3]. Zahle am Ende jedes Runs [3]. Erleide bei Abschluss jedes Runs nach dem ersten Run eines Zuges 1 Fleischschaden. Dieser Schaden kann nicht verhindert werden.",
      },
      fr: {
        title: "Auto-injecteur Celeritine™",
        rulesText:
          "Gagnez [3] au début de chaque piratage. À la fin de chacun, payez [3]. À la fin de chaque piratage après le premier du tour, subissez 1 dégât physique qui ne peut pas être prévenu.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r039--celeritine-autoinjektor--celeritine-auto-inject",
        note: "Original-PDF S. 5, Zeile 2, Spalte 3. Die rechnerische App-ID 1216 ist belegt. Jede bei Runbeginn aktive Kopie erzeugt eine eigene feste Rückzahlung. Gezählt werden tatsächlich begonnene Runs desselben Zugs, nicht erfolgreiche und nicht die seit Installation begonnenen. Auch nach späterem Entfernen der Quelle bleibt diese Rückzahlung gebunden.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerRunCreditAdvance: {
      kind: "advance_and_repay_at_run_end",
      credits: 3,
      meatDamageAfterFirstRun: 1,
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r039",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R039",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
