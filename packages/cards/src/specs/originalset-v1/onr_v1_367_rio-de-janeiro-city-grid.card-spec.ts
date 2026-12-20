import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(579),
    title: "Rio de Janeiro City Grid",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Roll a die whenever Runner passes a piece of rezzed ice during a run on this fort. On a 1, end the run.\n\nRez a region when you install it. Install a region only if you can pay to rez it. Only one region may be installed in each fort. Trash older ones.",
    localizations: {
      fr: {
        title: "Réseau urbain de Rio de Janeiro",
        rulesText:
          "Lancez un dé chaque fois que le Runner franchit une glace rezzée pendant un piratage de ce fort. Sur un 1, mettez fin au piratage.\n\n(Rezzez une région dès que vous l’installez. N’installez une région que si vous pouvez payer son coût de rez. Une seule région peut être installée par fort. Effacez les régions plus anciennes.)",
      },
      de: {
        title: "Stadtnetz Rio de Janeiro",
        rulesText:
          "Würfle jedes Mal, wenn der Runner bei einem Run hier ein gerezztes ICE passiert. Bei einer 1: Beende den Run.\n\nInstalliere Regionen nur, wenn du den Rez bezahlen kannst; rezze sie dabei sofort. Pro Datenfort nur 1 Region; trashe ältere.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_367_rio-de-janeiro-city-grid",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["random", "region"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: 6,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    fortRunWindows: [
      {
        capabilityKey: capabilityKey(
          "fort_run_windows_roll_die_on_pass_rezzed_ice_on_same_fort_pass_rezzed_ice_on_this_fort",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "roll_die_on_pass_rezzed_ice_on_same_fort",
        timing: "pass_rezzed_ice_on_this_fort",
        dieFaces: 6,
        endRunOn: 1,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "strategic_role",
        role: "defensive_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.remote_scoring",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.remote_scoring",
        role: "defensive_tool",
        roleDetail: "random_pass_ice_end_run",
        confidence: "medium",
        rationale:
          "Random end-the-run chance after passing rezzed ICE protects a remote but remains probabilistic.",
      },
      {
        kind: "risk_interpretation",
        risk: "random_outcome",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_367_rio-de-janeiro-city-grid",
      setId: "originalset-v1",
      collectorNumber: "367",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
