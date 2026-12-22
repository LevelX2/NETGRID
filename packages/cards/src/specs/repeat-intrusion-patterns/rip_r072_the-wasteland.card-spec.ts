import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const shield = capabilityKey("damage_prevention_sources_automatic_per_turn");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1273),
    title: "The Wasteland",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Reduce your hand size by 1.\nPrevent the first 2 meat damage each turn.\n\nOnly one Territory can be in play. Installing a Territory trashes all older ones. The Corp cannot trash Territories.",
    localizations: {
      de: {
        title: "Das Ödland",
        rulesText:
          "Senke dein Handkartenlimit um 1.\nVerhindere die ersten 2 Punkte Fleischschaden jedes Zuges.\n\nEs darf nur ein Territorium im Spiel sein. Installierst du ein neues, trashe alle älteren. Die Korp kann keine Territorien trashen.",
      },
      fr: {
        title: "Les terres dévastées",
        rulesText:
          "La taille maximale de votre main est réduite de 1.\nPrévenez les 2 premiers dégâts physiques de chaque tour.\n\nUn seul Territoire peut être en jeu. Si vous en installez un, effacez les précédents. La Corpo ne peut pas effacer de Territoires.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r072--das-ödland--the-wasteland",
        note: "RIP-R072, PDF S. 9. The first two preventable meat damage points are absorbed automatically, across packets in either side's turn. Increasing damage happens first; no optional prevention choice is substituted.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["territory"],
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
    runnerTerritory: {
      kind: "replace_older_territories",
      immuneToCorpTrash: true,
    },
    modifiers: [
      {
        kind: "hand_size",
        operation: "decrease",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      },
    ],
    damagePreventionSources: [
      {
        kind: "damage_prevention",
        capabilityKey: shield,
        addressability: ["plan", "quote", "debug"],
        application: "automatic",
        damageTypes: ["meat"],
        amount: 2,
        limit: { kind: "per_turn", amount: 2 },
        cost: { kind: "none" },
        priority: 110,
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "build_rig" },
      { kind: "plan_role", role: "survive_meat_damage" },
      { kind: "strategic_role", role: "defensive_tool" },
      {
        kind: "line_support",
        lineKey: "runner.survival_defense",
        support: "supports",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r072",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R072",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
