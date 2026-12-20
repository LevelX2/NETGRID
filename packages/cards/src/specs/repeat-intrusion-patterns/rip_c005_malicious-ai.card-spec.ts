import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";
export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1105),
    title: "Malicious AI",
    side: "corp",
    cardType: "agenda",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "If Runner accesses Malicious AI, it does 1 brain damage. This damage cannot be prevented unless the Runner pays [3] in addition to any other costs.",
    localizations: {
      de: {
        title: "Bösartige KI",
        rulesText:
          "Greift der Runner auf diese Agenda zu, verursacht sie 1 Hirnschaden. Dieser Schaden kann nur verhindert werden, wenn der Runner zusätzlich zu allen anderen Kosten [3] zahlt.",
      },
      fr: {
        title: "IA malveillante",
        rulesText:
          "Si le Runner accède à IA malveillante, cette carte lui inflige 1 dégât cérébral. Ce dégât ne peut être prévenu que si le Runner paie [3] en plus de tous les autres coûts.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-c005--bösartige-ki--malicious-ai",
        note: "RIP-C005; Original-PDF S. 1. Hirnschaden entspricht Core-Schaden. Zahlung ist Voraussetzung einer konkret verfügbaren Verhinderung und kein eigenständiger Schutz.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["research", "ai", "ambush"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: null,
        trashCost: null,
        advancementRequirement: 5,
        agendaPoints: 2,
      },
      playCost: null,
      strength: { kind: "not_applicable" },
    },
    accessEffects: [
      {
        capabilityKey: capabilityKey(
          "access_damage_runner_prevention_surcharge",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "on_access",
        sourceZones: ["installed", "hq", "rd", "archives"],
        installedSourceActivation: "any_rez_state",
        revealIfAccessedFrom: ["rd"],
        visibility: "hidden_info_barrier",
        effects: [
          {
            kind: "damage_with_runner_prevention_surcharge",
            damageType: "core",
            amount: 1,
            preventionSurcharge: 3,
            visibility: "hidden_info_barrier",
          },
        ],
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c005",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C005",
      rarity: "uncommon",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
