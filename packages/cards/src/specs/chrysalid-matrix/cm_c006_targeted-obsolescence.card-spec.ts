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
      "When Runner accesses Targeted Obsolescence, you may pay [2] to give Runner an Obsolescence counter, even if Targeted Obsolescence is not installed. Ignore this effect if Runner accesses Targeted Obsolescence from the Archives. If Targeted Obsolescence is accessed from R&D, Runner must show it to you. Every two Obsolescence counters reduce Runner’s MU by 1. The Runner may take an action to pay [4] to remove an Obsolescence counter.",
    localizations: {
      de: {
        title: "Gezielte Obsoleszenz",
        rulesText:
          "Greift der Runner auf diese Karte zu, darfst du [2] zahlen, um ihm einen Obsoleszenzmarker zu geben, auch wenn diese Karte nicht installiert ist. Ignoriere diesen Effekt bei Zugriffen aus dem Archiv. Greift der Runner aus F&E auf diese Karte zu, muss er sie dir zeigen.\nJe zwei Obsoleszenzmarker verringern die MU des Runners um 1. Der Runner darf eine Aktion ausgeben und [4] zahlen, um einen Obsoleszenzmarker zu entfernen.",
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
