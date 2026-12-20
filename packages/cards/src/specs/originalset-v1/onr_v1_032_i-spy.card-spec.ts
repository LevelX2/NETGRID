import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(244),
    title: "I Spy",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[T]: Put a Spy counter in a data fort. A Spy counter exposes all cards installed inside or on a fort containing it. The Corp may remove a Spy counter by taking an action to pay [4]. Use this ability only immediately after a successful run on that fort.",
    localizations: {
      fr: {
        title: "Je vous espionne",
        rulesText:
          "[T]: Placez un pion Spy dans un fort de données. Un pion Spy expose toutes les cartes installées dans ou sur le fort qui le contient. La Corpo peut retirer un pion Spy en consacrant une action à payer [4]. N’utilisez cette capacité qu’immédiatement après un piratage réussi sur ce fort.",
      },
      de: {
        title: "Ich sehe was",
        rulesText:
          "[T]: Lege einen Spy-Counter in ein Datenfort. Er exponiert alle in oder auf diesem Datenfort installierten Karten. Die Korp kann ihn für eine Aktion und [4] entfernen. Nur unmittelbar nach einem erfolgreichen Run auf dieses Datenfort.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_v1_032_i-spy",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 0,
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
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey(
        "runner_utility_longtail_successful_run_fort_counter_expose",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "successful_run_fort_counter_expose",
      timing: "immediately_after_successful_run_on_that_fort",
      cost: { kind: "trash_source" },
      counter: {
        type: "spy",
        amount: 1,
        location: "attacked_data_fort",
        persistence: "until_fort_collapses",
      },
      exposure: {
        target: "all_cards_inside_or_on_fort",
        duration: "while_counter_present",
        threshold: 1,
      },
      corpRemoveAbility: {
        clicks: 1,
        credits: 4,
        amount: 1,
      },
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "information",
      },
      {
        kind: "plan_role",
        role: "information_tool",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_v1_032_i-spy",
      setId: "originalset-v1",
      collectorNumber: "032",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
