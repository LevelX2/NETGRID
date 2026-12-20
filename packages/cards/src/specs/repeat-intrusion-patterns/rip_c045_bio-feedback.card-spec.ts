import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1145),
    title: "Bio-Feedback",
    side: "corp",
    cardType: "operation",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Play only if Runner has 2 or more tags. Trash up to 2 pieces of cybernetic hardware, then do 2 unpreventable meat damage.",
    localizations: {
      de: {
        title: "Biofeedback",
        rulesText:
          "Spiele diese Karte nur, wenn der Runner mindestens 2 Tags hat. Trashe bis zu 2 kybernetische Hardwarekarten. Verursache danach 2 Fleischschaden. Dieser Schaden kann nicht verhindert werden.",
      },
      fr: {
        title: "Rétroaction biologique",
        rulesText:
          "Ne jouez cette carte que si le Runner a au moins 2 tags. Effacez jusqu’à 2 matériels Cybernétique, puis infligez 2 dégâts physiques qui ne peuvent pas être prévenus.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c045--biofeedback--bio-feedback",
        note: "RIP-C045, Original-PDF S. 6. Auswahl von null bis zwei installierten kybernetischen Hardwarekarten, dann der unabhängige unverhinderbare Schaden.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["black ops"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 3 },
      strength: { kind: "not_applicable" },
    },
    corpUtility: {
      capabilityKey: capabilityKey(
        "corp_utility_trash_cybernetics_then_damage",
      ),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "trash_cybernetics_then_unpreventable_meat_damage",
      minimumRunnerTags: 2,
      maximumTargets: 2,
      damageAmount: 2,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "hardware_pressure" },
      { kind: "strategic_role", role: "punish_payoff" },
      {
        kind: "line_support",
        lineKey: "corp.damage_kill",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c045",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C045",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
