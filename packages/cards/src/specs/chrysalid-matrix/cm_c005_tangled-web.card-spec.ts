import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1005),
    title: "Tangled Web",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "If Runner accesses Tangled Web, give Runner a Tangle counter, even if Tangled Web is not installed. Ignore this effect if Runner accesses Tangled Web from the Archives. If Tangled Web is accessed from R&D, Runner must show it to you. Each Tangle counter does 3 Net damage at the start of each run. Remove all Tangle counters at the end of the turn.",
    localizations: {
      de: {
        title: "Verstrickung",
        rulesText:
          "Greift der Runner auf diese Karte zu, gib ihm einen Verstrickungsmarker, auch wenn diese Karte nicht installiert ist. Ignoriere diesen Effekt bei Zugriffen aus dem Archiv. Greift der Runner aus F&E auf diese Karte zu, muss er sie dir zeigen.\nJeder Verstrickungsmarker verursacht zu Beginn jedes Runs 3 Netzwerkschaden. Entferne am Ende des Zuges alle Verstrickungsmarker.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c005--verstrickung--tangled-web (Chrysalid Matrix 1.1e2, Korp S. 1, Zeile 2, Spalte 2)",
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
        capabilityKey: capabilityKey("access_add_tangle_counter"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed", "hq", "rd", "archives"],
        ignoreIfAccessedFrom: ["archives"],
        revealIfAccessedFrom: ["rd"],
        installedSourceActivation: "any_rez_state",
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "add_runner_counter",
            counterType: "tangle",
            amount: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    runnerCounterEffects: [
      {
        capabilityKey: capabilityKey("tangle_counter_run_start_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        counterType: "tangle",
        expiresAtTurnEnd: true,
        runStart: {
          kind: "damage",
          damageType: "net",
          amountPerCounter: 3,
          preventable: true,
          visibility: "public",
        },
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
      printingId: "chrysalid_matrix_cm-c005",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C005",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
