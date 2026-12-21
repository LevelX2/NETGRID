import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1177),
    title: "Simon Graves",
    side: "corp",
    cardType: "upgrade",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When the Runner accesses this rezzed upgrade, put 1 RIP counter on each installed icebreaker.\nRunner, 1 action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "Simon Graves",
        rulesText:
          "Greift der Runner auf dieses gerezzte Upgrade zu, lege 1 RIP-Marker auf jeden installierten Icebreaker.\nRunner, 1 Aktion + [1]: Entferne 1 RIP-Marker.",
      },
      fr: {
        title: "Simon Graves",
        rulesText:
          "Lorsque le Runner accède à cette Extension rezzée, placez 1 pion RIP sur chaque brise-glace installé.\nRunner, 1 action + [1] : Retirez 1 pion RIP.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c077--simon-graves",
        note: "RIP-C077; kuratierter Kartenwortlaut, Original-PDF S. 10.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sysop", "ambush", "rip"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 5,
        trashCost: 4,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    accessEffects: [
      {
        capabilityKey: capabilityKey(
          "access_mark_all_installed_runner_icebreakers",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed"],
        installedSourceActivation: "requires_rezzed",
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "add_counter_to_all_installed_runner_icebreakers",
            counterType: "rip",
            amount: 1,
            visibility: "public",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c077",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C077",
      rarity: "rare",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
