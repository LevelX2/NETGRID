import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1136),
    title: "Poodle",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ For the rest of the run, all encountered ICE have +1 strength.\n→ Runner loses 1 credit from each stealth source.\n+1 strength per RIP counter on Runner icebreakers.\nAfter the encounter, put 1 RIP counter on each icebreaker used here.\nRunner, 1 action + [1]: Remove 1 RIP counter.",
    localizations: {
      de: {
        title: "Pudel",
        rulesText:
          "→ Für den Rest des Runs hat jedes ICE bei der Begegnung +1 Stärke.\n→ Der Runner entfernt [1] von jeder Karte mit Tarnung.\nDieses ICE erhält +1 Stärke pro RIP-Marker auf Icebreakern.\nNach der Begegnung erhält jeder hier eingesetzte Icebreaker 1 RIP-Marker.\nRunner, 1 Aktion + [1]: Entferne 1 RIP-Marker.",
      },
      fr: {
        title: "Caniche",
        rulesText:
          "→ Jusqu’à la fin du piratage, chaque glace rencontrée gagne +1 en force.\n→ Le Runner retire [1] de chaque carte Furtivité.\nCette glace gagne +1 en force par pion RIP sur les brise-glaces du Runner.\nAprès la rencontre, placez 1 pion RIP sur chaque brise-glace utilisé ici.\nRunner, 1 action + [1] : Retirez 1 pion RIP.",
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
        note: "RIP-C036; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules transcribed from the curated project spoiler.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry", "watchdog", "rip"],
      numeric: {
        installCost: null,
        memoryCost: null,
        rezCost: 0,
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
        capabilityKey: capabilityKey("subroutine_future_ice_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "run_duration_ice_strength",
        amount: 1,
      },
      {
        capabilityKey: capabilityKey("subroutine_stealth_loss_each_source"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "runner_lose_stealth_credits_from_each_source",
        amount: 1,
      },
    ],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-c036",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C036",
      rarity: "uncommon",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
