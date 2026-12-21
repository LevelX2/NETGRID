import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(641),
    title: "Vesper H-4",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Your maximum hand size is increased by 4.\n\nWhen you would suffer Net damage, you may trash this hardware as a cost: Prevent up to 3 of that damage.",
    flavorText: "Vesper promised order. I only needed more options.",
    localizations: {
      fr: {
        title: "Vesper H-4",
        rulesText:
          "La taille maximale de votre main augmente de 4.\n\nLorsque vous devriez subir des dégâts réseau, vous pouvez effacer ce matériel pour prévenir jusqu’à 3 de ces dégâts.",
        flavorText: "Vesper promettait de l’ordre. Je voulais seulement plus de choix.",
      },
      de: {
        title: "Vesper H-4",
        rulesText: "Deine maximale Handgröße ist um 4 erhöht.\n\nWürdest du Netzwerkschaden erleiden, darfst du diese Hardware trashen, um bis zu 3 davon zu verhindern.",
        flavorText: "Vesper versprach Ordnung. Ich brauchte nur mehr Möglichkeiten.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "card:mw-r14",
      },
      {
        source: "project_ruling",
        reference:
          "studio:card:mw-r14:68c9da0e606c93cb5cd94c90eb4a912178d5d350a7b239141657624c8ab6d0bb",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "neutral_demo",
      subtypes: [],
      numeric: {
        installCost: 4,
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
      maxHandSizeBonus: 4,
    },
    modifiers: [
      {
        kind: "hand_size",
        operation: "increase",
        amount: 4,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    damagePreventionSources: [
      {
        capabilityKey: capabilityKey("damage_prevention_sources_trash_source"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage_prevention",
        damageTypes: ["net"],
        amount: 3,
        amountMode: "up_to",
        cost: { kind: "trash_source" },
        priority: 120,
        visibility: "public",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-r14",
      setId: "maintenance-window",
      collectorNumber: "MW-R14",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
