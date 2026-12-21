import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1044),
    title: "Snowball in Beta",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+1 strength until the run ends per subroutine this program broke during that run.\n1 credit: Break 1 ice subroutine.\n1 credit: +1 strength.\nAt the end of the run, put 1 credit from the bank here if this program broke at least 1 subroutine.\nSpend credits on this card only on this program. Pay for it only with stealth credits.",
    localizations: {
      fr: {
        title: "Boule de neige en bêta",
        rulesText:
          "Ce programme gagne +1 en force jusqu’à la fin du piratage par routine qu’il a neutralisée pendant ce piratage.\n1 crédit : Neutralisez une routine d’une glace.\n1 crédit : +1 en force.\nÀ la fin du piratage, placez 1 crédit de la banque sur cette carte si ce programme a neutralisé au moins 1 routine.\nNe dépensez les crédits de cette carte que pour ce programme. Pour utiliser ce programme, ne dépensez que des crédits de sources Furtivité.",
      },
      de: {
        title: "Snowball (Beta)",
        rulesText:
          "Für jede Subroutine, die dieses Programm bricht, erhält es bis zum Runende +1 Stärke.\n1 Credit: Brich eine ICE-Subroutine.\n1 Credit: +1 Stärke.\nHat Snowball in diesem Run eine Subroutine gebrochen, lege am Runende 1 Credit aus der Bank darauf.\nNutze diese Credits nur für Snowball. Zahle dafür nur aus Quellen mit Tarnung.",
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
        note: "CM-R007; Chrysalid Matrix v1.1e2; Seite 1, Zeile 3, Spalte 1; SHA-256 67f3f7dbf0724b1b3243f0c75d131391e4b6a34074a5bea7cab3b09626ee0f9e.",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:cm-r007:eb8bbf3cddc5d1cec5029ae970f4da5e467153c240e494bff8cc7d9faad43989",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "stealth"],
      numeric: {
        installCost: 10,
        memoryCost: 1,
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
      usableFor: ["using_icebreaker_during_run"],
      requireSelfBreakerForIcebreakerUse: true,
      availability: "runner_installed",
      onEmpty: "retain",
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 1 },
        matches: { kind: "any" },
        special: { kind: "snowball_run_strength_per_successful_break" },
        onSuccessfulBreak: [
          {
            kind: "mark_run_end_source_counter_award",
            counterType: "bit",
            amount: 1,
          },
        ],
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 1 },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "safe_probe_run" },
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
      printingId: "chrysalid_matrix_cm-r007",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R007",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
