import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(687),
    title: "Troublemaker",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After each successful run during which you passed ice, put 1 Chaos virus counter on the Corp. Unrezzed ice counts. Troublemaker only needs to be active when the run succeeds.\n\nTo rez ice, the Corp must pay 1 additional credit for each complete pair of Chaos virus counters. After that rez, remove all those pairs. An unpaired counter remains. Apply this additional cost only once per rez.\n\nChaos virus counters form a shared, public pool on the Corp. They are virus counters; the pool and its cost effect persist without Troublemaker.",
    localizations: {
      de: {
        title: "Störenfried",
        rulesText:
          "Nach jedem erfolgreichen Run, in dem du ICE passiert hast, lege 1 Chaos-Virusmarker auf die Korp. Ungerezztes ICE zählt. Störenfried muss nur beim Erfolg aktiv sein.\n\nDie Korp zahlt beim Rez von ICE zusätzlich 1 Credit je vollständigem Paar Chaos-Virusmarker. Entferne nach diesem Rez alle diese Paare. Ein ungepaarter Marker bleibt. Dieser Zuschlag gilt nur einmal je Rez.\n\nChaos-Virusmarker bilden einen gemeinsamen offenen Vorrat auf der Korp. Sie sind Virusmarker; ihr Vorrat und ihre Kostenwirkung bleiben auch ohne Störenfried bestehen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r33:c2641cbea5b62f6fad91d1e50eeecfb3d116a2f74ed4c581fa2a3bac8ae0d67f",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["virus"],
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
    virusCounter: {
      capabilityKey: capabilityKey("successful_run_passed_ice_add_corp_virus"),
      addressability: ["plan", "action", "quote", "debug"],
      counterKind: "chaos",
      publicLabel: "Chaos-Virusmarker",
      addOnSuccessfulRun: {
        timing: "run_success",
        requiresPassedIce: true,
        server: "any",
        counterScope: { kind: "shared_corp_pool" },
        amount: 1,
        visibility: "public",
      },
      iceRezCost: {
        kind: "pay_per_counter_group_then_remove_groups",
        counterSource: "corp_purgeable_runner_virus_counter",
        perCounters: 2,
        creditsPerGroup: 1,
        visibility: "public",
      },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "virus_pressure" },
      {
        kind: "risk_interpretation",
        risk: "virus_purge_risk",
        severity: "medium",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r33",
      setId: "maintenance-window",
      collectorNumber: "MW-R33",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
