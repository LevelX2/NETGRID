import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1199),
    title: "Data Fort Technical Readouts",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run. During this run, the Corp must pay [1] to rez ice, in addition to the normal cost.",
    localizations: {
      de: {
        title: "Technische Pläne des Datenforts",
        rulesText:
          "Führe einen Run durch. Während dieses Runs muss die Korp zum Rezzen von ICE zusätzlich zu den normalen Kosten [1] zahlen.",
      },
      fr: {
        title: "Plans techniques du fort de données",
        rulesText:
          "Effectuez un piratage. Pendant celui-ci, la Corpo doit payer [1] en plus du coût normal pour rezzer une glace.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-R.pdf#page=3",
        note: "RIP-R022; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. The surcharge applies to all ice rezzed during this run, not only ice on the attacked fort.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 5 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("on_play_run_with_rez_surcharge"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "chosen_server" },
            corpRezCostSurcharge: { kind: "fixed", amount: 1 },
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "pressure_remote" },
      { kind: "plan_role", role: "tax_corp_rez" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r022",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R022",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
