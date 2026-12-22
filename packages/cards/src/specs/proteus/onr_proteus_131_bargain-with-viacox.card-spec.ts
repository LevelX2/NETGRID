import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(189),
    title: "Bargain with Viacox",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Starting on your next turn, gain an extra action each turn, which you must use if possible. Roll a die at turn start for its type:\n1: Draw a card. 2: Gain [1].\n3: Run R&D. 4: Run HQ.\n5: Run a subsidiary data fort.\n6: Reveal a random card from your hand to the Corp and play or install it.",
    localizations: {
      fr: {
        title: "Pacte avec Viacox",
        rulesText:
          "À partir de votre prochain tour, gagnez une action supplémentaire par tour. Vous devez l’utiliser si possible. Au début de votre tour, lancez un dé pour déterminer cette action :\n1 : Piochez une carte.\n2 : Gagnez [1].\n3 : Piratez la R&D.\n4 : Piratez le HQ.\n5 : Piratez un fort de données secondaire.\n6 : Révélez à la Corpo une carte choisie au hasard dans votre main, puis jouez-la ou installez-la.",
      },
      de: {
        title: "Pakt mit Viacox",
        rulesText:
          "Ab deinem nächsten Zug erhältst du je Zug eine zusätzliche Aktion, die du nach Möglichkeit nutzen musst. Würfle zu Zugbeginn für ihre Art:\n1: Karte ziehen. 2: [1] erhalten.\n3: Run auf F&E. 4: Run auf HQ.\n5: Run auf ein Neben-Datenfort.\n6: Zeige der Korp eine zufällige Handkarte und spiele oder installiere sie.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "onr_proteus_131_bargain-with-viacox",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr_proteus",
      subtypes: ["random"],
      numeric: {
        installCost: 3,
        memoryCost: null,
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
    uniqueDirectLongtail: {
      capabilityKey: capabilityKey("runner_start_turn_forced_random_action"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "runner_start_turn_forced_random_action",
      startsTurnAfterInstall: true,
      mustTakeIfPossible: true,
      outcomes: [
        { dieRoll: 1, action: "draw_card" },
        { dieRoll: 2, action: "gain_credit" },
        { dieRoll: 3, action: "make_run_rd" },
        { dieRoll: 4, action: "make_run_hq" },
        { dieRoll: 5, action: "make_run_remote" },
        {
          dieRoll: 6,
          action: "reveal_random_grip_card_to_corp_and_play_or_install",
        },
      ],
      visibility: "hidden_info_barrier",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "random_persistent_action_capacity",
      },
      {
        kind: "strategic_role",
        role: "support_tool",
      },
      {
        kind: "risk_interpretation",
        risk: "random_forced_action",
        severity: "high",
        rationale:
          "Each turn grants exactly one forced random action; several outcomes can create an unwanted run or reveal and play a random Grip card.",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "onr_proteus_131_bargain-with-viacox",
      setId: "proteus",
      collectorNumber: "P131",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
