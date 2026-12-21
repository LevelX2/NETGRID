import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1213),
    title: "Word on the Street",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Search your stack for up to 3 cyberpunk resources, show them to the Corp, and bring them into your hand. Reshuffle your stack afterwards.",
    localizations: {
      de: {
        title: "Gerüchte von der Straße",
        rulesText:
          "Durchsuche deinen Stack nach bis zu 3 Cyberpunk-Ressourcen, zeige sie der Korp und nimm sie auf die Hand. Mische danach deinen Stack.",
      },
      fr: {
        title: "La rumeur court",
        rulesText:
          "Cherchez jusqu’à 3 ressources Cyberpunk dans votre pile, montrez-les à la Corpo et prenez-les en main. Mélangez ensuite votre pile.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r036--gerüchte-von-der-straße--word-on-the-street",
        note: "RIP-R036; Runner S. 5, Zeile 1, Spalte 4. Bis zu drei Cyberpunk-Ressourcen aus dem Stack werden ausgewählt, gezeigt und in den Grip genommen. Der Stack wird auch bei null Treffern neu gemischt.",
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
      playCost: { kind: "fixed", credits: 1 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        kind: "on_play",
        costs: "printed",
        capabilityKey: capabilityKey(
          "on_play_search_stack_for_cyberpunk_resources",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        effects: [
          {
            kind: "search_stack_to_grip",
            filter: "cyberpunk_resource",
            selectionCount: 3,
            optional: true,
            revealToCorp: true,
            shuffleAfterwards: true,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r036",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R036",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
