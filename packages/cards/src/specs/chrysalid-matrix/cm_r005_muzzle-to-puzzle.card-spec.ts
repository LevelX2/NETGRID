import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1042),
    title: "Muzzle-to-Puzzle",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[2]: Break ice subroutine.\n[3]: +2 strength.\n[3], T: The wall or sentry you just passed successfully looses its keyword wall or sentry, and instead gets the keyword code gate. If that ice leaves play, it reverts to its original keyword. Use this ability only if you broke all subroutines on that piece of ice with Muzzle-to-Puzzle, and only immediately after the encounter.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("convert_just_passed_ice_subtype"),
        actionLabel: "Convert the passed ICE to Code Gate",
      },
    ],
    localizations: {
      de: {
        title: "Vom Maulkorb zum Rätsel",
        rulesText:
          "[2]: Brich eine ICE-Subroutine.\n[3]: +2 Stärke.\n[3], T: Hast du gerade eine Wall oder einen Sentry erfolgreich passiert, ersetze auf diesem ICE das Schlüsselwort Wall oder Sentry durch Code Gate. Verlässt dieses ICE das Spiel, erhält es wieder sein ursprüngliches Schlüsselwort. Nutze diese Fähigkeit nur unmittelbar nach der Begegnung und nur, wenn du alle Subroutinen dieses ICE mit diesem Programm gebrochen hast.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("convert_just_passed_ice_subtype"),
            actionLabel: "Passiertes ICE zu Code Gate ändern",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/chrysalid-matrix.md#cm-r005--vom-maulkorb-zum-rätsel--muzzle-to-puzzle (Chrysalid Matrix 1.1e2, Runner S. 1, Zeile 2, Spalte 2)",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 3,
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
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 2 },
        matches: { kind: "any" },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 3 },
        amount: 2,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("convert_just_passed_ice_subtype"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "convert_just_passed_ice_subtype",
      timing: "after_passing_fully_broken_ice",
      from: ["wall", "sentry"],
      to: "code_gate",
      credits: 3,
      trashSource: true,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "chrysalid_matrix_cm-r005",
      setId: "chrysalid-matrix",
      collectorNumber: "CM-R005",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
