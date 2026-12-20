import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1233),
    title: "Anika Pell, Security Officer",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "The first time a run on this fort ends unsuccessfully during each Runner turn, gain 2 credits.",
    localizations: {
      fr: {
        title: "Anika Pell, agente de sécurité",
        rulesText:
          "La première fois à chaque tour du Runner qu’un piratage de ce fort se termine par un échec, gagnez 2 crédits.",
      },
      de: {
        title: "Anika Pell, Sicherheitsdienst",
        rulesText:
          "Wenn in jedem Runnerzug erstmals ein Run auf dieses Fort erfolglos endet, erhalte 2 Credits.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-125f6c4e-7e3f-415c-b4b1-5c0a4bfa9815:e62f229c614628ff9fcf93cc202fe5230fbbdd1fb5c1894570b52a36fcf30fe2",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sysop"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    fortRunWindows: [
      {
        capabilityKey: capabilityKey(
          "fort_run_windows_gain_credits_after_unsuccessful_run_on_same_fort_after_unsuccessful_run_on_this_fort",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "gain_credits_after_unsuccessful_run_on_same_fort",
        timing: "after_unsuccessful_run_on_this_fort",
        amount: 2,
        limit: "first_per_fort_per_runner_turn",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "remote_asset_economy" },
      {
        kind: "strategy_support",
        strategyKey: "corp.asset_economy",
        role: "engine_anchor",
        roleDetail: "installed_economy_engine",
        confidence: "medium",
        rationale:
          "Conditional local run-end income. Economy prepares a funded protected fort; future failures never fund today's setup.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c64",
      setId: "maintenance-window",
      collectorNumber: "MW-C64",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
