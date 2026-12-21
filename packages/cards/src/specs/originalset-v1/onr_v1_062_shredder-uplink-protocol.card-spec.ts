import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(274),
    title: "Shredder Uplink Protocol",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Make a run on the Archives. If run is successful, do not access cards from the Archives; instead, treat run as a successful run on HQ.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_make_run",
        ),
        actionLabel: "Run Archives",
      },
    ],
    localizations: {
      fr: {
        title: "Protocole relais Destructeur",
        rulesText:
          "A: Effectuez un piratage sur les Archives. S’il réussit, n’accédez à aucune carte des Archives ; considérez-le à la place comme un piratage réussi sur le HQ.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_make_run",
            ),
            actionLabel: "Pirater les Archives",
          },
        ],
      },
      de: {
        title: "Schredder-Uplink",
        rulesText:
          "A: Führe einen Run auf das Archiv durch. Ist er erfolgreich, greife nicht auf Karten im Archiv zu; behandle ihn stattdessen als erfolgreichen Run auf HQ.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_runner_main_make_run",
            ),
            actionLabel: "Run auf das Archiv",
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
        reference: "onr_v1_062_shredder-uplink-protocol",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 4,
        memoryCost: 2,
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
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_runner_main_make_run",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          {
            kind: "action",
            amount: 1,
          },
        ],
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "central_server",
              server: "archives",
            },
            accessServerOverride: "hq",
            successfulRunServerOverride: "hq",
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
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "run_pressure",
      },
      {
        kind: "strategic_role",
        role: "enabler",
      },
      {
        kind: "strategy_anchor",
        strategyKey: "runner.hq_pressure",
      },
      {
        kind: "line_support",
        lineKey: "runner.hq_pressure",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_062_shredder-uplink-protocol",
      setId: "originalset-v1",
      collectorNumber: "062",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
