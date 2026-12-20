import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1138),
    title: "Possibility Vortex",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Give a breaker 1 RIP if any breaker has RIP.\n→ End the run.\n+1 strength per RIP on all icebreakers.\nAfter encounter: give each breaker used 1 RIP.\nRunner, 1 action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "Wirbel der Möglichkeiten",
        rulesText:
          "→ 1 RIP-Marker auf einen Icebreaker, falls einer RIP hat.\n→ Runende.\n+1 Stärke je RIP-Marker auf Icebreakern.\nNach Begegnung: 1 RIP-Marker je benutztem Icebreaker.\nRunner, 1 Aktion + [1]: 1 RIP-Marker entfernen.",
      },
      fr: {
        title: "Tourbillon des possibles",
        rulesText:
          "→ Placez 1 pion RIP sur un brise-glace si au moins un brise-glace porte un pion RIP.\n→ Mettez fin au piratage.\n+1 en force par pion RIP sur l’ensemble des brise-glaces.\nAprès la rencontre : donnez 1 pion RIP à chaque brise-glace utilisé.\nRunner, 1 action + [1] : Retirez 1 pion RIP.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/source/PrivateScans/expansions/repeat-intrusion-patterns/originals/NR_v2.24.RepeatIntrusionPatterns-C.pdf#page=5",
        note: "RIP-C038; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules transcribed from the curated project spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["code_gate", "rip"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 4,
        trashCost: null,
        advancementRequirement: null,
        agendaPoints: null,
      },
      playCost: null,
      strength: {
        kind: "fixed",
        value: 0,
      },
    },
    modifiers: [
      {
        kind: "ice_strength",
        operation: "increase",
        amount: 1,
        activeWhile: "rezzed",
        duringBoundTemporaryEncounter: true,
        sourceZone: "corp_installed",
        visibility: "public",
        appliesTo: { side: "corp", cardType: "ice", sourceCardOnly: true },
        repeat: {
          kind: "for_each_runner_icebreaker_counter",
          counterType: "rip",
        },
      },
    ],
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
        capabilityKey: capabilityKey("subroutine_add_rip_counter"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "add_icebreaker_counter_if_runner_icebreaker_counter",
        counterType: "rip",
        amount: 1,
        minimum: 1,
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
      printingId: "repeat_intrusion_patterns_rip-c038",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C038",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
