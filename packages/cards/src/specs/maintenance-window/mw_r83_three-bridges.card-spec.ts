import { cardDefinitionId, capabilityKey, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1327),
    title: "Three Bridges",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "At the start of your turn, place 2 credits from the bank on each of the HQ, R&D and Archives fields on Three Bridges.\nAfter a successful run on one of those forts, take all credits from the corresponding field.\nAt the end of your turn, remove all remaining credits from Three Bridges.",
    localizations: {
      fr: {
        title: "Trois Ponts",
        rulesText:
          "Au début de votre tour, placez 2 crédits de la banque sur chacune des cases HQ, R&D et Archives de « Trois Ponts ».\nAprès un piratage réussi contre l’un de ces forts, prenez tous les crédits de la case correspondante.\nÀ la fin de votre tour, retirez tous les crédits restants de « Trois Ponts ».",
      },
      de: {
        title: "Dreibrücken",
        rulesText:
          "Zu Beginn deines Zuges lege aus der Bank je 2 Credits auf die drei Felder HQ, F&E und Archiv dieser Karte. Nach einem erfolgreichen Run auf eines dieser Forts nimm alle Credits vom entsprechenden Feld. Entferne am Ende deines Zuges alle verbliebenen Credits von Dreibrücken.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "docs/set-design/sets/maintenance-window/cost-curve-draft.md#dreibrücken--three-bridges--ressource-ort--installation-7",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 7,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerCentralRunCreditBanks: {
      capabilityKey: capabilityKey("take_matching_central_success_bank"),
      addressability: ["plan", "quote", "debug"],
      kind: "refill_on_runner_start_take_on_matching_success",
      credits: { hq: 2, rd: 2, archives: 2 },
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "recover_economy" }],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r83",
      setId: "maintenance-window",
      collectorNumber: "MW-R83",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
