import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1212),
    title: "True-Value Hardware Bundle",
    side: "runner",
    cardType: "event",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "Install up to five pieces of hardware. Reduce the installation cost of any single piece of hardware by [2], to a minimum of [0].",
    localizations: {
      de: {
        title: "Hardware zum Paketpreis",
        rulesText:
          "Installiere bis zu fünf Hardwarekarten. Senke die Installationskosten einer einzelnen Hardwarekarte deiner Wahl um [2] auf mindestens [0].",
      },
      fr: {
        title: "Lot de matériel à prix réduit",
        rulesText:
          "Installez jusqu’à cinq matériels. Réduisez de [2] le coût d’installation d’un seul de ces matériels, jusqu’à un minimum de [0].",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r035--hardware-zum-paketpreis--true-value-hardware-bundle",
        note: "RIP-R035; Runner S. 5, Zeile 1, Spalte 3. Bis fünf normale Hardwareinstallationen ohne zusätzliche Aktion; genau eine darf der Runner beim Auswählen mit Rabatt versehen.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: { kind: "fixed", credits: 0 },
      strength: { kind: "not_applicable" },
    },
    abilities: [
      {
        kind: "on_play",
        costs: "printed",
        capabilityKey: capabilityKey(
          "on_play_start_runner_hardware_install_bundle",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        effects: [
          {
            kind: "start_runner_hardware_install_bundle",
            limit: 5,
            singleInstallDiscount: 2,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r035",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R035",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
