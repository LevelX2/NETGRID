import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(167),
    title: "Frame-Up",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if you made a successful run on both HQ and R&D this turn. Give the Corp 1 Bad Publicity point. Give the Corp 1 additional Bad Publicity point if you liberated or trashed any Black Ops cards during those runs. \n\n(At 7 Bad Publicity, the Corp loses even if it meets victory conditions simultaneously.)",
    localizations: {
      fr: {
        title: "Fausse accusation",
        rulesText:
          "Ne jouez cette carte que si vous avez effectué un piratage réussi du HQ et un piratage réussi de la R&D ce tour-ci.\n\nDonnez 1 point de mauvaise publicité à la Corpo. Donnez-lui 1 point de mauvaise publicité supplémentaire si vous avez volé ou effacé au moins une carte Opération secrète pendant ces piratages.\n\n(À 7 points de mauvaise publicité, la Corpo perd, même si elle remplit en même temps ses conditions de victoire.)",
      },
      de: {
        title: "Untergeschoben",
        rulesText:
          "Nur nach erfolgreichen Runs auf HQ und F&E in diesem Zug. Gib der Korp 1 Schlechte Publicity; 1 weitere, falls du dabei Black-Ops-Karten gestohlen oder getrasht hast.\n\n(Ab 7 Schlechter Publicity verliert die Korp, auch bei gleichzeitigem Erfüllen anderer Siegbedingungen.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_109_frame-up",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["bad_publicity"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: {
        kind: "fixed",
        credits: 2,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("on_play_bad_publicity_from_run_history"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "runner_made_successful_hq_and_rd_runs_this_turn",
        },
        effects: [
          {
            kind: "add_bad_publicity_from_frame_up_history",
            baseAmount: 1,
            additionalAmount: 1,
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
        role: "pressure_rnd",
      },
      {
        kind: "plan_role",
        role: "pressure_hq",
      },
      {
        kind: "line_support",
        lineKey: "runner.hq_pressure",
        support: "supports",
      },
      {
        kind: "line_support",
        lineKey: "runner.rnd_pressure",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_109_frame-up",
      setId: "proteus",
      collectorNumber: "P109",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
