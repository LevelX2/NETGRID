import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(673),
    title: "Flanking Run",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Make a run. During that run, the credit cost to rez ICE on the data fort currently being run on is increased by 1 credit for each other data fort with at least one rezzed piece of ice.",
    flavorText: "They had all turned toward the wrong door.",
    localizations: {
      fr: {
        title: "Piratage de flanc",
        rulesText:
          "Effectuez un piratage. Pendant ce piratage, le coût en crédits pour rezzer une glace sur le fort actuellement attaqué augmente de 1 par autre fort qui possède au moins une glace rezzée.",
        flavorText: "Ils s’étaient tous tournés vers la mauvaise porte.",
      },
      de: {
        title: "Flankenangriff",
        rulesText:
          "Führe einen Run durch. Während dieses Runs erhöht sich der Creditpreis zum Rezzen von ICE auf dem gerade angegriffenen Datenfort um 1 für jedes andere Datenfort mit mindestens einem gerezzten ICE.",
        flavorText: "Sie hatten sich alle der falschen Tür zugewandt.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r30",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r30:90abc4c85d718941550676376bf952fa247e17a14acdbb4e75e534bb5b986cbd",
      },
      {
        source: "project_ruling",
        reference: "studio-revision:a6de805f-738c-405a-96b3-be5b97c5bc93",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: ["sabotage"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 2 },
      strength: {
        kind: "not_applicable",
      },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("flanking_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        effects: [
          {
            kind: "make_run",
            target: {
              kind: "chosen_server",
            },
            corpRezCostSurcharge: {
              kind: "per_other_fort_with_rezzed_ice",
              amountPerFort: 1,
            },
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
        role: "pressure_remote",
      },
      {
        kind: "plan_role",
        role: "tax_corp_rez",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r30",
      setId: "maintenance-window",
      collectorNumber: "MW-R30",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
