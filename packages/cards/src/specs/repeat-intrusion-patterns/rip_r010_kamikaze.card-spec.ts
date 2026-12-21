import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1187),
    title: "Kamikaze",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Trash Kamikaze: Break all subroutines on the encountered ice if Kamikaze has at least its strength. Whenever you use this ability, lose all credits from stealth cards.\n\n[2]: +1 strength.",
    localizations: {
      de: {
        title: "Kamikaze",
        rulesText:
          "Trashe Kamikaze: Brich alle Subroutinen des ICE, dem du begegnest, wenn Kamikaze mindestens dessen Stärke hat. Verliere bei jeder Nutzung dieser Fähigkeit alle Credits auf Karten mit Tarnung.\n\n[2]: +1 Stärke.",
      },
      fr: {
        title: "Kamikaze",
        rulesText:
          "Effacez Kamikaze : Neutralisez toutes les routines de la glace rencontrée si la force de Kamikaze est au moins égale à la sienne. Chaque fois que vous utilisez cette capacité, perdez tous les crédits des cartes Furtivité.\n\n[2] : +1 en force.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r010--kamikaze",
        note: "RIP-R010, PDF S. 2. Trash ist der Preis des Stärkeprüfung-gebundenen Gesamtbruchs. Der vollständige Tarnverlust erfolgt einmal je Nutzung und ist keine Zahlung.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "noisy"],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey(
          "trash_source_break_all_and_drain_stealth",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 0 },
        additionalCost: { kind: "trash_source", amount: 1 },
        matches: { kind: "any" },
        breakTarget: "all_matching_subroutines",
        onUse: [{ kind: "drain_all_stealth_credits" }],
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 2 },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "emergency_breaker" },
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
      {
        kind: "risk_interpretation",
        risk: "opportunity_cost",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r010",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R010",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
