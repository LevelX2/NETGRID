import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(722),
    title: "Line Nine",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "The first time during your turn that you advance one of your cards installed inside this fort using the basic Advance action, you may pay 1 credit per active copy of Line Nine in this fort to place 1 additional advancement counter on that card.",
    localizations: {
      fr: {
        title: "Ligne neuf",
        rulesText:
          "La première fois pendant votre tour que vous avancez l’une de vos cartes installées dans ce fort avec l’action d’avancement de base, vous pouvez payer 1 crédit par exemplaire actif de Ligne neuf dans ce fort pour placer 1 pion d’avancement supplémentaire sur cette carte.",
      },
      de: {
        title: "Linie Neun",
        rulesText:
          "Wenn du in deinem Zug zum ersten Mal eine eigene Karte im Inneren dieses Forts mit der Grundaktion Entwickeln entwickelst, darfst du 1 Credit pro aktiver Linie Neun in diesem Fort bezahlen, um 1 zusätzlichen Entwicklungsmarker auf diese Karte zu legen.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "project_ruling",
        reference:
          "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-8a9f1987-2461-4676-96f5-866afc8a27dd:0286b995442e4590b49e5323bf8bbde94c56a791b970b35681c792b848be0507",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["asset"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 3,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    normalAdvanceReward: {
      capabilityKey: capabilityKey("first_root_advance_paid_counter"),
      addressability: ["plan", "action", "quote", "debug"],
      availability: "corp_installed",
      trigger: "first_own_root_basic_advance_per_fort",
      optional: true,
      creditCost: 1,
      creditCostBasis: "per_active_copy_in_fort",
      amount: 1,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c51",
      setId: "maintenance-window",
      collectorNumber: "MW-C51",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
