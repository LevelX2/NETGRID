import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1266),
    title: "Angel Gibson, Police Chief",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A, discard a card: The Corp must show you cards stored in HQ equal to the cost to play the discarded card.\n\nThe Corp may take an action and pay [6] to return Angel Gibson, Police Chief to the Runner's hand.",
    localizations: {
      de: {
        title: "Angel Gibson, Polizeichef",
        rulesText:
          "A, wirf eine Karte ab: Die Korp muss dir so viele im HQ gespeicherte Karten zeigen, wie die abgeworfene Karte beim Ausspielen kostet.\n\nDie Korp darf eine Aktion ausgeben und [6] zahlen, um „Angel Gibson, Polizeichef“ auf die Hand des Runners zurückzugeben.",
      },
      fr: {
        title: "Angel Gibson, chef de la police",
        rulesText:
          "A, défaussez une carte : La Corpo doit vous montrer autant de cartes stockées dans le HQ que le coût de jeu de la carte défaussée.\n\nLa Corpo peut dépenser une action et payer [6] pour renvoyer Angel Gibson, chef de la police dans la main du Runner.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r047--angel-gibson-polizeichef--angel-gibson-police-chief",
        note: "RIP-R047, PDF S. 6. Die kalkulatorische ID 1224 ist belegt; eigene App-ID 1266. Wie bei Clyton gilt der gedruckte Spiel- oder Installationspreis, ohne Rabatte; variable Spielpreise zählen mit dem Mindestpreis. Die Korp wählt bis zu ihrem tatsächlichen HQ-Bestand, der Runner sieht die Auswahl privat.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "cop", "unique"],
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
    runnerDiscardPriceInspection: {
      capabilityKey: capabilityKey("discard_card_for_private_hq_inspection"),
      addressability: ["action", "plan", "quote", "debug"],
      kind: "discard_grip_then_corp_reveals_hq",
      visibility: "hidden_info_barrier",
    },
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_return_resource_source"),
      addressability: ["action", "plan", "quote", "debug"],
      kind: "corp_return_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 6 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r047",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R047",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
