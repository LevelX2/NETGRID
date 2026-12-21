import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1127),
    title: "Magnetic Grapple",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Do 1 Net damage. The Runner cannot prevent this damage.\n\n→ End the run.",
    localizations: {
      de: {
        title: "Magnetgreifer",
        rulesText:
          "→ Verursache 1 Netzwerkschaden. Der Runner kann diesen Schaden nicht verhindern.\n\n→ Beende den Run.",
      },
      fr: {
        title: "Grappin magnétique",
        rulesText:
          "→ Infligez 1 dégât réseau. Le Runner ne peut pas prévenir ce dégât.\n\n→ Mettez fin au piratage.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=4",
        note: "RIP-C027; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 6,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 2,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_net_damage"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: 1,
        preventable: false,
      },
      {
        capabilityKey: capabilityKey("subroutine_end_run"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "end_the_run",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c027",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C027",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
