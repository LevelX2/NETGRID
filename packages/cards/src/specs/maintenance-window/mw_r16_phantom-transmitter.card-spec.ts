import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
/** Canonical active Maintenance Window card. */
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
      "At trace start during your run, before payments, you may trash Phantom Transmitter as a cost: End the trace with a final unsuccessful result.\n\nAllowed even with Crash Space active, overriding its automatic success and extra tag. No success effects of this trace occur.",
    localizations: {
      fr: {
        title: "Émetteur fantôme",
        rulesText:
          "Au début d’une Trace pendant votre piratage, avant les paiements, vous pouvez effacer « Émetteur fantôme » comme coût : mettez fin à la Trace sur un résultat définitif d’échec.\n\nVous pouvez utiliser cette capacité même si « Piaule de secours » est active : elle annule sa réussite automatique et son tag supplémentaire. Aucun effet de réussite de cette Trace ne se produit.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trace_start_final_failure"),
            actionLabel: "Faire échouer cette Trace",
          },
        ],
      },
      de: {
        title: "Phantomsender",
        capabilityText: [
          {
            capabilityKey: capabilityKey("trace_start_final_failure"),
            actionLabel: "Aufspürversuch endgültig erfolglos beenden",
          },
        ],
        rulesText:
          "Zu Beginn eines Aufspürversuchs während deines Runs, vor den Zahlungen, darfst du Phantomsender als Kosten trashen: Beende den Aufspürversuch endgültig erfolglos.\n\nAuch bei aktivem Crash Space erlaubt; übergeht dessen automatischen Erfolg und zusätzlichen Tag. Keine Erfolgsfolgen dieses Aufspürversuchs.",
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
      setId: "maintenance-window",
      collectorNumber: "MW-R16",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
