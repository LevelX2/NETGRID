import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1006),
    title: "Targeted Obsolescence",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "On access, even if uninstalled, you may pay [2] to give Runner 1 Obsolescence counter. Ignore this in Archives. On access from R&D, Runner must show you this card.\nRunner loses 1 MU per pair of Obsolescence counters.\nRunner, 1 action + [4]: Remove 1 Obsolescence counter.",
    localizations: {
      fr: {
        title: "Obsolescence ciblée",
        rulesText:
          "Lorsque le Runner accède à cette carte, même si elle n’est pas installée, vous pouvez payer [2] pour lui donner 1 pion Obsolescence. Ignorez cet effet dans les Archives. S’il y accède depuis la R&D, il doit vous montrer cette carte.\nLe Runner perd 1 MU par paire de pions Obsolescence.\nRunner, 1 action + [4] : Retirez 1 pion Obsolescence.",
      },
      de: {
        title: "Gezielte Obsoleszenz",
        rulesText:
          "Beim Zugriff darfst du dem Runner für [2] 1 Obsoleszenzmarker geben, auch wenn diese Karte nicht installiert ist. Ignoriere den Effekt im Archiv. Bei Zugriff aus F&E muss er sie dir zeigen.\nFür je 2 Obsoleszenzmarker hat der Runner 1 MU weniger.\nRunner, 1 Aktion + [4]: Entferne 1 Obsoleszenzmarker.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c006--gezielte-obsoleszenz--targeted-obsolescence (Chrysalid Matrix 1.1e2, Korp S. 1, Zeile 2, Spalte 3)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ambush", "node", "virus"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 0,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    accessEffects: [
      {
        capabilityKey: capabilityKey("access_add_obsolescence_counter"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed", "hq", "rd", "archives"],
        ignoreIfAccessedFrom: ["archives"],
        revealIfAccessedFrom: ["rd"],
        cost: { kind: "corp_may_pay_credits", amount: 2 },
        installedSourceActivation: "any_rez_state",
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "add_runner_counter",
            counterType: "obsolescence",
            amount: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    runnerCounterEffects: [
      {
        capabilityKey: capabilityKey(
          "obsolescence_counter_memory_limit_reduction",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        counterType: "obsolescence",
        removeCost: 4,
        memoryLimitReduction: { countersPerGroup: 2, amountPerGroup: 1 },
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_scoring_remote" },
      { kind: "strategic_role", role: "punish_payoff" },
      { kind: "strategy_anchor", strategyKey: "corp.ambush_bluff" },
      {
        kind: "line_support",
        lineKey: "corp.ambush_bluff",
        support: "supports",
      },
      {
        kind: "tactic_interpretation",
        signal: "access.punish",
        use: "access.punish",
      },
      {
        kind: "tactic_interpretation",
        signal: "punish.payoff",
        use: "punish.payoff",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-c006",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C006",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
