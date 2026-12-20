import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1299),
    title: "Linc, Patchman",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Prevent 3 meat damage after the first each turn.\n\nThe Corp may trash Linc, Patchman by taking an action to spend [2].",
    localizations: {
      de: {
        title: "Linc, Sanitäter",
        rulesText:
          "Verhindere in jedem Zug die nächsten 3 Punkte Fleischschaden nach dem ersten Punkt.\n\nDie Korp darf eine Aktion ausgeben und [2] zahlen, um „Linc, Sanitäter“ zu trashen.",
      },
      fr: {
        title: "Linc, secouriste",
        rulesText:
          "Après le premier dégât physique de chaque tour, prévenez 3 dégâts physiques.\n\nLa Corpo peut effacer Linc, secouriste en dépensant une action et [2].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r062--linc-sanitäter--linc-patchman",
        note: "Original-PDF Runner S. 8, Z. 2 Sp. 2. Die deutsche Quelle benennt ausdrücklich den ersten Punkt, nicht das erste Paket. Schützt bis zu drei weitere Punkte Fleischschaden pro Zug nach dem ersten Punkt, der Linc nach anderen automatischen Effekten erreicht; frühere tatsächlich erhaltene Punkte desselben Zuges zählen. Andere Schadensarten oder vorher vollständig aufgefangene Fleischschaden-Versuche öffnen die Schwelle nicht. Nicht verhinderbarer Fleischschaden kann sie öffnen, verringert aber das Schutzbudget nicht. Gleiche Linc-Kopien erweitern das Intervall derselben drei Punkte nicht.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "medtech"],
      numeric: {
        installCost: 2,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    damagePreventionSources: [
      {
        kind: "damage_prevention",
        capabilityKey: capabilityKey(
          "damage_prevention_sources_automatic_per_turn",
        ),
        addressability: ["plan", "quote", "debug"],
        application: "automatic",
        leaveFirstDamagePointEachTurn: true,
        damageTypes: ["meat"],
        amount: 3,
        limit: { kind: "per_turn", amount: 3 },
        cost: { kind: "none" },
        priority: 110,
        visibility: "public",
      },
    ],
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_trash_linc_source"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_trash_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 2 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "survive_meat_damage" },
      { kind: "strategic_role", role: "defensive_tool" },
      {
        kind: "line_support",
        lineKey: "runner.survival_defense",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r062",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R062",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
