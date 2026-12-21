import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1030),
    title: "Perpetual Motion Machine",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ You may pay [1] to put one advancement counter on an installed card in this fort that can be advanced.",
    localizations: {
      fr: {
        title: "Machine à mouvement perpétuel",
        rulesText:
          "→ Vous pouvez payer [1] pour placer un pion Avancement sur une carte installée dans ce fort qui peut être avancée.",
      },
      de: {
        title: "Perpetuum mobile",
        rulesText:
          "→ Du darfst [1] zahlen, um einen Entwicklungsmarker auf eine in diesem Fort installierte Karte zu legen, die entwickelt werden kann.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c030--perpetuum-mobile--perpetual-motion-machine (Chrysalid Matrix 1.1e2, Korp S. 4, Zeile 1, Spalte 3)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry", "ai"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 5,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 5 },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "corp_optional_paid_same_fort_advancement",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "corp_optional_paid_same_fort_advancement",
        creditCost: 1,
        counterAmount: 1,
        target: "installed_advanceable_same_fort",
        visibility: "public",
      },
    ],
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
      printingId: "chrysalid_matrix_cm-c030",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C030",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
