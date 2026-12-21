import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1037),
    title: "Selective Power Spike",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Once per run, not as an action, when Runner pays an icebreaker to break subroutines. Trace X (twice the ice’s strength). On success, prevent the first such break. Retrying costs an extra [4]. After the encounter, if successful, forgo your next action and trash that ice. This trash cannot be prevented.",
    localizations: {
      fr: {
        title: "Surtension ciblée",
        rulesText:
          "Une fois par piratage, sans dépenser d’action, quand le Runner paie pour neutraliser des routines avec un brise-glace, lancez une Trace de force égale au double de celle de la glace. En cas de réussite, la première routine visée reste active. Retenter de la neutraliser coûte [4] de plus. Après la rencontre, si la Trace a réussi, renoncez à votre prochaine action et effacez cette glace. Cet effacement ne peut pas être prévenu.",
      },
      de: {
        title: "Gezielte Spannungsspitze",
        rulesText:
          "Einmal pro Run ohne Aktion: Zahlt der Runner dafür, mit einem Icebreaker Subroutinen zu brechen, starte einen Trace mit doppelter ICE-Stärke. Bei Erfolg bleibt die erste ungebrochen. Ein neuer Versuch kostet [4] mehr. Bei Trace-Erfolg verzichte nach der Begegnung auf deine nächste Aktion und trashe das ICE unverhinderbar.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Corpo.pdf#page=5",
        note: "CM-C037; Chrysalid Matrix v1.1e2, Seite 5, Zeile 1, Spalte 1; EN/DE-Abgleich über den eingecheckten Spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    runEncounterInterventions: [
      {
        capabilityKey: capabilityKey("paid_break_prevention_trace"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "paid_break_prevention_trace",
        timing: "after_paid_icebreaker_break",
        traceStrengthMultiplier: 2,
        retryAdditionalCreditCost: 4,
        corpActionDebt: 1,
        limit: "once_per_run_per_title",
        visibility: "hidden_info_barrier",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c037",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C037",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
