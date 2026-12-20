import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(157),
    title: "Viral Pipeline",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "After each successful run on Archives, HQ, or R&D, put a Socket counter in that data fort. Socket counter from Archives, Socket counter from HQ, and Socket counter from R&D: Give the Corp a Pipe counter. Each Pipe counter causes the Corp to forgo an action at the start of each of its turns.\n\n(The Corp may remove all Virus counters at any time, but must then forgo its next three actions.)",
    capabilityText: [
      {
        capabilityKey: capabilityKey("convert_socket_set_to_pipe_counter"),
        actionLabel: "Convert Socket counters into a Pipe counter",
      },
    ],
    localizations: {
      fr: {
        title: "Pipeline viral",
        rulesText:
          "Après chaque piratage réussi des Archives, du HQ ou de la R&D, placez un pion Socket dans ce fort de données. Pion Socket des Archives, pion Socket du HQ et pion Socket de la R&D : donnez à la Corpo un pion Pipe. Au début de chacun de ses tours, la Corpo renonce à une action par pion Pipe.\n\n(La Corpo peut retirer tous les pions Virus à tout moment, mais doit alors renoncer à ses trois prochaines actions.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("convert_socket_set_to_pipe_counter"),
            actionLabel: "Convertir les pions Socket en un pion Pipe",
          },
        ],
      },
      de: {
        title: "Virenpipeline",
        rulesText:
          "Nach jedem erfolgreichen Run auf HQ, F&E oder das Archiv: Lege dort 1 Socket-Counter ab.\n\nJe 1 Socket-Counter aus HQ, F&E und dem Archiv: Die Korp erhält 1 Pipe-Counter. Zu Beginn jedes Korp-Zugs setzt sie je Pipe-Counter 1 Aktion aus.\n\n(Die Korp darf jederzeit alle Virus-Counter entfernen; dafür setzt sie ihre nächsten drei Aktionen aus.)",
        capabilityText: [
          {
            capabilityKey: capabilityKey("convert_socket_set_to_pipe_counter"),
            actionLabel: "Socket-Counter in einen Pipe-Counter umwandeln",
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
        reference: "onr_proteus_099_viral-pipeline",
      },
      {
        source: "project_ruling",
        reference:
          "docs/architecture/deck-library/format-validation.md#quellengebundene-regeln",
        note: "Classic rule revision classic-2026-12-06, sourced from TRQ 9: https://www.arasaka.de/content/articles/trq/trq09/article1.html. Format restrictions and general errata remain distinct.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    unique: {
      kind: "unique_by_title",
      controller: "runner",
      onlyInFormats: ["revised_constructed"],
    },
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["virus"],
      numeric: {
        installCost: 3,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    virusCounter: {
      capabilityKey: capabilityKey("central_success_add_socket_counter"),
      addressability: ["plan", "action", "quote", "debug"],
      counterKind: "pipe",
      addOnSuccessfulRun: {
        server: "central",
        counterScope: { kind: "attacked_central_server_pool" },
        amount: 1,
        visibility: "public",
      },
      startOfCorpTurn: {
        kind: "forgo_actions_per_counter",
        counterSource: "corp_purgeable_runner_virus_counter",
        amountPerCounter: 1,
        visibility: "public",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("convert_socket_set_to_pipe_counter"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_paid",
        costs: [
          {
            kind: "corp_purgeable_runner_virus_counter",
            counterType: "socket_archives",
            server: "archives",
            amount: 1,
          },
          {
            kind: "corp_purgeable_runner_virus_counter",
            counterType: "socket_hq",
            server: "hq",
            amount: 1,
          },
          {
            kind: "corp_purgeable_runner_virus_counter",
            counterType: "socket_rd",
            server: "rd",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "add_corp_purgeable_runner_virus_counter",
            counterType: "pipe",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "multi_central_virus_pressure",
      },
      {
        kind: "plan_role",
        role: "corp_action_denial",
      },
      { kind: "strategic_role", role: "engine_piece" },
      {
        kind: "risk_interpretation",
        risk: "virus_purge_risk",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_099_viral-pipeline",
      setId: "proteus",
      collectorNumber: "P099",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
