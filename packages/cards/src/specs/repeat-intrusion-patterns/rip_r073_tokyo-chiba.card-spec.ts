import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

const draw = capabilityKey("draw_three_cards_once_per_turn");

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1274),
    title: "Tokyo-Chiba",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    capabilityText: [{ capabilityKey: draw, actionLabel: "Draw three cards" }],
    rulesText:
      "A: Draw three cards. Once per turn.\nOnly one Territory can be in play. Installing a Territory trashes all older ones. The Corp cannot trash Territories.",
    localizations: {
      de: {
        title: "Tokio-Chiba",
        capabilityText: [
          { capabilityKey: draw, actionLabel: "Ziehe drei Karten" },
        ],
        rulesText:
          "A: Ziehe 3 Karten. Nutze diese Fähigkeit nur einmal pro Zug.\nEs darf nur ein Territorium im Spiel sein. Installierst du ein neues, trashe alle älteren. Die Korp kann keine Territorien trashen.",
      },
      fr: {
        title: "Tokyo-Chiba",
        rulesText:
          "A : Piochez 3 cartes. N’utilisez cette capacité qu’une fois par tour.\nUn seul Territoire peut être en jeu. Si vous en installez un, effacez les précédents. La Corpo ne peut pas effacer de Territoires.",
        capabilityText: [
          { capabilityKey: draw, actionLabel: "Piocher trois cartes" },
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
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r073--tokio-chiba--tokyo-chiba",
        note: "RIP-R073, PDF S. 10. Draw uses the normal private ordered Stack. Territory exclusivity and immunity apply without an upkeep cost.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["territory"],
      numeric: {
        installCost: 4,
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
    abilities: [
      {
        capabilityKey: draw,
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
            kind: "draw_cards",
            recipient: "controller",
            amount: 3,
            visibility: "public",
          },
        ],
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      { kind: "plan_role", role: "draw_for_answers" },
      { kind: "plan_role", role: "resource_value_engine" },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r073",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R073",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
