import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const search = capabilityKey("search_stack_for_resource_once_per_turn");
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1271),
    title: "The EuroTheater",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [
      {
        capabilityKey: search,
        actionLabel: "Search your stack for a resource",
      },
    ],
    rulesText:
      "A: Search your stack for a resource. Reveal it, put it in your hand, then shuffle. Once per turn.\nStart of your turn: pay [1] or trash this card.\nOnly one Territory can be in play. Installing a Territory trashes all older ones. The Corp cannot trash Territories.",
    localizations: {
      de: {
        title: "Der europäische Schauplatz",
        capabilityText: [
          { capabilityKey: search, actionLabel: "Ressource im Stack suchen" },
        ],
        rulesText:
          "A: Suche eine Ressource in deinem Stack. Zeige sie der Korp, nimm sie auf die Hand und mische deinen Stack. Nutze diese Fähigkeit nur einmal pro Zug.\nZahle zu Beginn deines Zuges [1] oder trashe dieses Territorium.\nEs darf nur ein Territorium im Spiel sein. Installierst du ein neues, trashe alle älteren. Die Korp kann keine Territorien trashen.",
      },
      fr: {
        title: "Le théâtre européen",
        rulesText:
          "A : Cherchez une ressource dans votre pile. Montrez-la à la Corpo, prenez-la en main, puis mélangez votre pile. N’utilisez cette capacité qu’une fois par tour.\nAu début de votre tour, payez [1]\nou effacez ce Territoire.\nUn seul Territoire peut être en jeu. Si vous en installez un, effacez les précédents. La Corpo ne peut pas effacer de Territoires.",
        capabilityText: [
          {
            capabilityKey: search,
            actionLabel: "Chercher une ressource dans la pile",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r070--der-europäische-schauplatz--the-eurotheater",
        note: "RIP-R070, PDF S. 9. App-ID 1271, weil 1247 belegt ist. Die Suche betrifft jede Ressource, nicht nur Cyberpunks. Bei erfolgloser Suche wird trotzdem gemischt. Unterhalt und Territoriumswechsel sind Runner-Trash, nicht Korp-Trash.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["territory"],
      numeric: {
        installCost: 3,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerTerritory: {
      kind: "replace_older_territories",
      immuneToCorpTrash: true,
      upkeepCredits: 1,
    },
    abilities: [
      {
        capabilityKey: search,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "action", amount: 1 }],
        limit: {
          kind: "once_per_turn_per_source",
          scope: "any_ability_on_source",
        },
        effects: [
          {
            kind: "search_stack_to_grip",
            filter: "resource",
            optional: true,
            revealToCorp: true,
            shuffleAfterwards: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [{ kind: "plan_role", role: "draw_for_answers" }],
    capabilities: [
      {
        capabilityKey: search,
        annotations: [
          {
            kind: "target_preference",
            purpose: "generic_stack_search",
            preferences: [
              "best_cards_for_current_plan",
              "best_cards_for_current_state",
            ],
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r070",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R070",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
