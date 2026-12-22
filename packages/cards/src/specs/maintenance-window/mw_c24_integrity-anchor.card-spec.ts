import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(672),
    title: "Calibration Station",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Limit 1 per fort.\nWhen you rez Calibration Station, choose Wall, Sentry, or Code Gate. ICE of the chosen type on this fort costs you 2 credits less to rez (minimum 0 credits).\nAt the start of your turn, you may remove 1 wear counter from a piece of ice of the chosen type on this fort.",
    flavorText: "Finally, the same language.",
    localizations: {
      fr: {
        title: "Poste d’étalonnage",
        rulesText:
          "Limite de 1 par fort.\nLorsque vous rezzez Poste d’étalonnage, choisissez Mur, Sentinelle ou Porte de code. Rezzer une glace du type choisi sur ce fort vous coûte 2 crédits de moins (minimum 0).\nAu début de votre tour, vous pouvez retirer 1 marqueur de tension d’une glace du type choisi sur ce fort.",
        flavorText: "Enfin le même langage.",
      },
      de: {
        title: "Kalibrierstation",
        rulesText:
          "Limit 1 pro Fort. Wenn du die Kalibrierstation rezzst, wähle Mauer, Wächter oder Code-Tor. ICE der gewählten Sorte auf diesem Fort kostet dich beim Rezzen 2 Credits weniger (mindestens 0). Zu Beginn deines Zuges darfst du 1 Verschleißmarker von einem ICE der gewählten Sorte auf diesem Fort entfernen.",
        flavorText: "Endlich dieselbe Sprache.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "docs/architecture/card-rules/maintenance-window-pilot-contract.md#kalibrierstation",
      },
      { source: "card_text", reference: "card:mw-c24" },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c24:d40ea8c71f975928cfd0892db5c18071eedce1eb7a1c3fcf1858b19ab5f61757",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["control_system"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [{ kind: "one_per_fort", visibility: "public" }],
    lifecycle: {
      on_corp_start_optional_strain_repair: {
        capabilityKey: capabilityKey("repair_chosen_ice_subtype_at_corp_turn_start"),
        addressability: ["plan", "choice", "quote", "debug"],
        amount: 1,
        visibility: "hidden_info_barrier",
      },
    },
    rezTargetBinding: {
      capabilityKey: capabilityKey("choose_rez_ice_subtype"),
      addressability: ["plan", "choice", "quote", "debug"],
      kind: "choose_ice_subtype_on_rez",
      stores: "selectedSubtype",
      choices: ["wall", "sentry", "code_gate"],
      visibility: "public",
    },
    modifiers: [
      {
        kind: "rez_cost",
        operation: "reduce",
        amount: 2,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        visibility: "public",
        appliesTo: {
          cardType: "ice",
          selectedSubtypeAsSource: true,
          sameServerAsSource: true,
        },
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "remote_upgrade_modifier" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c24",
      setId: "maintenance-window",
      collectorNumber: "MW-C24",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
