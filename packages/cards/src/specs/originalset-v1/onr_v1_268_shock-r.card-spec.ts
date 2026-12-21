import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(480),
    title: "Shock.r",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[Subroutine] Runner cannot break any subroutines of the next piece of ice encountered during the run, and cannot jack out until after that encounter.",
    localizations: {
      fr: {
        title: "Shock.r",
        rulesText:
          "[Subroutine] Le Runner ne peut neutraliser aucune routine de la prochaine glace qu’il rencontre pendant ce piratage et ne peut pas se déconnecter avant la fin de cette rencontre.",
      },
      de: {
        title: "Shock.r",
        rulesText:
          "[Subroutine] Der Runner kann keine Subroutine des nächsten ICE brechen, dem er während dieses Runs begegnet, und kann den Run erst nach dieser Begegnung wieder abbrechen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_268_shock-r",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["ap", "sentry", "stun"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 1,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 3,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey(
          "printed_subroutines_prohibit_break_and_jack_out_next_ice",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "prohibit_break_and_jack_out_next_ice",
        breakTags: ["stun"],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "protect_hq",
      },
      {
        kind: "plan_role",
        role: "protect_rnd",
      },
      {
        kind: "strategic_role",
        role: "tax_tool",
      },
      {
        kind: "line_support",
        lineKey: "corp.ice_tax_glacier",
        support: "supports",
      },
      {
        kind: "strategy_support",
        strategyKey: "corp.ice_tax_glacier",
        role: "tax_tool",
        roleDetail: "next_ice_break_lock_ice",
        confidence: "medium",
        rationale:
          "ICE Semantic Review v1: Shock.r bestätigt corp.ice_tax_glacier nur aus konkreten ICE-Funktionssignalen; Subtypen bleiben Kartendaten.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_268_shock-r",
      setId: "originalset-v1",
      collectorNumber: "268",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
