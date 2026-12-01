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
      "After each successful run during which you passed at least one piece of ice, put 1 Chaos virus counter on the Corp. Rezzed and unrezzed ice both count; breaking all subroutines is not required. Troublemaker only needs to be active when the run becomes successful.\n\nChaos virus counters form a shared, public pool on the Corp. To rez a piece of ice, the Corp must pay 1 credit for each complete pair of Chaos virus counters in that pool, in addition to all other applicable rez costs. After the rez is actually performed, remove all pairs counted for this payment. An unpaired Chaos virus counter remains. All complete pairs must be paid for; partial payment is not allowed. A rez that is not performed removes no Chaos virus counters.\n\nThis additional cost and pair removal apply only once per rez, regardless of the number of installed or active copies of Troublemaker. The pool and its cost effect persist even with no copy installed.\n\nChaos virus counters are virus counters and follow the normal rules for virus purging. Purging removes counters, not the installed program. Pair removal does not remove any other virus counters.",
    localizations: {
      de: {
        title: "Störenfried",
        rulesText:
          "Nach jedem erfolgreichen Run, während dessen du mindestens ein ICE passiert hast, lege 1 Chaos-Virusmarker auf die Korp. Gerezztes und ungerezztes ICE zählen; vollständiges Brechen ist nicht erforderlich. Störenfried muss nur beim Erfolg aktiv sein.\n\nChaos-Virusmarker bilden einen gemeinsamen offenen Vorrat auf der Korp. Um ein ICE zu rezzen, muss die Korp zusätzlich zu den sonst geltenden Rezkosten 1 Credit je vollständigem Paar Chaos-Virusmarker in diesem Vorrat bezahlen. Nach dem tatsächlich ausgeführten Rez entferne alle dafür berechneten Paare. Ein ungepaarter Chaos-Virusmarker bleibt liegen. Sämtliche vollständigen Paare müssen bezahlt werden; eine Teilzahlung ist nicht möglich. Ein nicht ausgeführter Rez entfernt keine Chaos-Virusmarker.\n\nDieser Zuschlag und Paarverbrauch gelten nur einmal je Rez, unabhängig von der Anzahl installierter oder aktiver Kopien von Störenfried. Der Vorrat und seine Kostenwirkung bleiben auch ohne installierte Kopie bestehen.\n\nChaos-Virusmarker sind Virusmarker und unterliegen den normalen Regeln für Virusbereinigung. Diese entfernt Marker, nicht das installierte Programm. Der Paarverbrauch entfernt keine anderen Virusmarker.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r33:9f8826e8f074d83ae42948a5b8cfc05de0bb1f676cbb7e03295146aa9bf5591c",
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
