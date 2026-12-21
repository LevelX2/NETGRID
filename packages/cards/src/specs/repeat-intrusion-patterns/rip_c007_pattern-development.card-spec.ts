import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1107),
    title: "Pattern Development",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "When the Runner accesses this agenda, put 1 RIP counter on each installed icebreaker.\nRunner, 1 action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "Musterentwicklung",
        rulesText:
          "Greift der Runner auf diese Agenda zu, lege 1 RIP-Marker auf jeden installierten Icebreaker.\nRunner, 1 Aktion + [1]: Entferne 1 RIP-Marker.",
      },
      fr: {
        title: "Développement de motifs",
        rulesText:
          "Lorsque le Runner accède à cet Agenda, placez 1 pion RIP sur chaque brise-glace installé.\nRunner, 1 action + [1] : Retirez 1 pion RIP.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c007--musterentwicklung--pattern-development",
        note: "RIP-C007; kuratierter Kartenwortlaut, Original-PDF S. 1.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["research", "rip"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 4,
        agendaPoints: 3,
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
        sourceZones: ["installed", "hq", "rd", "archives"],
        installedSourceActivation: "any_rez_state",
        revealIfAccessedFrom: ["rd"],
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
      printingId: "repeat_intrusion_patterns_rip-c007",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C007",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
