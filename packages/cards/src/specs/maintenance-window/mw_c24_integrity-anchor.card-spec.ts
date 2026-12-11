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
      "When you rez Calibration Station, choose Wall, Sentry, or Code Gate. Ice of that type on this fort costs you 2 credits less to rez.",
    flavorText: "Finally, the same language.",
    localizations: {
      de: {
        title: "Kalibrierstation",
        rulesText:
          "Beim Rezzen wähle Mauer, Wächter oder Code-Tor. ICE dieser Sorte auf diesem Fort kostet dich beim Rezzen 2 Credits weniger.",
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
        rezCost: 2,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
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
