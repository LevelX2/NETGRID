import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
/** Bound prototype outside normal discovery; no ordinary pool admission. */
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(644),
    title: "Phantom Transmitter",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When a trace begins during your own run, before any trace payments are made, you may trash Phantom Transmitter as a cost: End that trace with an unsuccessful final result.\n\nThis activation, including trashing Phantom Transmitter as its cost, is allowed even while Crash Space is active. For this trace, this effect takes precedence over Crash Space's automatic success. Crash Space's additional tag and all success effects of that trace do not occur.",
    localizations: {
      de: {
        title: "Phantomsender",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trace_start_final_failure"),
            actionLabel: "Trace endgültig erfolglos beenden",
          },
        ],
        rulesText:
          "Wenn während deines eigenen Runs ein Trace beginnt, bevor Tracezahlungen geleistet werden, darfst du Phantomsender als Kosten trashen: Beende diesen Trace mit dem endgültigen Ergebnis erfolglos.\n\nDiese Aktivierung einschließlich des Selbsttrashens ist auch bei aktivem Crash Space zulässig. Für diesen Trace hat dieser Effekt Vorrang vor Crash Spaces automatischem Erfolg. Crash Spaces zusätzlicher Tag und sämtliche Erfolgsfolgen dieses Traces treten nicht ein.",
      },
    },
    capabilityText: [
      {
        capabilityKey: capabilityKey("trace_start_final_failure"),
        actionLabel: "End this trace unsuccessfully",
      },
    ],
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r16",
        note: "Canonical revision 5fbe1dfa-9214-4acd-b813-a91a5312b6c2; author input 073ba25b0147625582bdf73928fd96df8bd67d690eb263f13d18d479ce0e3040",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r16:392f1e43a6a7ebef5930f91267310f6365bf185424a35c86fe46e7646a553dfd",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    abilities: [
      {
        capabilityKey: capabilityKey("trace_start_final_failure"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "trace_start_window",
        costs: [{ kind: "trash_source", amount: 1 }],
        effects: [
          {
            kind: "finish_trace_unsuccessfully",
            priorityOver: "trace_attempts_auto_success_add_tag",
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "trace_defense" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r16",
      setId: "testset",
      collectorNumber: "MW-R16",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "experimental" },
} satisfies CardSpec;
