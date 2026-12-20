import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1060),
    title: "Pug Underwood, Rogue Mechanic",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Gain an action, which you may use only for installing hardware. Use this ability only during your turn and only once per turn.\nOnly one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("paid_hardware_install_action"),
        actionLabel: "Buy hardware install action",
      },
    ],
    localizations: {
      fr: {
        title: "Pug Underwood, mécanicien franc-tireur",
        rulesText:
          "[1]: Gagnez une action utilisable uniquement pour installer du matériel. N’utilisez cette capacité que pendant votre tour et une seule fois par tour.\nUne seule carte unique de chaque titre peut être en jeu. S’il en existe plusieurs exemplaires, effacez-les tous sauf un.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("paid_hardware_install_action"),
            actionLabel: "Acheter une action pour installer du matériel",
          },
        ],
      },
      de: {
        title: "Pug Underwood, Mechaniker auf eigene Faust",
        capabilityText: [
          {
            capabilityKey: capabilityKey("paid_hardware_install_action"),
            actionLabel: "Hardware-Zusatzaktion kaufen",
          },
        ],
        rulesText:
          "[1]: Erhalte eine Aktion, die du nur zur Installation von Hardware nutzen darfst. Nutze diese Fähigkeit nur in deinem Zug und nur einmal pro Zug.\nEs darf jeweils nur eine einzigartige Karte desselben Namens im Spiel sein. Sind mehrere im Spiel, trashe alle bis auf eine.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r023--pug-underwood-mechaniker-auf-eigene-faust--pug-underwood-rogue-mechanic (Chrysalid Matrix 1.1e2, Runner S. 3, Zeile 2, Spalte 2)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["connection", "unique"],
      numeric: {
        installCost: 3,
        memoryCost: null,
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
        capabilityKey: capabilityKey("paid_hardware_install_action"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "credit", amount: 1 }],
        limit: {
          kind: "once_per_turn_per_source",
          scope: "any_ability_on_source",
        },
        effects: [
          {
            kind: "grant_runner_hardware_install_action",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "resource_value_engine" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r023",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R023",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
