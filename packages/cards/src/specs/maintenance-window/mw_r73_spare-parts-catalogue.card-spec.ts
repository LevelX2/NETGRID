import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1247),
    title: "Spare Parts Catalogue",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Search your stack for up to 2 pieces of hardware with different names. Reveal them and add them to your hand. Shuffle your stack. You may install 1 of them at normal cost without spending another action.",
    localizations: {
      fr: {
        title: "Catalogue de pièces détachées",
        rulesText:
          "Cherchez dans votre pile jusqu’à 2 cartes de matériel de noms différents. Révélez-les et ajoutez-les à votre main. Mélangez votre pile. Vous pouvez en installer 1 au coût normal sans dépenser d’action supplémentaire.",
      },
      de: {
        title: "Ersatzteilkatalog",
        rulesText:
          "Durchsuche deinen Stack nach bis zu 2 Hardwarekarten mit unterschiedlichen Namen. Zeige sie vor und nimm sie auf die Hand. Mische deinen Stack. Du darfst 1 davon ohne zusätzliche Aktion zu normalen Kosten installieren.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-8c125f12-8384-4f8b-b158-a504bb6061ea:8e41556fcf11ee23c7511d4e79ae6b82534e088998be56cd11947bac2ca56726",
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
      playCost: { kind: "fixed", credits: 1 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("search_hardware_optional_install"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "search_stack_to_grip",
            filter: "hardware",
            optional: true,
            revealToCorp: true,
            shuffleAfterwards: true,
            installFoundCard: true,
            distinctTitleLimit: 2,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "build_rig" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r73",
      setId: "maintenance-window",
      collectorNumber: "MW-R73",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
