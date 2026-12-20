import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(683),
    title: "Tessa Ried, Dispatch",
    side: "corp",
    cardType: "asset",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Action: Look at the top 3 cards of R&D (or all cards if fewer remain) and arrange them on top of R&D in any order. Then draw 1 card.",
    flavorText: "The schedule is already posted. Tessa has just changed it.",
    capabilityText: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_corp_rd_top_reorder_then_draw",
        ),
        actionLabel: "Arrange the top R&D cards, then draw 1",
      },
    ],
    localizations: {
      fr: {
        title: "Tessa Ried, régulatrice",
        rulesText:
          "Action : Regardez les 3 premières cartes de la R&D (ou toutes s’il en reste moins) et replacez-les au sommet de la R&D dans l’ordre de votre choix. Piochez ensuite 1 carte.",
        flavorText: "Le planning est déjà affiché. Tessa vient de le modifier.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("abilities_activated_corp_main_corp_rd_top_reorder_then_draw"),
            actionLabel: "Réorganiser le dessus de la R&D, puis piocher 1 carte",
          },
        ],
      },
      de: {
        title: "Tessa Ried, Disposition",
        rulesText:
          "Eine Aktion: Sieh dir die obersten 3 Karten von F&E an (alle, falls weniger vorhanden sind) und ordne sie in beliebiger Reihenfolge oben auf F&E an. Ziehe danach 1 Karte.",
        flavorText: "Der Plan hängt längst aus. Tessa hat ihn gerade geändert.",
        capabilityText: [
          {
            capabilityKey: capabilityKey(
              "abilities_activated_corp_main_corp_rd_top_reorder_then_draw",
            ),
            actionLabel: "Oberste F&E-Karten ordnen, dann 1 ziehen",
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
          "studio:card:mw-c31:36677660e06cded30611ddfefd79f0ff4438345569f39ee30fc173593b27dd54",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["node"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 3,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey(
          "abilities_activated_corp_main_corp_rd_top_reorder_then_draw",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "corp_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "corp_rd_top_reorder_then_draw",
            maxLookCount: 3,
            drawCount: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c31",
      setId: "maintenance-window",
      collectorNumber: "MW-C31",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
