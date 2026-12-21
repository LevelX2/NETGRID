import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1113),
    title: "Arena Champion",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Trash a program.\n\n→ Do 1 brain damage. The Runner may not prevent this damage.\n\n→ Do 1 Net damage. The Runner may not prevent this damage.",
    localizations: {
      de: {
        title: "Arenameister",
        rulesText:
          "→ Trashe ein Programm.\n\n→ Verursache 1 Hirnschaden. Der Runner darf diesen Schaden nicht verhindern.\n\n→ Verursache 1 Netzwerkschaden. Der Runner darf diesen Schaden nicht verhindern.",
      },
      fr: {
        title: "Champion de l’arène",
        rulesText:
          "→ Effacez un programme.\n\n→ Infligez 1 dégât cérébral. Le Runner ne peut pas prévenir ce dégât.\n\n→ Infligez 1 dégât réseau. Le Runner ne peut pas prévenir ce dégât.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=2",
        note: "RIP-C013; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry", "ap", "black_ice", "killer", "brainwipe", "sword"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 9,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 4,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_trash_program"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trash_program",
      },
      {
        capabilityKey: capabilityKey("subroutine_brain_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "brain",
        amount: 1,
        preventable: false,
      },
      {
        capabilityKey: capabilityKey("subroutine_net_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: 1,
        preventable: false,
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c013",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C013",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
