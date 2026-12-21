import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1172),
    title: "JI3",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText: "Install only in R&D or HQ.\n[3]: Remove one virus counter.",
    capabilityText: [
      {
        capabilityKey: capabilityKey("remove_one_public_virus_counter"),
        actionLabel: "Remove one virus counter",
      },
    ],
    localizations: {
      de: {
        title: "JI3",
        rulesText:
          "Installiere diese Karte nur in F&E oder HQ.\n[3]: Entferne einen Virus-Counter.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("remove_one_public_virus_counter"),
            actionLabel: "Einen Virus-Counter entfernen",
          },
        ],
      },
      fr: {
        title: "JI3",
        rulesText:
          "N’installez cette carte que dans la R&D ou le HQ.\n[3] : Retirez un pion Virus.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("remove_one_public_virus_counter"),
            actionLabel: "Retirer un pion Virus",
          },
        ],
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference: "docs/spoiler/repeat-intrusion-patterns.md#rip-c072--ji3",
        note: "RIP-C072; Original-PDF S. 9, Zeile 2, Spalte 4. Die Karte beschränkt den Ort der Installation, nicht den Ort des Zielmarkers.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sysop"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
        trashCost: 2,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    installCapabilities: [
      { kind: "install_only_in_hq_or_rd", visibility: "public" },
    ],
    abilities: [
      {
        kind: "activated",
        capabilityKey: capabilityKey("remove_one_public_virus_counter"),
        addressability: ["plan", "action", "quote", "debug"],
        timing: "corp_paid",
        costs: [{ kind: "credit", amount: 3 }],
        effects: [
          { kind: "remove_one_public_virus_counter", visibility: "public" },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c072",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C072",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
