import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(52),
    title: 'Omnitech "Spinal Tap" Cybermodem',
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "+1 MU.\nInstall with [2] from the bank, for icebreakers during runs or increasing link only. Refill used credits at your next turn’s start.\nTurn start: Roll a die; on a 1, take 2 unpreventable brain damage.\nWhen this leaves play: Take 2 brain damage.\n\n(Only one deck can be in play. Trash older decks.)",
    localizations: {
      fr: {
        title: "Cybermodem Omnitech « Spinal Tap »",
        rulesText:
          "+1 MU.\nÀ l’installation, placez [2] de la banque sur cette carte. Ces crédits ne servent qu’aux brise-glaces pendant les piratages ou à augmenter votre Link. Remettez les crédits utilisés au début de votre prochain tour.\nAu début de votre tour : lancez un dé. Sur un 1, subissez 2 dégâts cérébraux qui ne peuvent pas être prévenus.\nQuand cette carte quitte le jeu : subissez 2 dégâts cérébraux.\n\n(Un seul deck peut être en jeu. Effacez les decks plus anciens.)",
      },
      de: {
        title: "Omnitech „Spinal Tap“",
        rulesText:
          "+1 MU.\nInstalliere mit [2] aus der Bank. Nur für Icebreaker in Runs oder +Link; nach Verwendung zu deinem Zugbeginn auffüllen.\nZugbeginn: Würfle. Bei einer 1: 2 unverhinderbarer Hirnschaden.\nBei Verlassen des Spiels: 2 Hirnschaden.\n\n(Nur ein Deck im Spiel. Trashe ältere Decks.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_048_omnitech-spinal-tap-cybermodem",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["deck", "random"],
      numeric: {
        installCost: 5,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
      memoryLimitBonus: 1,
      recurringCredits: 2,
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
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 2,
          visibility: "public",
        },
      ],
      on_leave_play: [
        {
          kind: "damage",
          recipient: "runner",
          damageType: "core",
          amount: 2,
          preventable: true,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      capacity: 2,
      counterType: "bit",
      usableFor: ["using_icebreaker_during_run", "increase_link"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "refill_to_capacity_if_used",
      },
    },
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("start_turn_random_core_damage"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "start_turn_random_effect_table",
      dieFaces: 6,
      randomPurpose: "runner_start_turn_source",
      outcomes: [
        {
          roll: 1,
          kind: "unpreventable_damage",
          damageType: "core",
          amount: 2,
        },
      ],
      defaultOutcome: {
        kind: "no_effect",
      },
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "rig_setup",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
      },
      {
        kind: "strategic_exchange",
        exchange: "self_damage",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "high",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_048_omnitech-spinal-tap-cybermodem",
      setId: "classic",
      collectorNumber: "C048",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
