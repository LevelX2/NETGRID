import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1053),
    title: "TENEBRUM™ Runabout",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+1 MU.\nAt the start of each run, put 1 credit from the bank on this card. Use this credit only to pay for using non-noisy icebreakers during that run.\nAt the end of each run, return the unspent credit to the bank.",
    localizations: {
      fr: {
        title: "TENEBRUM™ Runabout",
        rulesText:
          "+1 MU.\nAu début de chaque piratage, placez 1 crédit de la banque sur cette carte. N’utilisez ce crédit que pour utiliser des brise-glaces non Bruyants pendant ce piratage.\nÀ la fin de chaque piratage, rendez à la banque ce crédit s’il n’a pas été dépensé.",
      },
      de: {
        title: "TENEBRUM™ Runabout",
        rulesText:
          "+1 MU.\nLege zu Beginn jedes Runs 1 Credit aus der Bank auf diese Karte. Gib ihn nur in diesem Run für den Einsatz von Icebreakern ohne das Schlüsselwort Auffällig aus.\nGib den Credit am Ende des Runs an die Bank zurück, falls du ihn nicht ausgegeben hast.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=2",
        note: "CM-R016; Chrysalid Matrix v1.1e2, Seite 2, Zeile 3, Spalte 1. Originalbindung c6fab91b9f0502cd0600fd7eb9d69d91694fcfefc5c32794421e627b488fbd32.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-r016:66daff84b52f5cd38a2697665029ad9cd0dc27eced34623fcf3441be6809453e",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["deck", "stealth"],
      numeric: {
        installCost: 6,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
      memoryLimitBonus: 1,
    },
    hardwareDeck: true,
    modifiers: [
      {
        kind: "memory_units",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    restrictedHostedCreditSource: {
      counterType: "bit",
      capacity: 1,
      usableFor: ["using_icebreaker_during_run_non_noisy"],
      refresh: { timing: "run_start", mode: "reset_to_capacity" },
      expires: "run_end",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "recurring_non_noisy_breaker_credits" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r016",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R016",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
