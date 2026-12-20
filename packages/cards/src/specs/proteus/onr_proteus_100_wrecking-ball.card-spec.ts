import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(158),
    title: "Wrecking Ball",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[0]: Break wall subroutine.\n\n[2]: +1 strength.\n\nWhenever you break a wall subroutine with Wrecking Ball, lose [1] from a stealth card.",
    localizations: {
      fr: {
        title: "Boule de démolition",
        rulesText:
          "[0]: Neutralisez une routine de Mur.\n\n[2]: +1 en force.\n\nChaque fois que vous neutralisez une routine de Mur avec Boule de démolition, perdez [1] depuis une carte avec Furtivité.",
      },
      de: {
        title: "Abrissbirne",
        rulesText:
          "[0]: Breche eine Wall-Subroutine.\n\n[2]: +1 Stärke.\n\nFür jede mit Abrissbirne gebrochene Wall-Subroutine verlierst du [1] von einer Karte mit Tarnung.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_100_wrecking-ball",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["icebreaker", "noisy"],
      numeric: {
        installCost: 4,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 2,
      },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("break_wall_with_stealth_tradeoff"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 0,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "wall",
        },
        onSuccessfulBreak: [
          {
            kind: "lose_bits_from_stealth_sources",
            amount: 1,
            sourceMode: "single_stealth_card",
            optionalIfUnavailable: true,
            trigger: "per_subroutine",
          },
        ],
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("pump_strength_one"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: {
          kind: "credit",
          amount: 2,
        },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "safe_probe_run",
      },
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [
      {
        capabilityKey: capabilityKey("break_wall_with_stealth_tradeoff"),
        annotations: [
          {
            kind: "target_preference",
            purpose: "spend_least_needed_stealth_credit_source",
            preferences: [
              "least_needed_stealth_credit_source",
              "preserve_current_run_credit_reserve",
            ],
            avoid: ["only_remaining_relevant_stealth_source"],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_100_wrecking-ball",
      setId: "proteus",
      collectorNumber: "P100",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
