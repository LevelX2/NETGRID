import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1045),
    title: "Looking Glass",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 credit: Break 1 subroutine on a piece of ice with exactly the same strength as Looking Glass.\n2 credits: +1 strength until the end of the run.\n1 credit: −1 strength until the end of the run.\nWhen you install Looking Glass, put 2 credits from the bank on it.\nUse these credits only to pay for using this program. Replace credits spent from this supply from the bank at the start of your next turn.\nYou may spend only credits from stealth sources to pay for using Looking Glass.",
    localizations: {
      de: {
        title: "Looking Glass",
        rulesText:
          "1 Credit: Breche 1 Subroutine eines ICE mit genau derselben Stärke wie Looking Glass.\n2 Credits: +1 Stärke bis zum Ende des Runs.\n1 Credit: −1 Stärke bis zum Ende des Runs.\nWenn du Looking Glass installierst, lege 2 Credits aus der Bank darauf.\nVerwende diese Credits nur, um dieses Programm zu benutzen. Ersetze ausgegebene Credits dieses Vorrats zu Beginn deines nächsten Zuges aus der Bank.\nFür die Benutzung von Looking Glass darfst du nur Credits aus Stealth-Quellen ausgeben.",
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
        note: "CM-R008; Chrysalid Matrix v1.1e2, Seite 1, Zeile 3, Spalte 2. Originalbindung 80753795d5bb1790cc6a694d9109df15b7967402e5419ea4156ecfcc98499fac.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-r008:f69a402ec1137cddf642da9fb9817ac36bd9371454de2810a698159087838cf2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "stealth"],
      numeric: {
        installCost: 8,
        memoryCost: 2,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 4 },
    },
    icebreakerCreditSourceRestriction: "stealth",
    restrictedHostedCreditSource: {
      counterType: "bit",
      capacity: 2,
      refresh: {
        timing: "start_of_runner_turn",
        mode: "replace_spent_credits",
      },
      usableFor: ["using_icebreaker_during_run"],
      requireSelfBreakerForIcebreakerUse: true,
    },
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 2,
          visibility: "public",
        },
      ],
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 1 },
        matches: { kind: "any" },
        strengthRequirement: "equal",
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 2 },
        amount: 1,
        duration: "current_run",
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_decrease_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 1 },
        amount: -1,
        duration: "current_run",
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
      printingId: "chrysalid_matrix_cm-r008",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R008",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
