import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1046),
    title: "One Hand Clapping",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "2 credits: Break 1 ice subroutine.\nWhen One Hand Clapping is installed, put 3 credits from the bank on it.\nUse these credits only to pay for using One Hand Clapping. Replace credits spent this way from the bank at the start of your next turn.\nUse only credits from stealth sources to pay for using One Hand Clapping.",
    localizations: {
      fr: {
        title: "Claquement d’une seule main",
        rulesText:
          "2 crédits : Neutralisez une routine d’une glace.\nÀ l’installation de « Claquement d’une seule main », placez-y 3 crédits de la banque.\nNe dépensez ces crédits que pour utiliser « Claquement d’une seule main ». Remplacez les crédits ainsi dépensés depuis la banque au début de votre prochain tour.\nN’utilisez que des crédits de sources Furtivité pour payer l’utilisation de ce programme.",
      },
      de: {
        title: "Das Klatschen einer Hand",
        rulesText:
          "2 Credits: Brich eine ICE-Subroutine.\nLege bei der Installation 3 Credits aus der Bank auf dieses Programm.\nNutze sie nur für dessen Einsatz. Ersetze ausgegebene Credits zu Beginn deines nächsten Zuges aus der Bank.\nBezahle den Einsatz nur mit Credits aus Quellen mit Tarnung.",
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
        note: "CM-R009; Chrysalid Matrix v1.1e2, Seite 1, Zeile 3, Spalte 3. Originalbindung a1c854079a6ca8784bec967d49b53fc5f81f7c8cf537cb7159e3681ab23d9d0d.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-r009:1f0f52760c2f3e43290ceac918513fe45f1b64df7521cb84f4ec71856846cbf9",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "stealth"],
      numeric: {
        installCost: 9,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 5 },
      recurringCredits: 3,
    },
    icebreakerCreditSourceRestriction: "stealth",
    restrictedHostedCreditSource: {
      counterType: "bit",
      capacity: 3,
      usableFor: ["using_icebreaker_during_run"],
      requireSelfBreakerForIcebreakerUse: true,
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
    },
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 3,
          visibility: "public",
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
      printingId: "chrysalid_matrix_cm-r009",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R009",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
