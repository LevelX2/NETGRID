import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(662),
    title: "Afterimage",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: capabilityKey("recover_faceup_heap_program"),
        actionLabel: "Install a face-up program from the heap",
      },
    ],
    rulesText:
      "1 action, remove Afterimage from the game: Install 1 face-up program from your heap for 2 credits less (minimum 0 credits) without another action.",
    flavorText:
      "One last trace remained in the glass after the light went out.",
    localizations: {
      fr: {
        title: "Image rémanente",
        rulesText:
          "1 action, retirez Image rémanente de la partie : Installez 1 programme face visible de votre tas pour 2 crédits de moins (minimum 0), sans autre action.",
        flavorText: "Une dernière trace est restée dans le verre après l’extinction de la lumière.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("recover_faceup_heap_program"),
            actionLabel: "Installer un programme face visible depuis le tas",
          },
        ],
      },
      de: {
        capabilityText: [
          {
            capabilityKey: capabilityKey("recover_faceup_heap_program"),
            actionLabel: "Offenes Programm aus der Ablage installieren",
          },
        ],
        title: "Nachbild",
        rulesText:
          "1 Aktion, entferne Nachbild aus dem Spiel: Installiere 1 offenes Programm aus deiner Ablage ohne weitere Aktion für 2 Credits weniger (Minimum 0).",
        flavorText:
          "Ein letzter Rest blieb im Glas, als das Licht schon aus war.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r10:859ae04b60b964ba21d7c81940d90935086db8537d8efa686cd202e2bca9ffaa",
        note: "Canonical revision 66df1957-c358-4fe7-9063-83d7336abd94",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 2,
        memoryCost: 1,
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
        capabilityKey: capabilityKey("recover_faceup_heap_program"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },

          { kind: "remove_source", amount: 1 },
        ],
        effects: [
          {
            kind: "install_faceup_heap_program",
            installDiscount: 2,
            visibility: "public",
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
      printingId: "mw_r10_afterimage",
      setId: "maintenance-window",
      collectorNumber: "MW-R10",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
