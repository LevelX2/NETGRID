import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1267),
    title: "Bootstrap, Rogue Sysop",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A, discard a card: Trash a piece of black ice with a rez cost less than or equal to the cost to play the discarded card.\nThe Corp may take an action and pay [6] to return Bootstrap, Rogue Sysop to the Runner's hand.",
    localizations: {
      de: {
        title: "Bootstrap, abtrünniger Sysop",
        rulesText:
          "A, wirf eine Karte ab: Trashe ein Black ICE, dessen Rezkosten höchstens so hoch sind wie die Spielkosten der abgeworfenen Karte.\nDie Korp darf eine Aktion ausgeben und [6] zahlen, um „Bootstrap, abtrünniger Sysop“ auf die Hand des Runners zurückzugeben.",
      },
      fr: {
        title: "Bootstrap, administrateur renégat",
        rulesText:
          "A, défaussez une carte : Effacez une Glace noire dont le coût de rez est inférieur ou égal au coût de jeu de la carte défaussée.\nLa Corpo peut dépenser une action et payer [6] pour renvoyer Bootstrap, administrateur renégat dans la main du Runner.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r050--bootstrap-abtrünniger-sysop--bootstrap-rogue-sysop",
        note: "RIP-R050, PDF S. 7. Die kalkulatorische ID 1227 ist belegt; eigene App-ID 1267. Die Korp-Rückgabe kostet eine Aktion und sechs Credits. Nur öffentlich bekanntes installiertes Black ICE mit gedruckten Rezkosten bis zum gedruckten Preis der konkreten Grip-Karte ist ein Ziel; Gleichstand ist erlaubt.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "netrunner", "unique"],
      numeric: {
        installCost: 6,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    unique: { kind: "unique_by_title", controller: "runner" },
    runnerDiscardPriceRootTrash: {
      capabilityKey: capabilityKey("discard_grip_then_trash_public_black_ice"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "discard_grip_then_trash_public_black_ice",
      visibility: "public",
    },
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_return_resource_source"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "corp_return_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 6 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [],
    capabilities: [
      {
        capabilityKey: capabilityKey(
          "discard_grip_then_trash_public_black_ice",
        ),
        annotations: [
          { kind: "plan_owner", owner: "runner.resource_lifecycle" },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r050",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R050",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
