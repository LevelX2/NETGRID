import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1182),
    title: "Code-Net™ Prototype",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[0]: Prevent one of your programs from being trashed, and return Code-Net™ Prototype to your hand.\n\nGain [1] when you install Code-Net™ Prototype.",
    localizations: {
      de: {
        title: "Code-Net™-Prototyp",
        rulesText:
          "[0]: Verhindere, dass eines deiner Programme getrasht wird, und nimm Code-Net™-Prototyp auf deine Hand zurück.\n\nWenn du Code-Net™-Prototyp installierst, erhältst du [1].",
      },
      fr: {
        title: "Prototype Code-Net™",
        rulesText:
          "[0] : Prévenez l’effacement d’un de vos programmes et reprenez Prototype Code-Net™ dans votre main.\n\nGagnez [1] lorsque vous installez Prototype Code-Net™.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-R.pdf#page=1",
        note: "RIP-R005; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: [],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "not_applicable",
      },
    },
    lifecycle: {
      on_install: [
        {
          kind: "gain_credits",
          recipient: "controller",
          amount: 1,
          visibility: "public",
        },
      ],
    },
    trashPreventionSources: [
      {
        capabilityKey: capabilityKey("prevent_program_trash_return_to_hand"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "prevent_installed_card_trash",
        protectsCardTypes: ["program"],
        mode: "one_card",
        cost: {
          kind: "credit_return_source_to_grip",
          amount: 0,
        },
        priority: 120,
        visibility: "public",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r005",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R005",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
