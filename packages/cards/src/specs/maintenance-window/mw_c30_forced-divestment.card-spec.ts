import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(663),
    title: "Forced Divestment",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("trash_resource_from_wide_faceup_board"),
        actionLabel: "Trash a face-up Runner resource",
      },
    ],
    rulesText:
      "Play Forced Divestment only if the Runner has at least 4 face-up installed resources.\n\nTrash 1 face-up installed resource controlled by the Runner of your choice.",
    localizations: {
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "trash_resource_from_wide_faceup_board",
            ),
            actionLabel: "Offene Runner-Ressource trashen",
          },
        ],
        title: "Entflechtung",
        rulesText:
          "Spiele Entflechtung nur, falls der Runner mindestens 4 offen installierte Ressourcen hat.\n\nTrashe 1 offen installierte Ressource des Runners deiner Wahl.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c30:546aca268523f55566f8fd76a6913a0572597cc634d0157b88094d4d89341083",
        note: "Canonical revision 0492c44d-29e8-4cee-b81a-aeb846184184",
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
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 3 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey("trash_resource_from_wide_faceup_board"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "trash_runner_resources",
      minimumFaceupResources: 4,
      faceupOnly: true,
      min: 1,
      max: 1,
      selectionOrdering: "unordered",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "strategic_role", role: "punish_payoff" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "mw_c30_forced_divestment",
      setId: "maintenance-window",
      collectorNumber: "MW-C30",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
