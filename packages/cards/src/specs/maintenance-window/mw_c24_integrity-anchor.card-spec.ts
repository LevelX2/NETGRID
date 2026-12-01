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
      "When you install Calibration Station, choose Wall, Sentry, or Code Gate. If installed facedown, keep the choice secret; reveal it when the station is rezzed. The choice remains fixed for that entire installation. While Calibration Station is active, reduce the credit cost each time you rez ice you control of the chosen type on this fort by 2, to a minimum of 0. Discounts from multiple Calibration Stations are cumulative.",
    localizations: {
      de: {
        title: "Kalibrierstation",
        rulesText:
          "Wenn du Kalibrierstation installierst, wähle Wall, Sentry oder Code Gate. Bei verdeckter Installation bleibt die Wahl geheim; beim Rezzen der Station wird sie offengelegt. Die Wahl bleibt für die gesamte Installation fest. Solange Kalibrierstation aktiv ist, sind die Creditkosten jedes Rezzens eigener ICE der gewählten Sorte auf diesem Fort um 2 reduziert, können jedoch nicht unter null sinken. Rabatte mehrerer Kalibrierstationen addieren sich.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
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
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 2,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installTargetBinding: {
      capabilityKey: capabilityKey("choose_install_ice_subtype"),
      addressability: ["plan", "choice", "quote", "debug"],
      kind: "choose_ice_subtype_on_install",
      stores: "selectedSubtype",
      choices: ["wall", "sentry", "code_gate"],
      visibility: "hidden_info_barrier",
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
