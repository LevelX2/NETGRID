import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1043),
    title: "Rainmaker",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[0]: Break subroutine on a piece of ice with the chosen keyword.\n[4]: +2 strength.\n[0]: Choose a keyword, other than ice, code gate, wall, or sentry, on any rezzed piece of ice. Use this ability only once. You may use this ability during an encounter with a piece of ice.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("choose_keyword_from_rezzed_ice_once"),
        actionLabel: "Choose a keyword on rezzed ICE",
      },
    ],
    localizations: {
      fr: {
        title: "Faiseur de pluie",
        rulesText:
          "[0] : Neutralisez une routine d’une glace qui porte le mot-clé choisi.\n[4] : +2 en force.\n[0] : Choisissez un mot-clé sur une glace rezzée de votre choix, à l’exception de Glace, Porte de code, Mur ou Sentinelle. N’utilisez cette capacité qu’une fois. Vous pouvez l’utiliser pendant une rencontre avec une glace.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("choose_keyword_from_rezzed_ice_once"),
            actionLabel: "Choisir un mot-clé sur une glace rezzée",
          },
        ],
      },
      de: {
        title: "Regenmacher",
        rulesText:
          "[0]: Brich eine Subroutine eines ICE mit dem gewählten Schlüsselwort.\n[4]: +2 Stärke.\n[0]: Wähle auf einem beliebigen gerezzten ICE ein anderes Schlüsselwort als ICE, Code Gate, Wall oder Sentry. Nutze diese Fähigkeit nur einmal. Du darfst sie während einer Begegnung mit einem ICE nutzen.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("choose_keyword_from_rezzed_ice_once"),
            actionLabel: "Ein Schlüsselwort eines gerezzten ICE wählen",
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
          "docs/spoiler/chrysalid-matrix.md#cm-r006--regenmacher--rainmaker (Chrysalid Matrix 1.1e2, Runner S. 1, Zeile 2, Spalte 3)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 4,
        memoryCost: 2,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    icebreakerSubtypeChange: {
      capabilityKey: capabilityKey("choose_keyword_from_rezzed_ice_once"),
      addressability: ["plan", "action", "quote", "debug"],
      timing: "runner_main_or_encounter",
      limit: "once_until_selected",
      choices: [],
      cost: { clicks: 0, credits: 0 },
      fromRezzedIce: {
        excludedKeywords: ["ice", "code_gate", "wall", "sentry"],
        resetOnLeave: true,
      },
      visibility: "public",
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("break_selected_keyword_zero"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 0 },
        matches: { kind: "selected_ice_subtype" },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 4 },
        amount: 2,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r006",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R006",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
