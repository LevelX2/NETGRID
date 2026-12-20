import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(663),
    title: "We Know Your Friends",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("trash_open_runner_resource_or_look_grip"),
        actionLabel: "Trash an open Runner resource or look at their grip",
      },
    ],
    rulesText:
      "Choose 1:\n\n• Trash 1 face-up installed Connection or Cyberpunk resource controlled by the Runner.\n\n• Look at the Runner’s grip.",
    localizations: {
      fr: {
        title: "On connaît vos amis",
        rulesText:
          "Choisissez 1 option :\n\n• Effacez 1 ressource Contact ou Cyberpunk installée face visible que contrôle le Runner.\n\n• Regardez la main du Runner.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_open_runner_resource_or_look_grip"),
            actionLabel: "Effacer une ressource visible du Runner ou regarder sa main",
          },
        ],
      },
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey("trash_open_runner_resource_or_look_grip"),
            actionLabel: "Offene Runner-Ressource trashen oder die Runnerhand ansehen",
          },
        ],
        title: "Wir kennen deine Freunde",
        rulesText:
          "Wähle einen der folgenden Effekte:\n\n• Trashe 1 offen installierte Ressource des Runners mit dem Subtyp Kontakt oder Cyberpunk deiner Wahl.\n\n• Sieh dir die Hand des Runners an.",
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
      subtypes: ["gray_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 2 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey("trash_open_runner_resource_or_look_grip"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "trash_open_runner_resource_or_look_grip",
      resourceSubtypes: ["connection", "cyberpunk"],
      visibility: "hidden_info_barrier",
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
