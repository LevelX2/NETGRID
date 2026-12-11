import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1041),
    title: "Patience",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of each of your turns, put 1 credit from the bank on Patience.\n2 credits: Break 1 ice subroutine. If successful, put 1 credit from the bank on Patience at the end of this run.\n2 credits: +3 strength.\nUse credits on Patience only to pay for using Patience. You may spend only credits from stealth sources to pay for using Patience.",
    localizations: {
      de: {
        title: "Patience",
        rulesText:
          "Zu Beginn jedes deiner Züge lege 1 Credit aus der Bank auf Patience.\n2 Credits: Breche 1 ICE-Subroutine. Gelingt dies, lege am Ende dieses Runs 1 Credit aus der Bank auf Patience.\n2 Credits: +3 Stärke.\nVerwende Credits auf Patience nur, um Patience zu benutzen. Für die Benutzung von Patience darfst du nur Credits aus Quellen mit Tarnung ausgeben.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/chrysalid-matrix/originals/Netrunner-1_1e2-Chrysalid-Matrix-VO-Runner.pdf#page=1",
        note: "CM-R004; Chrysalid Matrix v1.1e2, Seite 1, Zeile 2, Spalte 1. Originalbindung 3eb8c72373fc7b422c549877489a283711326d3f77be965d97498099a62633d6.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-r004:78615144ad2aab83922dae19b1feda85b0de3d512ae00a6e61c7e60a5dee1551",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "stealth"],
      numeric: {
        installCost: 0,
        memoryCost: 2,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    icebreakerCreditSourceRestriction: "stealth",
    restrictedHostedCreditSource: {
      counterType: "bit",
      availability: "runner_installed",
      onEmpty: "retain",
      usableFor: ["using_icebreaker_during_run"],
      requireSelfBreakerForIcebreakerUse: true,
    },
    lifecycle: {
      start_of_runner_turn: [
        {
          effects: [
            {
              kind: "add_hosted_credits",
              target: "source",
              amount: 1,
              visibility: "public",
            },
          ],
        },
      ],
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 2 },
        matches: { kind: "any" },
        onSuccessfulBreak: [
          { kind: "add_source_credits_at_run_end", amount: 1 },
        ],
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 2 },
        amount: 3,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "run_pressure" },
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
      printingId: "chrysalid_matrix_cm-r004",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R004",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
