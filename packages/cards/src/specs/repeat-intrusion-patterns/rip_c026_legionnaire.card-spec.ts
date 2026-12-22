import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1126),
    title: "Legionnaire",
    side: "corp",
    cardType: "ice",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "→ Trace 3: If successful, do 1 Net damage.\n\n→ Trace 4: If successful, do 1 Net damage.\n\n→ Trace 5: If successful, do 1 Net damage.\n\n→ End the run.",
    localizations: {
      de: {
        title: "Legionär",
        rulesText:
          "→ Trace 3: Verursache bei Erfolg 1 Netzwerkschaden.\n\n→ Trace 4: Verursache bei Erfolg 1 Netzwerkschaden.\n\n→ Trace 5: Verursache bei Erfolg 1 Netzwerkschaden.\n\n→ Beende den Run.",
      },
      fr: {
        title: "Légionnaire",
        rulesText:
          "→ Trace 3 : En cas de réussite, infligez 1 dégât réseau.\n\n→ Trace 4 : En cas de réussite, infligez 1 dégât réseau.\n\n→ Trace 5 : En cas de réussite, infligez 1 dégât réseau.\n\n→ Mettez fin au piratage.",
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
        note: "RIP-C026; Repeat Intrusion Patterns V0.5; R. G. Flack, 1999. Values and rules visually verified against the original PDF.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["sentry", "ap", "hellbolt"],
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
        value: 5,
      },
    },
    printedSubroutines: [
      {
        capabilityKey: capabilityKey("subroutine_trace_3"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trace",
        traceLimit: 3,
        onSuccess: [
          {
            kind: "preventable_damage",
            recipient: "runner",
            damageType: "net",
            amount: 1,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey("subroutine_trace_4"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trace",
        traceLimit: 4,
        onSuccess: [
          {
            kind: "preventable_damage",
            recipient: "runner",
            damageType: "net",
            amount: 1,
            visibility: "public",
          },
        ],
      },
      {
        capabilityKey: capabilityKey("subroutine_trace_5"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "trace",
        traceLimit: 5,
        onSuccess: [
          {
            kind: "preventable_damage",
            recipient: "runner",
            damageType: "net",
            amount: 1,
            visibility: "public",
          },
        ],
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
      printingId: "repeat_intrusion_patterns_rip-c026",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-C026",
      rarity: "rare",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
