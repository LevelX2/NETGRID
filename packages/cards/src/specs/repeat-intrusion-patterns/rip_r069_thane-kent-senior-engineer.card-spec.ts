import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1270),
    title: "Thane Kent, Senior Engineer",
    side: "runner",
    cardType: "resource",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "A, discard a card: If the discarded card is a hardware card, gain credits equal to half its cost to play, rounded up.\nThe Corp may take an action and pay [5] to return Thane Kent, Senior Engineer to the Runner's hand.",
    localizations: {
      de: {
        title: "Thane Kent, leitender Ingenieur",
        rulesText:
          "A, wirf eine Karte ab: Ist die abgeworfene Karte eine Hardwarekarte, erhalte die Hälfte ihrer Spielkosten in Credits, aufgerundet.\nDie Korp darf eine Aktion ausgeben und [5] zahlen, um „Thane Kent, leitender Ingenieur“ auf die Hand des Runners zurückzugeben.",
      },
      fr: {
        title: "Thane Kent, ingénieur principal",
        rulesText:
          "A, défaussez une carte : Si la carte défaussée est un matériel, gagnez la moitié de son coût de jeu en crédits, arrondie au supérieur.\nLa Corpo peut dépenser une action et payer [5] pour renvoyer Thane Kent, ingénieur principal dans la main du Runner.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r069--thane-kent-leitender-ingenieur--thane-kent-senior-engineer",
        note: "RIP-R069, PDF S. 9. Die kalkulatorische ID 1246 ist belegt; eigene App-ID 1270. Die Kostenregel ist wie bei Clyton und Angel Gibson gedruckt, ohne tatsächliche Installationsrabatte. Nicht-Hardware darf abgeworfen werden, zahlt aber null. Hardware zu gedruckten Kosten null zahlt ebenfalls null.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["cyberpunk", "tech", "unique"],
      numeric: {
        installCost: 5,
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
    runnerDiscardHardwareSalvage: {
      capabilityKey: capabilityKey("discard_grip_credit_from_printed_hardware"),
      addressability: ["plan", "action", "quote", "debug"],
      kind: "discard_grip_gain_rounded_half_if_hardware",
      visibility: "public",
    },
    corpTrashInstalledRunnerSource: {
      capabilityKey: capabilityKey("corp_return_resource_source"),
      addressability: ["action", "plan", "quote", "debug"],
      kind: "corp_return_installed_runner_resource",
      timing: "corp_main",
      cost: { clicks: 1, credits: 5 },
      target: "source",
      trashCannotBePrevented: false,
      visibility: "public",
    },
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r069",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R069",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
