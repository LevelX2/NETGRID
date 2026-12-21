import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const pass = capabilityKey("remove_source_and_sacrifice_resource_pass_ice");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1038),
    title: "AI Template",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Remove AI Template from the game, trash an installed resource: Pass a piece of ice. Use this ability only during an encounter with a piece of ice.",
    capabilityText: [
      { capabilityKey: pass, actionLabel: "Trash a resource to pass the ICE" },
    ],
    localizations: {
      fr: {
        title: "Modèle d’IA",
        rulesText:
          "Retirez Modèle d’IA de la partie, effacez une ressource installée : Franchissez une glace. N’utilisez cette capacité que lors d’une rencontre avec une glace.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("remove_source_and_sacrifice_resource_pass_ice"),
            actionLabel: "Effacer une ressource installée pour franchir la glace",
          },
        ],
      },
      de: {
        title: "KI-Vorlage",
        rulesText:
          "Entferne diese Karte aus dem Spiel, trashe eine installierte Ressource: Passiere ein ICE. Nutze diese Fähigkeit nur während einer Begegnung mit einem ICE.",
        capabilityText: [
          {
            capabilityKey: pass,
            actionLabel: "Eine installierte Ressource trashen und das ICE passieren",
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
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r001--ki-vorlage--ai-template (Chrysalid Matrix 1.1e2, Runner S. 1, Zeile 1, Spalte 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ai"],
      numeric: {
        installCost: 0,
        memoryCost: 2,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: pass,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "during_run",
        costs: [
          { kind: "remove_source", amount: 1 },
          {
            kind: "trash_installed_card",
            amount: 1,
            scope: "runner_rig_resource",
          },
        ],
        condition: { kind: "current_encounter_ice" },
        effects: [
          { kind: "pass_current_encountered_ice", visibility: "public" },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "safe_probe_run" },
      { kind: "strategic_role", role: "survival_tool" },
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
      printingId: "chrysalid_matrix_cm-r001",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R001",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
