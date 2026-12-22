import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1032),
    title: "Top-Down Micromanagement",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Choose two installed pieces of ice and swap them. You may rez either or both pieces of ice after moving them.",
    localizations: {
      fr: {
        title: "Microgestion d’en haut",
        rulesText:
          "Choisissez deux glaces installées et échangez leurs positions.\n\nAprès les avoir déplacées, vous pouvez rezzer l’une d’elles ou les deux.",
      },
      de: {
        title: "Mikromanagement von oben",
        rulesText:
          "Wähle zwei installierte ICE und vertausche sie. Danach darfst du eines davon oder beide rezzen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c032--mikromanagement-von-oben--top-down-micromanagement (Chrysalid Matrix 1.1e2, Korp S. 4, Zeile 2, Spalte 2)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey("swap_two_installed_ice_then_optional_rez"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "swap_two_installed_ice_then_optional_rez",
      targets: 2,
      optionalRez: "swapped_ice_normal_cost",
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_remote" },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c032",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C032",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
