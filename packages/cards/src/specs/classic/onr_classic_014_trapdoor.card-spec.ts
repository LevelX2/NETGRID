import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(18),
    title: "Trapdoor",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install only on R&D or HQ.\n\n*Instead of passing Trapdoor, the Runner encounters the outermost rezzed ICE on a subsidiary data fort you choose. The run is now on that fort. If it has no rezzed ICE, the Runner is considered past its last ICE. If there are no subsidiary data forts, the Runner automatically breaks this subroutine.",
    localizations: {
      fr: {
        title: "Trappe",
        rulesText:
          "Installez « Trappe » uniquement sur la R&D ou le HQ.\n\n*Au lieu de franchir « Trappe », le Runner rencontre la glace rezzée la plus extérieure d’un fort de données secondaire de votre choix. Le piratage cible désormais ce fort. Si aucune glace n’y est rezzée, le Runner est considéré comme ayant franchi la dernière glace de ce fort. S’il n’y a aucun fort de données secondaire, le Runner neutralise automatiquement cette routine.",
      },
      de: {
        title: "Falltür",
        rulesText:
          "Installiere Falltür nur an F&E oder HQ.\n\n*Statt Falltür zu passieren, begegnet der Runner dem äußersten gerezzten ICE eines Neben-Datenforts deiner Wahl. Der Run führt nun dorthin. Ohne gerezztes ICE dort gilt das letzte ICE als passiert. Ohne Neben-Datenforts bricht der Runner diese Subroutine automatisch.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_classic_014_trapdoor",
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
        rezCost: 3,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 3,
      },
    },
    installCapabilities: [
      {
        kind: "install_only_in_hq_or_rd",
        visibility: "public",
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_deflect_to_subsidiary_fort"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "deflect_run",
        target: "subsidiary_data_fort",
        autoBreakIfNoTarget: true,
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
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
        role: "defensive_tool",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "corp.central_stabilize",
      },
      {
        kind: "line_support",
        lineKey: "corp.central_stabilize",
        support: "supports",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.central_stabilize",
        role: "defensive_tool",
        roleDetail: "central_run_redirect_defense",
        confidence: "medium",
        rationale:
          "v2: Trapdoor ist nur auf HQ/R&D installierbar und schützt damit tatsächlich zentrale Server.",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "run_redirect_tax_ice",
        confidence: "low",
        rationale:
          "The redirect only adds tax when the chosen subsidiary fort actually presents useful known ICE before its newly opened access.",
      },
      {
        kind: "target_preference",
        purpose: "redirect_central_run_to_safe_subsidiary_fort",
        preferences: [
          "reduces_current_run_payoff",
          "adds_relevant_encounter_tax",
          "known_or_rezzed_ice",
        ],
        avoid: ["low_value_accessed_card", "no_subsidiary_fort_target"],
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_classic_014_trapdoor",
      setId: "classic",
      collectorNumber: "C014",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
