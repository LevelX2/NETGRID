import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1183),
    title: "Encryption Algorithm",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Break code gate subroutine.\n\n[1]: Base link 2.\n\n[2]: +1 to link.\n\nUse only one base link card for each trace attempt made against you.",
    localizations: {
      de: {
        title: "Verschlüsselungsalgorithmus",
        rulesText:
          "[1]: Brich eine Code-Gate-Subroutine.\n\n[1]: Setze deinen Basis-Link auf 2.\n\n[2]: Erhöhe deinen Link um 1.\n\nVerwende bei jedem Trace gegen dich nur eine Karte für den Basis-Link.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("use_base_link"),
            actionLabel: "Basis-Link 2 verwenden",
          },
          {
            capabilityKey: capabilityKey("increase_trace_link"),
            actionLabel: "Link um 1 erhöhen",
          },
        ],
      },
      fr: {
        title: "Algorithme de chiffrement",
        rulesText:
          "[1] : Neutralisez une routine d’une Porte de code.\n\n[1] : Fixez votre Lien de base à 2.\n\n[2] : Augmentez votre Lien de 1.\n\nN’utilisez qu’une seule carte de Lien de base par tentative de Trace vous visant.",
        capabilityText: [
          {
            capabilityKey: capabilityKey("use_base_link"),
            actionLabel: "Utiliser un Lien de base de 2",
          },
          {
            capabilityKey: capabilityKey("increase_trace_link"),
            actionLabel: "Augmenter le Lien de 1",
          },
        ],
      },
    },
    capabilityText: [
      {
        capabilityKey: capabilityKey("use_base_link"),
        actionLabel: "Use base link 2",
      },
      {
        capabilityKey: capabilityKey("increase_trace_link"),
        actionLabel: "Increase link by 1",
      },
    ],
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-R.pdf#page=1",
        note: "RIP-R006; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "base link"],
      numeric: {
        installCost: 3,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 2,
      },
      baseLink: 2,
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("break_code_gate"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 1,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "code_gate",
        },
        visibility: "public",
      },
    ],
    abilities: [
      {
        capabilityKey: capabilityKey("use_base_link"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "trace_base_link_window",
        costs: [
          {
            kind: "credit",
            amount: 1,
          },
        ],
        limit: {
          kind: "one_base_link_card_per_trace_attempt",
          scope: "trace_attempt",
        },
        effects: [
          {
            kind: "use_base_link",
            baseLink: 2,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey("increase_trace_link"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "activated",
        timing: "trace_post_bid_link_window",
        costs: [
          {
            kind: "credit",
            amount: 2,
          },
        ],
        effects: [
          {
            kind: "increase_trace_link",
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
      printingId: "repeat_intrusion_patterns_rip-r006",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R006",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
