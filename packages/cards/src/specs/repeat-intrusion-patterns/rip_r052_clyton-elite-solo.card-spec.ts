import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1263),
    title: "Clyton, Elite Solo",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A, discard a card: Select a rezzed or exposed node or upgrade. If the cost to play the discarded card is greater than the trash cost of the selected card, trash the selected card at no cost.\nThe Corp may take an action and pay [6] to return Clyton, Elite Solo to the Runner's hand.",
    localizations: {
      de: {
        title: "Clyton, Elite-Solo",
        rulesText:
          "A, wirf eine Karte ab: Wähle eine gerezzte oder exponierte Node oder ein gerezztes oder exponiertes Upgrade. Übersteigen die Spielkosten der abgeworfenen Karte die Trashkosten der gewählten Karte, trashe die gewählte Karte kostenlos.\nDie Korp darf eine Aktion ausgeben und [6] zahlen, um „Clyton, Elite-Solo“ auf die Hand des Runners zurückzugeben.",
      },
      fr: {
        title: "Clyton, solo d’élite",
        rulesText:
          "A, défaussez une carte : Choisissez un Node ou une Extension rezzé ou exposé. Si le coût de jeu de la carte défaussée est supérieur au coût d’effacement de la carte choisie, effacez gratuitement cette dernière.\nLa Corpo peut dépenser une action et payer [6] pour renvoyer Clyton, solo d’élite dans la main du Runner.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r052--clyton-elite-solo--clyton-elite-solo",
        note: "RIP-R052; Runner Seite 7, Zeile 1, Spalte 4. Eine Aktion plus ein echter Abwurf; nur strikt größere gedruckte Basiskosten erlauben den Trash. Gleichstand verbraucht den Abwurf, trasht aber kein Ziel.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "solo", "unique"],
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
      capabilityKey: capabilityKey("discard_grip_then_trash_public_root"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "discard_grip_then_trash_cheaper_public_root",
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
        capabilityKey: capabilityKey("discard_grip_then_trash_public_root"),
        annotations: [
          { kind: "plan_owner", owner: "runner.resource_lifecycle" },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r052",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R052",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
