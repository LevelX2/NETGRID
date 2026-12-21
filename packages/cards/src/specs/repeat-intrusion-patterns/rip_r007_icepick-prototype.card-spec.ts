import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1184),
    title: "Icepick™ Prototype",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Break a subroutine and return this program to your hand.\nGain [1] when you install this program.",
    localizations: {
      de: {
        title: "Icepick™-Prototyp",
        rulesText:
          "[1]: Brich eine Subroutine und nimm dieses Programm zurück auf die Hand.\nErhalte [1], wenn du dieses Programm installierst.",
      },
      fr: {
        title: "Prototype Icepick™",
        rulesText:
          "[1] : Neutralisez une routine et reprenez ce programme dans votre main.\nGagnez [1] lorsque vous installez ce programme.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r007--icepick-prototyp--icepick-prototype",
        note: "RIP-R007; Original-PDF Runner S. 1, Zeile 2, Spalte 3. Die Rückkehr folgt dem erfolgreichen Bruch; sie ist weder Zahlung noch Trash.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker"],
      numeric: {
        installCost: 0,
        memoryCost: 1,
        rezCost: null,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: { kind: "fixed", value: 5 },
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
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey(
          "break_subroutine_then_return_source_to_grip",
        ),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: { kind: "credit", amount: 1 },
        matches: { kind: "any" },
        onSuccessfulBreak: [{ kind: "return_source_to_grip" }],
        visibility: "public",
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r007",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R007",
      rarity: "common",
    },
  ],
  publication: { schemaVersion: "card-publication-v1", status: "active" },
} satisfies CardSpec;
