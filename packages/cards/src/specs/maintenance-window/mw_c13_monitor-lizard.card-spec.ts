import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(654),
    title: "Monitor Lizard",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "While Monitor Lizard is the only piece of ice on its data fort, it has +3 strength.\n\n→ The Runner loses 2 credits, or all remaining credits if fewer.\n\n→ End the run.",
    flavorText: "“The bite didn’t hurt. The bill did.”",
    localizations: {
      fr: {
        title: "Varan de surveillance",
        rulesText:
          "Tant que « Varan de surveillance » est la seule glace de son fort de données, elle gagne +3 en force.\n\n→ Le Runner perd 2 crédits, ou tous ses crédits s’il en a moins.\n\n→ Mettez fin au piratage.",
        flavorText: "« La morsure n’a pas fait mal. La facture, si. »",
      },
      de: {
        title: "Waran",
        rulesText:
          "Solange Waran das einzige ICE seines Datenforts ist, hat es +3 Stärke.\n\n→ Der Runner verliert 2 Credits, soweit vorhanden.\n\n→ Beende den Run.",
        flavorText: "„Der Biss tat nicht weh.\nDie Rechnung schon.“",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-c13",
        note: "Studio revision 7194201e-d108-4d08-a59b-dd8bc220e827",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-c13:233903958a480f3cea4a2be5fb32776d4093a497a93b3aa09eaa211fc5e3c4bd",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 1 },
    },
    modifiers: [
      {
        kind: "ice_strength",
        operation: "increase",
        amount: 3,
        activeWhile: "rezzed",
        sourceZone: "corp_installed",
        visibility: "public",
        appliesTo: {
          side: "corp",
          cardType: "ice",
          sourceCardOnly: true,
          position: "only",
        },
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("printed_subroutines_runner_lose_credits"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_lose_credits",
        amount: 2,
      },
      {
        capabilityKey: capabilityKey("printed_subroutines_end_the_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "protect_hq" },
      { kind: "plan_role", role: "protect_rnd" },
      {
        kind: "tactic_interpretation",
        signal: "corp.remote_protection",
        use: "corp.remote_protection",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c13",
      setId: "maintenance-window",
      collectorNumber: "MW-C13",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
