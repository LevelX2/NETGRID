import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(175),
    title: "Poisoned Water Supply",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if you have at least two connections in play. Trash two connections. Give the Corp 1 Bad Publicity point. \n\n(At 7 Bad Publicity, the Corp loses even if it meets victory conditions simultaneously.)",
    localizations: {
      fr: {
        title: "Eau potable empoisonnée",
        rulesText:
          "Ne jouez cette carte que si vous avez au moins deux contacts en jeu.\n\nEffacez deux contacts. Donnez 1 point de mauvaise publicité à la Corpo.\n\n(À 7 points de mauvaise publicité, la Corpo perd, même si elle remplit en même temps ses conditions de victoire.)",
      },
      de: {
        title: "Vergiftetes Trinkwasser",
        rulesText:
          "Nur mit mindestens 2 installierten Kontakten. Trashe 2 Kontakte und gib der Korp 1 Schlechte Publicity.\n\n(Ab 7 Schlechter Publicity verliert die Korp, auch bei gleichzeitigem Erfüllen anderer Siegbedingungen.)",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_117_poisoned-water-supply",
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
        credits: 4,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    runnerEventLongtail: {
      capabilityKey: capabilityKey("trash_two_connections_add_bad_publicity"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "trash_installed_runner_connections_then_add_bad_publicity",
      count: 2,
      badPublicity: 1,
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "bad_publicity_pressure",
      },
      {
        kind: "risk_interpretation",
        risk: "installed_connection_sacrifice",
        severity: "high",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_117_poisoned-water-supply",
      setId: "proteus",
      collectorNumber: "P117",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
