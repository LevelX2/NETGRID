import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1013),
    title: "Word on the Street",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Runner must pay [2], in addition to any other costs, to install resources. Ignore this effect unless Runner is tagged.\nOnly one unique card of a particular name can be in play at a time. If for some reason more than one is in play, trash all but one.",
    localizations: {
      fr: {
        title: "Bruits de la rue",
        rulesText:
          "Pour installer des ressources, le Runner doit payer [2] en plus de tous les autres coûts. Ignorez cet effet si le Runner n’est pas tagué.\nUne seule carte unique de chaque titre peut être en jeu. Si plusieurs exemplaires sont en jeu, effacez-les tous sauf un.",
      },
      de: {
        title: "Stadtgespräch",
        rulesText:
          "Der Runner muss zusätzlich zu allen anderen Kosten [2] zahlen, um Ressourcen zu installieren. Ignoriere diesen Effekt, solange der Runner nicht getaggt ist.\nEs darf jeweils nur eine einzigartige Karte desselben Namens im Spiel sein. Sind mehrere im Spiel, trashe alle bis auf eine.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c013--stadtgespräch--word-on-the-street (Chrysalid Matrix 1.1e2, Korp S. 2, Zeile 2, Spalte 1)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["node", "gray ops", "unique"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    modifiers: [
      {
        kind: "runner_install_cost",
        operation: "increase",
        amount: 2,
        activeWhile: "rezzed",
        sourceZone: "corp_root",
        appliesTo: { cardType: "resource", runnerTagged: true },
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "tag_punish" },
      { kind: "strategic_role", role: "punish_payoff" },
      { kind: "strategy_anchor", strategyKey: "corp.tag_trace_punish" },
      {
        kind: "tactic_interpretation",
        signal: "tag.payoff",
        use: "tag.payoff",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c013",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C013",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
