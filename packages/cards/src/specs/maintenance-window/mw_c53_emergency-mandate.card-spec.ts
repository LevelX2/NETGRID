import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(724),
    title: "Emergency Mandate",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "While this agenda is in the Corporation's score area, do 2 net damage to the Runner after the first time they receive at least 1 tag each turn.",
    localizations: {
      fr: {
        title: "Mandat d’urgence",
        rulesText:
          "Tant que cet Agenda est dans la zone de score de la Corpo, infligez 2 points de dégâts réseau au Runner juste après la première fois qu’il reçoit au moins 1 tag à chaque tour.",
      },
      de: {
        title: "Notfallvollmacht",
        rulesText:
          "Solange diese Agenda im Punktebereich der Korp liegt, verursache 2 Netzwerkschaden am Runner, nachdem er in einem Zug erstmals mindestens 1 Tag erhalten hat.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-8e488958-58e3-475d-a681-e84a2e887011:ba5b776e7bc2b85730a95b8277fe500163c5208e930ec2089736de98235a7870",
      },
      {
        source: "project_ruling",
        reference: "docs/architecture/engine/damage-runtime-architecture.md",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["black_ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 5,
        agendaPoints: 3,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    scoredAgenda: {
      capabilityKey: capabilityKey("first_runner_tag_each_turn_damage"),
      addressability: ["plan", "quote", "debug"],
      kind: "first_runner_tag_each_turn_damage",
      damageType: "net",
      amount: 2,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c53",
      setId: "maintenance-window",
      collectorNumber: "MW-C53",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
