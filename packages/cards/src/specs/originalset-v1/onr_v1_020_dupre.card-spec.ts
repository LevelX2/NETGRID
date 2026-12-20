import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(232),
    title: "Dupré",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Break code gate subroutine.\n\n[2]: +1 strength.\n\nPut a +1 strength counter on Dupré after each run during which it was used to break a subroutine. All strength counters on Dupré are lost if you use Dupré on a fort other than the one you last used it on.",
    localizations: {
      fr: {
        title: "Dupré",
        rulesText:
          "[1]: Neutralisez une routine de Porte de code.\n\n[2]: +1 en force.\n\nAprès chaque piratage durant lequel « Dupré » a servi à neutraliser une routine, placez-y un pion +1 en force. Si vous utilisez « Dupré » sur un autre fort que lors de sa dernière utilisation, il perd tous ses pions de force.",
      },
      de: {
        title: "Dupré",
        rulesText:
          "[1]: Breche eine Code-Gate-Subroutine.\n\n[2]: +1 Stärke.\n\nNach jedem Run, in dem Dupré eine Subroutine gebrochen hat: Lege einen +1-Stärke-Counter auf Dupré. Setzt du Dupré bei einem anderen Datenfort als zuletzt ein, verliert Dupré alle Stärke-Counter.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_020_dupre",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 1,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 0,
      },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 1,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "code_gate",
        },
        onUse: [
          {
            kind: "reset_source_counter_on_fort_change",
            counterType: "power",
          },
        ],
        onSuccessfulBreak: [
          {
            kind: "mark_run_end_source_counter_award",
            counterType: "power",
            amount: 1,
          },
        ],
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: {
          kind: "credit",
          amount: 2,
        },
        amount: 1,
        duration: "current_encounter",
        onUse: [
          {
            kind: "reset_source_counter_on_fort_change",
            counterType: "power",
          },
        ],
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "run_pressure",
      },
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_020_dupre",
      setId: "originalset-v1",
      collectorNumber: "020",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
