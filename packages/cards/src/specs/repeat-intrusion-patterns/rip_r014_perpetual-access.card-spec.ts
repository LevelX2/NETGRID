import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1301),
    title: "Perpetual Access",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When a program is about to receive a RIP counter, give it to Perpetual Access instead.\nIf Perpetual Access has five or more RIP counters on it at the end of a run, trash Perpetual Access.",
    localizations: {
      de: {
        title: "Dauerzugriff",
        rulesText:
          "Soll ein Programm einen RIP-Marker erhalten, lege ihn stattdessen auf Dauerzugriff.\nLiegen am Ende eines Runs mindestens fünf RIP-Marker auf Dauerzugriff, trashe Dauerzugriff.",
      },
      fr: {
        title: "Accès permanent",
        rulesText:
          "Lorsqu’un programme devrait recevoir un pion RIP, placez-le sur Accès permanent à la place.\nSi Accès permanent a au moins cinq pions RIP à la fin d’un piratage, effacez Accès permanent.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r014--dauerzugriff--perpetual-access",
        note: "Original-PDF Runner S. 2, Zeile 2, Spalte 2. Die Umleitung vervielfältigt keine Marker; sie endet beim ältesten weiterhin aktiven Empfänger. Der Selbsttrash folgt erst am Ende eines Runs.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerProgramRipCounterSink: {
      kind: "redirect_rip_counter_then_trash_at_run_end",
      trashThreshold: 5,
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "protect_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r014",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R014",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
