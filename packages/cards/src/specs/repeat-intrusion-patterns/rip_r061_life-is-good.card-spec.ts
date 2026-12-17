import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const shuffleAndLook = capabilityKey(
  "shuffle_stack_then_privately_look_at_top",
);
const shuffleTrash = capabilityKey("shuffle_runner_trash");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1280),
    title: "Life is Good",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A: Shuffle your stack. Look at the top card of your stack.\n\nA: Shuffle your trash.",
    capabilityText: [
      {
        capabilityKey: shuffleAndLook,
        actionLabel: "Shuffle stack and look at the top card",
      },
      { capabilityKey: shuffleTrash, actionLabel: "Shuffle trash" },
    ],
    localizations: {
      de: {
        title: "Das Leben ist schön",
        rulesText:
          "A: Mische deinen Stack. Sieh dir die oberste Karte deines Stacks an.\n\nA: Mische deine Ablage.",
        capabilityText: [
          {
            capabilityKey: shuffleAndLook,
            actionLabel: "Stack mischen und oberste Karte ansehen",
          },
          { capabilityKey: shuffleTrash, actionLabel: "Ablage mischen" },
        ],
      },
      fr: {
        title: "La vie est belle",
        rulesText:
          "A : Mélangez votre pile. Regardez la carte du dessus de votre pile.\n\nA : Mélangez votre défausse.",
        capabilityText: [
          {
            capabilityKey: shuffleAndLook,
            actionLabel: "Mélanger la pile et regarder la carte du dessus",
          },
          { capabilityKey: shuffleTrash, actionLabel: "Mélanger la défausse" },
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
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r061--das-leben-ist-schön--life-is-good",
        note: "Original-PDF S. 8, Zeile 2, Spalte 1. Rechnerische App-ID 1238 belegt. Beide Aktionen getrennt: Shuffle im Stack vor der privaten Ansicht genau einer Karte; weder ziehen noch umordnen. Die andere Aktion permutiert nur die öffentliche Runner-Ablage. Keine Kopien ändern die Art der Wirkung.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["bbs"],
      numeric: {
        installCost: 0,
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
        capabilityKey: shuffleAndLook,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          {
            kind: "shuffle_runner_pile",
            pile: "stack",
            visibility: "hidden_info_barrier",
          },
          {
            kind: "private_look",
            zone: "runner_stack",
            count: 1,
            visibility: "hidden_info_barrier",
          },
        ],
      },
      {
        capabilityKey: shuffleTrash,
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "runner_main",
        costs: [{ kind: "action", amount: 1 }],
        effects: [
          { kind: "shuffle_runner_pile", pile: "heap", visibility: "public" },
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
      printingId: "repeat_intrusion_patterns_rip-r061",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R061",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
