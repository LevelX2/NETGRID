import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1189),
    title: "Ninja",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[0], trash a stealth card: Trash the encountered ice if Ninja has at least its strength.\n\n[2]: +1 strength.\n\nNinja can only use credits from stealth cards.",
    localizations: {
      de: {
        title: "Ninja",
        rulesText:
          "[0], trashe eine Karte mit Tarnung: Trashe das ICE, dem du begegnest, wenn Ninja mindestens dessen Stärke hat.\n\n[2]: +1 Stärke.\n\nNinja darf nur Credits von Karten mit Tarnung verwenden.",
      },
      fr: {
        title: "Ninja",
        rulesText:
          "[0], effacez une carte Furtivité : Effacez la glace rencontrée si la force de Ninja est au moins égale à la sienne.\n\n[2] : +1 en force.\n\nNinja ne peut utiliser que des crédits de sources Furtivité.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "docs/spoiler/repeat-intrusion-patterns.md#rip-r012--ninja",
        note: "RIP-R012, PDF S. 2. Gewählte installierte Tarnkarte ist ein Preis; das feste ICE-Ziel ist die aktuelle Begegnung. Trash ist kein Bruch und kein Passieren.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "killer"],
      numeric: {
        installCost: 5,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 0 },
    },
    icebreakerCreditSourceRestriction: "stealth",
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey("trash_stealth_to_trash_current_ice"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "strength_bound_stealth_trash",
      visibility: "public",
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: { kind: "credit", amount: 2 },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r012",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R012",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
