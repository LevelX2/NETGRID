import { capabilityKey, cardDefinitionId, type CardSpec } from "../..";

export const cardSpec = {
  schemaVersion: "card-spec-v1",
  identity: {
    cardDefinitionId: cardDefinitionId(1179),
    title: "AutoGrynd™ Prototype",
    side: "runner",
    cardType: "program",
  },
  text: {
    schemaVersion: "canonical-card-text-v1",
    rulesText:
      "[1]: Break a wall subroutine.\n[1]: +1 strength.\nMake a run when you install AutoGrynd™ Prototype.\nWhenever you break a wall subroutine with AutoGrynd™ Prototype, lose [1] from a stealth card.",
    localizations: {
      de: {
        title: "AutoGrynd™-Prototyp",
        rulesText:
          "[1]: Brich eine Wall-Subroutine.\n[1]: +1 Stärke.\nFühre einen Run durch, wenn du dieses Programm installierst.\nVerliere jedes Mal, wenn du mit diesem Programm eine Wall-Subroutine brichst, [1] von einer Karte mit Tarnung.",
      },
      fr: {
        title: "Prototype AutoGrynd™",
        rulesText:
          "[1] : Neutralisez une routine d’un Mur.\n[1] : +1 en force.\nEffectuez un piratage lorsque vous installez Prototype AutoGrynd™.\nChaque fois que vous neutralisez une routine d’un Mur avec Prototype AutoGrynd™, perdez [1] d’une carte Furtivité.",
      },
    },
  },
  rules: {
    schemaVersion: "card-rules-v1",
    references: [
      {
        source: "card_text",
        reference:
          "docs/spoiler/repeat-intrusion-patterns.md#rip-r002--autogrynd-prototyp--autogrynd-prototype",
        note: "RIP-R002; Repeat Intrusion Patterns V0.5, Runner PDF page 1, row 1, column 2.",
      },
    ],
  },
  engine: {
    schemaVersion: "card-mechanical-spec-v1",
    characteristics: {
      faction: "onr1996_neutral",
      subtypes: ["icebreaker", "noisy"],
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
        kind: "fixed",
        value: 0,
      },
    },
    lifecycle: {
      on_install: [
        {
          kind: "make_run",
          target: { kind: "chosen_server" },
          visibility: "public",
        },
      ],
    },
    icebreakerAbilities: [
      {
        capabilityKey: capabilityKey("icebreaker_abilities_break_subroutine"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "break_subroutine",
        cost: {
          kind: "credit",
          amount: 1,
        },
        matches: {
          kind: "ice_subtype",
          subtype: "wall",
        },
        onSuccessfulBreak: [
          {
            kind: "lose_bits_from_stealth_sources",
            amount: 1,
            sourceMode: "single_stealth_card",
            optionalIfUnavailable: true,
            trigger: "per_subroutine",
          },
        ],
        visibility: "public",
      },
      {
        capabilityKey: capabilityKey("icebreaker_abilities_increase_strength"),
        addressability: ["plan", "action", "quote", "debug"],
        kind: "increase_strength",
        cost: {
          kind: "credit",
          amount: 1,
        },
        amount: 1,
        duration: "current_encounter",
        visibility: "public",
      },
    ],
  },
  planningAnnotations: {
    schemaVersion: "card-planning-annotations-v1",
    card: [
      {
        kind: "plan_role",
        role: "build_rig",
      },
      {
        kind: "plan_role",
        role: "safe_probe_run",
      },
      {
        kind: "tactic_interpretation",
        signal: "coverage.breaker",
        use: "coverage.breaker",
      },
    ],
    capabilities: [],
  },
  printings: [
    {
      schemaVersion: "printing-spec-v1",
      printingId: "repeat_intrusion_patterns_rip-r002",
      setId: "repeat-intrusion-patterns",
      collectorNumber: "RIP-R002",
      rarity: "common",
    },
  ],
  publication: {
    schemaVersion: "card-publication-v1",
    status: "active",
  },
} satisfies CardSpec;
