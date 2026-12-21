import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(685),
    title: "In This Order",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run on R&D. If that run is successful on R&D, privately look at the top up to 3 cards of R&D before the first access and put them back on top of R&D in any order. Then resolve accesses normally, including additional accesses and root accesses. This card does not grant any additional accesses.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("rd_run_with_private_top_reorder"),
        actionLabel: "Run on R&D and arrange its top 3 cards before accessing",
      },
    ],
    localizations: {
      fr: {
        title: "Dans cet ordre",
        rulesText:
          "Effectuez un piratage contre la R&D. S’il réussit contre la R&D, avant le premier accès, regardez en privé jusqu’aux 3 premières cartes de la R&D et replacez-les au sommet dans l’ordre de votre choix. Résolvez ensuite les accès normalement, y compris les accès supplémentaires et à la racine. Cette carte n’accorde aucun accès supplémentaire.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("rd_run_with_private_top_reorder"),
            actionLabel: "Pirater la R&D puis réorganiser ses 3 premières cartes avant l’accès",
          },
        ],
      },
      de: {
        title: "In dieser Reihenfolge",
        rulesText:
          "Führe einen Run auf F&E durch. Wenn dieser Run auf F&E erfolgreich ist, sieh dir vor dem ersten Zugriff privat die obersten bis zu 3 Karten von F&E an und lege sie in beliebiger Reihenfolge oben auf F&E zurück. Danach finden die normalen Zugriffe einschließlich zusätzlicher Zugriffe und Root-Zugriffe statt. Diese Karte gewährt keinen zusätzlichen Zugriff.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("rd_run_with_private_top_reorder"),
            actionLabel:
              "Run auf F&E und vor Zugriffen die obersten 3 Karten ordnen",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r31:02629ec19cd6f4325dbd29f18879bb3820f6ad4569e36910608e6500818d6c2a",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 2 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("rd_run_with_private_top_reorder"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: { kind: "central_server", server: "rd" },
            successfulRunRdTopReorderCount: 3,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "safe_probe_run" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r31",
      setId: "maintenance-window",
      collectorNumber: "MW-R31",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
