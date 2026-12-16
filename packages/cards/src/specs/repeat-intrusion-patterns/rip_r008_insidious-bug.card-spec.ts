import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1185),
    title: "Insidious Bug",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Whenever you pass an unrezzed piece of ice, give it a bug counter. The Corp cannot rez ice that has 2 or more bug counters.\n\nThe Corp may remove all virus counters by forgoing its next three actions.",
    localizations: {
      de: {
        title: "Heimtückischer Bug",
        rulesText:
          "Lege jedes Mal, wenn du ein ungerezztes ICE passierst, einen Bugmarker darauf. Die Korp kann kein ICE mit mindestens 2 Bugmarkern rezzen.\n\nDie Korp darf alle Virusmarker entfernen, indem sie auf ihre nächsten drei Aktionen verzichtet.",
      },
      fr: {
        title: "Bug insidieux",
        rulesText:
          "Chaque fois que vous franchissez une glace inactive, placez un marqueur Bug dessus. La Corpo ne peut pas activer une glace portant au moins 2 marqueurs Bug.\n\nLa Corpo peut retirer tous les marqueurs Virus en renonçant à ses trois prochaines actions.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r008--heimtückischer-bug--insidious-bug",
        note: "RIP-R008, Original-PDF S. 1, Zeile 2 Spalte 4. Jeder tatsächliche Durchgang gibt je aktiver Kopie einen Marker auf dieses installierte ungerezzte ICE. Die Sperre gehört zum ICE, nicht zur Virusquelle.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["virus"],
      numeric: {
        installCost: 3,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    runnerUtilityLongtail: {
      capabilityKey: capabilityKey(
        "runner_utility_pass_unrezzed_ice_bug_counter",
      ),
      addressability: ["plan", "quote", "debug"],
      kind: "pass_unrezzed_ice_bug_counter",
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r008",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R008",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
