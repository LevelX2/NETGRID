import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1004),
    title: "Lobe Yank",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "If Runner accesses Lobe Yank, give Runner a Yank counter, even if Lobe Yank is not installed. Ignore this effect if Runner accesses Lobe Yank from the Archives. If Lobe Yank is accessed from R&D, Runner must show it to you. Each Yank counter does 1 brain damage at the start of each run. Remove all Yank counters at the end of the turn.",
    localizations: {
      fr: {
        title: "Arrachement du lobe",
        rulesText:
          "Si le Runner accède à « Arrachement du lobe », donnez-lui un pion Arrachement, même si cette carte n’est pas installée. Ignorez cet effet si le Runner y accède depuis les Archives. S’il y accède depuis la R&D, il doit vous montrer cette carte.\nChaque pion Arrachement inflige 1 dégât cérébral au début de chaque piratage. Retirez tous les pions Arrachement à la fin du tour.",
      },
      de: {
        title: "Hirnriss",
        rulesText:
          "Greift der Runner auf diese Karte zu, gib ihm einen Hirnrissmarker, auch wenn diese Karte nicht installiert ist. Ignoriere diesen Effekt bei Zugriffen aus dem Archiv. Greift der Runner aus F&E auf diese Karte zu, muss er sie dir zeigen.\nJeder Hirnrissmarker verursacht zu Beginn jedes Runs 1 Hirnschaden. Entferne am Ende des Zuges alle Hirnrissmarker.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-c004--hirnriss--lobe-yank (Chrysalid Matrix 1.1e2, Korp S. 1, Zeile 2, Spalte 1)",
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
        capabilityKey: capabilityKey("access_add_yank_counter"),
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
            counterType: "yank",
            amount: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
    runnerCounterEffects: [
      {
        capabilityKey: capabilityKey("yank_counter_run_start_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        counterType: "yank",
        expiresAtTurnEnd: true,
        runStart: {
          kind: "damage",
          damageType: "brain",
          amountPerCounter: 1,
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
      printingId: "chrysalid_matrix_cm-c004",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-C004",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
