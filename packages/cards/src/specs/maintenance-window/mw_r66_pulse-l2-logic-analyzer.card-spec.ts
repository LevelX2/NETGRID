import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1232),
    title: "Pulse L-2 Logic Analyzer",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "1 action + 1 credit: Choose 1 installed piece of ice as this card's measurement target, replacing its previous measurement. Expose the target if it is unrezzed.\nThe first time you encounter the target during the next run you initiate, it gets −2 strength for that encounter and the measurement ends.\nThe measurement ends at the end of that run even if you did not encounter the target.\nIf this card or the target ceases to be installed, the measurement ends.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("measure_ice"),
        actionLabel: "Measure ice",
      },
    ],
    localizations: {
      fr: {
        title: "Analyseur logique Pulse L-2",
        rulesText:
          "1 action + 1 crédit : remplacez la mesure précédente de cette carte en ciblant 1 glace installée. Exposez-la si elle n’est pas rezzée.\n\nLors du prochain piratage que vous lancez, la cible a −2 en force pour votre première rencontre avec elle. La mesure prend alors fin.\n\nElle prend aussi fin à la fin de ce piratage, même sans rencontre, ou si cette carte ou la cible quitte le jeu.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("measure_ice"),
            actionLabel: "Mesurer une glace",
          },
        ],
      },
      de: {
        title: "Puls L-2, Logikanalysator",
        capabilityText: [
          {
            capabilityKey: capabilityKey("measure_ice"),
            actionLabel: "ICE vermessen",
          },
        ],
        rulesText:
          "1 Aktion + 1 Credit: Wähle 1 installiertes ICE als Messziel dieser Karte und ersetze ihre bisherige Messung. Decke das Messziel auf, falls es ungerezzt ist.\nBei deiner ersten Begegnung mit dem Messziel im nächsten von dir begonnenen Run verliert es für diese Begegnung 2 Stärke und die Messung endet.\nAm Ende dieses Runs endet die Messung auch ohne Begegnung.\nWenn diese Karte oder das Messziel die Installation verlässt, endet die Messung.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-40cf6198-8c48-4b93-8c44-8a2b97af4aba:23effcabafc3d3ca7f207ea63813686cd41c576dc1fbc41a6e2f5f1b2fe1ee83",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 1,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("measure_ice"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [
          { kind: "action", amount: 1 },
          { kind: "credit", amount: 1 },
        ],
        effects: [
          {
            kind: "prepare_ice_encounter_strength",
            target: "chosen_installed_ice",
            amount: -2,
            exposeUnrezzed: true,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "information" },
      { kind: "strategic_role", role: "enabler" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r66",
      setId: "maintenance-window",
      collectorNumber: "MW-R66",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
