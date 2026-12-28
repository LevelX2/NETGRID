import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(242),
    title: "Grubb",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    flavorText:
      "“There’s no such thing as an impenetrable wall.\nJust bad teeth.”",
    rulesText:
      "[1]: Break wall subroutine.\n\n[2]: +1 strength for the remainder of this run.",
    localizations: {
      fr: {
        title: "Grubb",
        flavorText:
          "« Les murs impénétrables, ça n’existe pas.\nLes mauvaises dents, si. »",
        rulesText:
          "[1]: Neutralisez une routine de Mur.\n\n[2]: +1 en force jusqu’à la fin de ce piratage.",
      },
      de: {
        title: "Grubb",
        flavorText:
          "„Es gibt keine undurchdringlichen Mauern.\nNur schlechte Zähne.“",
        rulesText:
          "[1]: Breche eine Wall-Subroutine.\n\n[2]: +1 Stärke für den Rest dieses Runs.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_030_grubb",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "worm"],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 0,
      },
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 1,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "wall",
        },
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: {
          kind: "credit",
          amount: 2,
        },
        amount: 1,
        duration: "current_run",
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
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_030_grubb",
      setId: "originalset-v1",
      collectorNumber: "030",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
