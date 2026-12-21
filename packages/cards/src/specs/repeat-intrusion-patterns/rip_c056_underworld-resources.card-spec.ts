import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1156),
    title: "Underworld Resources",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Trash a unique non-hidden resource at no cost or take a card from the Runner's trash and remove it from the game. Gain 2 Bad Publicity points.",
    localizations: {
      de: {
        title: "Kontakte zur Unterwelt",
        rulesText:
          "Trashe kostenlos eine einzigartige, nicht verborgene Ressource oder nimm eine Karte aus der Ablage des Runners und entferne sie aus dem Spiel. Erhalte 2 Punkte schlechte Publicity.",
      },
      fr: {
        title: "Contacts de la pègre",
        rulesText:
          "Effacez gratuitement une ressource unique non cachée ou retirez de la partie une carte du tas du Runner. Gagnez 2 points de Mauvaise publicité.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c056--kontakte-zur-unterwelt--underworld-resources",
        note: "RIP-C056; Korp Seite 7, Zeile 2, Spalte 4. Genau ein legales Ziel; zwei Punkte schlechte Publicity auch wenn der Trash verhindert wird.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["gray_ops", "bad_publicity"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: {
        kind: "fixed",
        credits: 4,
      },
      strength: {
        kind: "not_applicable",
      },
    },
    corpUtility: {
      capabilityKey: capabilityKey(
        "corp_utility_runner_public_zone_disruption",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "trash_unique_resource_or_remove_heap_then_bad_publicity",
      badPublicity: 2,
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c056",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C056",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
