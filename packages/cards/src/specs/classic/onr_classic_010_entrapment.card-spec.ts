import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(14),
    title: "Entrapment",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "*If you pay [2], Runner is now encountering the outermost piece of rezzed ice on a data fort of your choice, instead of passing Entrapment. The run is now considered to be a run on that data fort. If there is no rezzed ice on that fort, Runner is considered to have passed the last piece of ice on that fort.",
    localizations: {
      fr: {
        title: "Guet-apens",
        rulesText:
          "*Si vous payez [2], le Runner rencontre la glace rezzée la plus extérieure d’un fort de données de votre choix au lieu de franchir « Guet-apens ». Le piratage cible désormais ce fort. Si aucune glace n’y est rezzée, le Runner est considéré comme ayant franchi la dernière glace de ce fort.",
      },
      de: {
        title: "Fangfalle",
        rulesText:
          "*Du darfst [2] zahlen. Dann begegnet der Runner statt Entrapment zu passieren dem äußersten gerezzten ICE eines Datenforts deiner Wahl. Der Run führt nun dorthin. Ohne gerezztes ICE dort gilt das letzte ICE als passiert.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_010_entrapment",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_classic",
      subtypes: ["code_gate", "deflector"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 4,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_paid_deflect_to_data_fort"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "deflect_run",
        target: "any_data_fort",
        cost: {
          kind: "credit",
          amount: 2,
        },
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
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "strategic_role",
        role: "defensive_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "line_support",
        lineKey: "corp.remote_scoring",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "run_redirect_tax_ice",
        confidence: "high",
        rationale:
          "v2: Redirect erzeugt zusätzliche Encounter-/Tax-Struktur; die Zahlung ist Corp-Kosten-/LegalAction-Semantik, kein Runner-pay-or-end-run.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.remote_scoring",
        role: "defensive_tool",
        roleDetail: "remote_run_redirect_defense",
        confidence: "medium",
        rationale:
          "v2: Redirect kann einen Scoring-Remote verteidigen, bleibt aber fort-/zielabhängig.",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "medium",
      },
      {
        kind: "risk_interpretation",
        risk: "reserve_risk",
        severity: "medium",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("subroutine_paid_deflect_to_data_fort"),
        annotations: [
          {
            kind: "target_preference",
            purpose: "redirect_run_to_best_data_fort",
            preferences: [
              "protects_agenda_remote",
              "protects_central_access_pressure",
              "adds_relevant_encounter_tax",
              "high_run_denial_payoff",
            ],
            avoid: ["insufficient_post_payment_reserve"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_010_entrapment",
      setId: "classic",
      collectorNumber: "C010",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
