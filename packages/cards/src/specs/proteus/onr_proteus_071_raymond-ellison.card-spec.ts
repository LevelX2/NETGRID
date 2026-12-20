import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(129),
    title: "Raymond Ellison",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install only in a subsidiary data fort.\n\n[T]: Remove any number of advancement counters from cards installed in this fort. Gain [3] per counter removed, to spend during this run. Return any unspent credits from this ability to the bank at the end of the run. Use only during a run.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "during_run_trash_advancement_for_run_credits",
        ),
        actionLabel:
          "Remove advancement counters for run credits",
      },
    ],
    localizations: {
      fr: {
        title: "Raymond Ellison",
        rulesText:
          "N’installez cette carte que dans un fort de données secondaire.\n\n[T] : retirez autant de pions d’avancement que vous le souhaitez des cartes installées dans ce fort. Gagnez [3] par pion retiré, à dépenser pendant ce piratage. À la fin du piratage, rendez à la banque les crédits de cette capacité que vous n’avez pas dépensés. N’utilisez cette capacité que pendant un piratage.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "during_run_trash_advancement_for_run_credits",
            ),
            actionLabel:
              "Retirer des pions d’avancement pour gagner des crédits de piratage",
          },
        ],
      },
      de: {
        title: "Raymond Ellison",
        rulesText:
          "Installiere Raymond Ellison nur in einem Neben-Datenfort.\n\n[T]: Entferne beliebig viele Entwicklungsmarker von Karten in diesem Datenfort. Erhalte je Marker [3]. Nur während eines Runs; gib ungenutzte Credits daraus am Runende an die Bank zurück.",

        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "during_run_trash_advancement_for_run_credits",
            ),
            actionLabel: "Entwicklungsmarker in Run-Credits umwandeln",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_071_raymond-ellison",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["sysop"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    installCapabilities: [
      {
        kind: "install_only_inside_subsidiary_data_fort",
        visibility: "public",
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey(
          "during_run_trash_advancement_for_run_credits",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_during_run",
        costs: [
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "remove_same_fort_advancement_counters_for_run_credits",
            creditsPerCounter: 3,
            maxAmount: "all",
            cleanup: "run_end",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_scoring_remote",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.economy_rez_reserve",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.economy_rez_reserve",
        role: "support_tool",
        roleDetail: "run_temporary_credit_reserve",
        evidenceProfile: "run_temporary_credit_reserve",
        confidence: "medium",
        rationale:
          "Converts advancement counters into temporary run credits; support only.",
      },
      {
        kind: "tactic_interpretation",
        signal: "economy.card",
        use: "economy.card",
      },
      {
        kind: "target_preference",
        purpose: "remove_advancement_counters_for_temporary_credits",
        preferences: [
          "best_cards_for_current_state",
          "minimum_cards_for_current_credit_need",
        ],
        avoid: ["next_turn_required_card", "insufficient_post_payment_reserve"],
      },
      {
        kind: "value_interpretation",
        axis: "remote_root_value",
        rating: "low",
      },
      {
        kind: "risk_interpretation",
        risk: "temporary_credit_drawback",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "advancement_counter_opportunity_cost",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_071_raymond-ellison",
      setId: "proteus",
      collectorNumber: "P071",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
