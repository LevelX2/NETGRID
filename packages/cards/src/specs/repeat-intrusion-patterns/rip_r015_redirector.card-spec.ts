import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1192),
    title: "Redirector",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Break a code gate or wall subroutine.\n\n[2]: Break a sentry subroutine.\n\n[1]: +1 strength.\n\nRedirector can only use credits from stealth cards.",
    localizations: {
      de: {
        title: "Umleiter",
        rulesText:
          "[1]: Brich eine Code-Gate- oder Wall-Subroutine.\n\n[2]: Brich eine Sentry-Subroutine.\n\n[1]: +1 Stärke.\n\nUmleiter darf nur Credits von Karten mit Tarnung verwenden.",
      },
      fr: {
        title: "Redirecteur",
        rulesText:
          "[1] : Neutralisez une routine d’une Porte de code ou d’un Mur.\n\n[2] : Neutralisez une routine d’une Sentinelle.\n\n[1] : +1 en force.\n\nRedirecteur ne peut utiliser que des crédits de sources Furtivité.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r015--umleiter--redirector",
        note: "RIP-R015, PDF S. 2. Die zwei Preise gehören zu getrennten Angeboten. Bei einem ICE mit mehreren passenden Untertypen sind beide Angebote vorhanden. Kein Einsatz normaler Credits.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "stealth"],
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
    icebreakerCreditSourceRestriction: "stealth",
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("stealth_break_code_gate_or_wall"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 1 },
        matches: {
          kind: "ice_subtype_any_of",
          subtypes: ["code_gate", "wall"],
        },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("stealth_break_sentry"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 2 },
        matches: { kind: "ice_subtype", subtype: "sentry" },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 1 },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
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
      printingId: "repeat_intrusion_patterns_rip-r015",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R015",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
