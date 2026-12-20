import { cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1278),
    title: "Interface Upgrade",
    side: "runner",
    cardType: "hardware",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Put [4] from the bank on Interface Upgrade when it is installed. Use these bits only to pay for installing a deck. If you use any of these bits, replace them from the bank at the start of your next turn. If Interface Upgrade is trashed, trash your deck and all of your non-cybernetic hardware.",
    localizations: {
      de: {
        title: "Schnittstellenerweiterung",
        rulesText:
          "Lege bei der Installation [4] aus der Bank auf diese Hardware. Bezahle mit diesen Credits nur die Installation eines Decks. Ersetze verbrauchte Credits zu Beginn deines nächsten Zuges aus der Bank. Wird diese Hardware getrasht, trashe dein Deck und deine gesamte nicht kybernetische Hardware.",
      },
      fr: {
        title: "Mise à niveau de l’interface",
        rulesText:
          "À l’installation de ce matériel, placez-y [4] de la banque. N’utilisez ces crédits que pour installer un Deck. Au début de votre prochain tour, remplacez les crédits dépensés en les prenant à la banque. Si ce matériel est effacé, effacez votre Deck et tous vos matériels non cybernétiques.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r041--schnittstellenerweiterung--interface-upgrade",
        note: "Original-PDF S. 6, Zeile 1, Spalte 1. App-ID 1218 ist bereits vergeben. Deck bezeichnet Hardware mit Deck-Eigenschaft, nicht den Stack. Ein installierter Deck-Kybernetik-Hybrid ist weiterhin ein Deck und wird getrasht; die übrige Cybernetics-Hardware nicht. Der Auslöser ist tatsächlicher Trash der installierten Quelle, nicht sonstiges Verlassen des Spiels.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 1,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    lifecycle: {
      on_install: [
        {
          kind: "add_hosted_credits",
          target: "source",
          amount: 4,
          visibility: "public",
        },
      ],
    },
    restrictedHostedCreditSource: {
      capacity: 4,
      counterType: "bit",
      usableFor: ["install_decks"],
      refresh: {
        timing: "start_of_runner_turn",
        mode: "replace_spent_credits",
      },
    },
    runnerHardwareCollateralOnTrash: {
      kind: "trash_decks_and_non_cybernetic_hardware",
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
      printingId: "repeat_intrusion_patterns_rip-r041",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R041",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
