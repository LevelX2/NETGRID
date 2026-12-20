import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(207),
    title: "Simulacrum",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[T]: Pass a piece of AP ice. You may use this ability during an encounter with a piece of ice.\n\n(Hidden resources are installed face down and enter the heap face up.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("during_run_trash_source_pass_ap_ice"),
        actionLabel: "Pass AP ICE",
      },
    ],
    localizations: {
      fr: {
        title: "Simulacre",
        rulesText:
          "[T]: Franchissez une glace AP. Vous pouvez utiliser cette capacité pendant une rencontre avec une glace.\n\n(Les ressources cachées sont installées face cachée et arrivent dans le tas face visible.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("during_run_trash_source_pass_ap_ice"),
            actionLabel: "Franchir une glace AP",
          },
        ],
      },
      de: {
        title: "Simulakrum",
        rulesText:
          "[T]: Passiere ein AP-ICE. Auch während einer ICE-Begegnung nutzbar.\n\n(Verdeckte Ressourcen werden verdeckt installiert und offen in die Ablage gelegt.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("during_run_trash_source_pass_ap_ice"),
            actionLabel: "AP-ICE passieren",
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
        reference: "onr_proteus_149_simulacrum",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["connection", "hidden"],
      numeric: {
        installCost: 0,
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
    },
    abilities: [
      {
        capabilityKey: capabilityKey("during_run_trash_source_pass_ap_ice"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "during_run",
        costs: [
          {
            kind: "trash_source",
            amount: 1,
          },
        ],
        condition: {
          kind: "current_encounter_ice_subtype",
          subtype: "ap",
        },
        effects: [
          {
            kind: "pass_current_encountered_ice",
            subtypeRequired: "ap",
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
        role: "ap_ice_bypass",
      },
      {
        kind: "plan_role",
        role: "safe_probe_run",
      },
      { kind: "strategic_role", role: "survival_tool" },
      {
        kind: "line_support",
        lineKey: "runner.run_event_tempo",
        support: "supports",
      },
      {
        kind: "risk_interpretation",
        risk: "installed_card_trash_cost",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_149_simulacrum",
      setId: "proteus",
      collectorNumber: "P149",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
