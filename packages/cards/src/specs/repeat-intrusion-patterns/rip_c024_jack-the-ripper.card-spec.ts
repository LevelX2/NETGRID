import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1124),
    title: "Jack the Ripper",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ 1 Net damage per RIP counter on Runner icebreakers.\n→ 1 brain damage per RIP counter on Runner icebreakers.\n→ End the run.\nAfter the encounter, put 1 RIP counter on each icebreaker used here.\nRunner, 1 action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "Jack the Ripper",
        rulesText:
          "→ Verursache 1 Netzwerkschaden pro RIP-Marker auf Icebreakern.\n→ Verursache 1 Hirnschaden pro RIP-Marker auf Icebreakern.\n→ Beende den Run.\nNach der Begegnung erhält jeder hier eingesetzte Icebreaker 1 RIP-Marker.\nRunner, 1 Aktion + [1]: Entferne 1 RIP-Marker.",
      },
      fr: {
        title: "Jack l’Éventreur",
        rulesText:
          "→ Infligez 1 dégât réseau par pion RIP sur les brise-glaces du Runner.\n→ Infligez 1 dégât cérébral par pion RIP sur les brise-glaces du Runner.\n→ Mettez fin au piratage.\nAprès la rencontre, placez 1 pion RIP sur chaque brise-glace utilisé ici.\nRunner, 1 action + [1] : Retirez 1 pion RIP.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=3",
        note: "RIP-C024; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. The printed Net and brain damage are two separate subroutines, each multiplied by the installed public RIP count.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry", "ap", "black_ice", "brainwipe", "sword", "rip"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 10,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 5,
      },
    },
    fortRunWindows: [
      {
        capabilityKey: capabilityKey("mark_used_icebreakers_after_encounter"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "mark_used_icebreakers_after_encounter",
        counterType: "rip",
        amount: 1,
        visibility: "public",
      },
    ],
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_net_damage_first"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "net",
        amount: 1,
        preventable: true,
        damagePerRunnerIcebreakerCounter: "rip",
      },
      {
        capabilityKey: capabilityKey("subroutine_core_damage_second"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "damage",
        damageType: "brain",
        amount: 1,
        preventable: true,
        damagePerRunnerIcebreakerCounter: "rip",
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
      printingId: "repeat_intrusion_patterns_rip-c024",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C024",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
