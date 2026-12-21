import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1200),
    title: "Electronic Interference",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if you made a successful run on HQ this turn. Discard up to 4 cards. The Corp must discard as many cards as you.",
    localizations: {
      de: {
        title: "Elektronische Störung",
        rulesText:
          "Spiele diese Karte nur nach einem erfolgreichen Run auf HQ in diesem Zug. Wirf bis zu 4 Karten ab. Die Korp muss ebenso viele Karten abwerfen wie du.",
      },
      fr: {
        title: "Interférences électroniques",
        rulesText:
          "Ne jouez cette carte que si vous avez réussi un piratage contre le HQ ce tour-ci. Défaussez jusqu’à 4 cartes. La Corpo doit défausser autant de cartes que vous.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r023--elektronische-störung--electronic-interference",
        note: "RIP-R023, PDF S. 3. Die Korp entscheidet anhand der wirklich abgeworfenen Anzahl und wirft höchstens ihre vorhandenen HQ-Karten ab. Kein Runner-Abwurf bedeutet keine Korp-Wahl.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 5 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        capabilityKey: capabilityKey("match_runner_discard_from_hq"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_play",
        costs: "printed",
        condition: {
          kind: "runner_made_successful_run_on_server_this_turn",
          server: "hq",
        },
        effects: [
          {
            kind: "runner_discard_then_corp_match",
            maximum: 4,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r023",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R023",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
